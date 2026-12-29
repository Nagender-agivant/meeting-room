import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

const ADMIN = { email: "admin@example.com", password: "Admin@123" };
const EMPLOYEE = { email: "employee@example.com", password: "Employee@123" };
const LIAM = { email: "liam.chen@example.com", password: "Employee@123" };

// A future Monday, so every slot is bookable.
const FUTURE_DAY = "2031-03-03";

async function signIn(page: Page, user: { email: string; password: string }) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Daily calendar" })).toBeVisible();
}

async function apiToken(request: APIRequestContext, user: { email: string; password: string }) {
  const res = await request.post("/api/auth/login", { data: user });
  return ((await res.json()) as { token: string }).token;
}

async function showDay(page: Page, date: string) {
  await page.getByLabel("Show bookings for").fill(date);
}

async function openNewBooking(page: Page) {
  await page.getByRole("button", { name: "New booking" }).click();
  await expect(page.getByRole("dialog", { name: "New booking" })).toBeVisible();
}

async function pickRoomAndStart(page: Page, room: string, start: string) {
  await page.getByLabel("Room", { exact: true }).click();
  await page.getByRole("option", { name: new RegExp(`^${room} ·`) }).click();
  await page.getByLabel("Start time", { exact: true }).click();
  await page.getByRole("option", { name: start, exact: true }).click();
}

test("a valid booking is saved and shows on that day's calendar [R5.1]", async ({ page }) => {
  await signIn(page, EMPLOYEE);
  await showDay(page, FUTURE_DAY);
  await openNewBooking(page);
  await pickRoomAndStart(page, "Cedar Room", "11:00");
  await page.getByLabel("Purpose", { exact: true }).fill("Quarterly planning");
  await page.getByRole("button", { name: "Book room" }).click();
  await expect(page.getByText("Booking saved")).toBeVisible();
  await expect(page.getByText("Quarterly planning")).toBeVisible();
});

test("a booking that overlaps an active one in the same room is refused [R5.2]", async ({ page }) => {
  await signIn(page, EMPLOYEE);
  await showDay(page, FUTURE_DAY);
  await openNewBooking(page);
  await pickRoomAndStart(page, "Atlas Room", "10:00");
  await page.getByLabel("Purpose", { exact: true }).fill("First meeting");
  await page.getByRole("button", { name: "Book room" }).click();
  await expect(page.getByText("Booking saved")).toBeVisible();

  await openNewBooking(page);
  await pickRoomAndStart(page, "Atlas Room", "10:00");
  await page.getByLabel("Purpose", { exact: true }).fill("Clashing meeting");
  await page.getByRole("button", { name: "Book room" }).click();
  await expect(page.getByText("Room already booked for this time")).toBeVisible();
});

test("a booking in the past is refused [R5.3]", async ({ page }) => {
  await signIn(page, EMPLOYEE);
  await showDay(page, "2020-01-06");
  await openNewBooking(page);
  await page.getByLabel("Purpose", { exact: true }).fill("Late booking");
  await page.getByRole("button", { name: "Book room" }).click();
  await expect(page.getByText("Cannot book in the past")).toBeVisible();
});

test("a start time off the 30-minute grid or an end before the start is refused [R5.4]", async ({
  request,
}) => {
  const headers = { Authorization: `Bearer ${await apiToken(request, EMPLOYEE)}` };
  const rooms = (await (await request.get("/api/rooms", { headers })).json()) as {
    id: number;
    name: string;
  }[];
  const roomId = rooms.find((r) => r.name === "Cedar Room")!.id;

  const offGrid = await request.post("/api/bookings", {
    headers,
    data: { roomId, date: FUTURE_DAY, startTime: "09:15", endTime: "09:45", purpose: "Off grid" },
  });
  expect(offGrid.status()).toBe(400);
  expect(((await offGrid.json()) as { error: string }).error).toBe("Invalid time slot");

  const endsFirst = await request.post("/api/bookings", {
    headers,
    data: { roomId, date: FUTURE_DAY, startTime: "10:00", endTime: "09:30", purpose: "Backwards" },
  });
  expect(endsFirst.status()).toBe(400);
  expect(((await endsFirst.json()) as { error: string }).error).toBe("Invalid time slot");
});

test("a booking with a blank purpose is refused [R5.5]", async ({ page }) => {
  await signIn(page, EMPLOYEE);
  await showDay(page, FUTURE_DAY);
  await openNewBooking(page);
  await page.getByRole("button", { name: "Book room" }).click();
  await expect(page.getByText("Purpose is required")).toBeVisible();
});

test("a blank room name or capacity below 1 is refused beside the field [R3.1]", async ({ page }) => {
  await signIn(page, ADMIN);
  await page.getByRole("link", { name: "Rooms", exact: true }).click();
  await page.getByRole("button", { name: "Add room" }).click();
  await page.getByRole("button", { name: "Save room" }).click();
  await expect(page.getByText("Room name is required")).toBeVisible();
  await expect(page.getByText("Capacity must be at least 1")).toBeVisible();
});

test("a valid room is shown in the rooms list straight away [R3.2]", async ({ page }) => {
  const name = `Test Room ${Date.now()}`;
  await signIn(page, ADMIN);
  await page.getByRole("link", { name: "Rooms", exact: true }).click();
  await page.getByRole("button", { name: "Add room" }).click();
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Capacity", { exact: true }).fill("6");
  await page.getByRole("button", { name: "Save room" }).click();
  await expect(page.getByRole("cell", { name, exact: true })).toBeVisible();
});

test("a deactivated room is hidden from the booking form and shown as Inactive [R3.3]", async ({
  page,
}) => {
  await signIn(page, ADMIN);
  await page.getByRole("link", { name: "Rooms", exact: true }).click();
  const row = page.getByRole("row").filter({ hasText: "Fjord Room" });
  await row.getByRole("button", { name: "Deactivate" }).click();
  await expect(row.getByText("Inactive", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Calendar", exact: true }).click();
  await expect(page.getByText("Fjord Room", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "New booking" }).click();
  await page.getByLabel("Room", { exact: true }).click();
  await expect(page.getByRole("option", { name: /Fjord Room/ })).toHaveCount(0);
});

test("an email already in use is refused with 'Email already exists' [R4.1]", async ({ page }) => {
  await signIn(page, ADMIN);
  await page.getByRole("link", { name: "Users", exact: true }).click();
  await page.getByRole("button", { name: "Add user" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Duplicate Person");
  await page.getByLabel("Email", { exact: true }).fill(EMPLOYEE.email);
  await page.getByLabel("Password", { exact: true }).fill("Password1!");
  await page.getByRole("button", { name: "Add user" }).last().click();
  await expect(page.getByText("Email already exists")).toBeVisible();
});

test("a changed role is shown in the list and applied on the next sign-in [R4.2]", async ({
  page,
  request,
}) => {
  await signIn(page, ADMIN);
  await page.getByRole("link", { name: "Users", exact: true }).click();
  await page.getByLabel(`Role for ${LIAM.email}`).click();
  await page.getByRole("option", { name: "Admin", exact: true }).click();
  await expect(page.getByLabel(`Role for ${LIAM.email}`)).toHaveText("Admin");

  const res = await request.post("/api/auth/login", { data: LIAM });
  const { user } = (await res.json()) as { user: { role: string } };
  expect(user.role).toBe("admin");
});

test("a deleted user is removed and their bookings show as 'Deleted user' [R4.3]", async ({
  page,
  request,
}) => {
  await signIn(page, ADMIN);
  await page.getByRole("link", { name: "Users", exact: true }).click();
  const row = page.getByRole("row").filter({ hasText: "sofia.rossi@example.com" });
  await row.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete user" }).click();
  await expect(page.getByRole("cell", { name: "sofia.rossi@example.com", exact: true })).toHaveCount(0);

  const in2Days = new Date();
  in2Days.setDate(in2Days.getDate() + 2);
  const date = [
    in2Days.getFullYear(),
    String(in2Days.getMonth() + 1).padStart(2, "0"),
    String(in2Days.getDate()).padStart(2, "0"),
  ].join("-");
  const headers = { Authorization: `Bearer ${await apiToken(request, ADMIN)}` };
  const bookings = (await (await request.get(`/api/bookings?date=${date}`, { headers })).json()) as {
    purpose: string;
    ownerName: string;
  }[];
  expect(bookings.find((b) => b.purpose === "Budget review")?.ownerName).toBe("Deleted user");
});
