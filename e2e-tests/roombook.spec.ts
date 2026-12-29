import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

const ADMIN = { email: "admin@example.com", password: "Admin@123" };
const EMPLOYEE = { email: "employee@example.com", password: "Employee@123" };

// The tests share one database, so they run one after another.
test.describe.configure({ mode: "serial" });

function isoDaysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

async function signIn(page: Page, user: { email: string; password: string }) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Daily calendar" })).toBeVisible();
}

async function tokenFor(request: APIRequestContext, user: { email: string; password: string }) {
  const res = await request.post("/api/auth/login", { data: user });
  return (await res.json()).token as string;
}

async function roomIdByName(request: APIRequestContext, token: string, name: string) {
  const res = await request.get("/api/rooms", { headers: { Authorization: `Bearer ${token}` } });
  const rooms = (await res.json()) as { id: number; name: string }[];
  return rooms.find((r) => r.name === name)!.id;
}

async function createBooking(
  request: APIRequestContext,
  token: string,
  booking: { roomId: number; date: string; startTime: string; endTime: string; purpose: string },
) {
  return request.post("/api/bookings", {
    headers: { Authorization: `Bearer ${token}` },
    data: booking,
  });
}

async function choose(page: Page, label: string, option: string) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

test("a valid sign-in stores the token and opens the calendar [R1.1]", async ({ page }) => {
  await signIn(page, EMPLOYEE);
  const session = await page.evaluate(() => localStorage.getItem("app:session"));
  expect(session).toContain("token");
});

test("a wrong password shows an error and stays on the login page [R1.2]", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(ADMIN.email);
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Invalid email or password")).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("a signed-out visitor is sent to login from any other page [R1.3]", async ({ page }) => {
  await page.goto("/bookings");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Sign in to RoomBook" })).toBeVisible();
});

test("signing out clears the token and returns to login [R1.4]", async ({ page }) => {
  await signIn(page, EMPLOYEE);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  const session = await page.evaluate(() => localStorage.getItem("app:session"));
  expect(session).not.toContain("token");
});

test("an employee gets 403 from an admin endpoint [R2.1]", async ({ request }) => {
  const token = await tokenFor(request, EMPLOYEE);
  const res = await request.post("/api/rooms", {
    headers: { Authorization: `Bearer ${token}` },
    data: { name: "Sneaky Room", capacity: 3 },
  });
  expect(res.status()).toBe(403);
});

test("an employee does not see the admin pages and is sent to the calendar [R2.2]", async ({ page }) => {
  await signIn(page, EMPLOYEE);
  await expect(page.getByRole("link", { name: "Users" })).toHaveCount(0);
  await page.goto("/users");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "Daily calendar" })).toBeVisible();
});

test("a blank room name or a capacity below 1 is refused [R3.1]", async ({ page }) => {
  await signIn(page, ADMIN);
  await page.goto("/rooms");
  await page.getByRole("button", { name: "Add room" }).click();
  await page.getByRole("button", { name: "Save room" }).click();
  await expect(page.getByText("Room name is required")).toBeVisible();

  await page.getByLabel("Name", { exact: true }).fill("Blank Capacity Room");
  await page.getByLabel("Capacity").fill("0");
  await page.getByRole("button", { name: "Save room" }).click();
  await expect(page.getByText("Capacity must be at least 1")).toBeVisible();
});

test("a saved room appears in the rooms list straight away [R3.2]", async ({ page }) => {
  await signIn(page, ADMIN);
  await page.goto("/rooms");
  await page.getByRole("button", { name: "Add room" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Orbit Room");
  await page.getByLabel("Capacity").fill("6");
  await page.getByLabel("Floor or location").fill("Floor 4");
  await page.getByRole("button", { name: "Save room" }).click();
  await expect(page.getByRole("cell", { name: "Orbit Room", exact: true })).toBeVisible();
});

test("a deactivated room is shown as Inactive in the calendar [R3.3]", async ({ page }) => {
  await signIn(page, ADMIN);
  await page.goto("/rooms");
  const row = page.getByRole("row").filter({ hasText: "Echo Room" });
  await row.getByRole("button", { name: "Deactivate" }).click();
  await expect(row.getByText("Inactive", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Calendar" }).click();
  const echoCard = page.getByText("Echo Room", { exact: true }).locator("xpath=../../..");
  await expect(echoCard.getByText("Inactive", { exact: true })).toBeVisible();
});

test("a duplicate email is refused with 'Email already exists' [R4.1]", async ({ page }) => {
  await signIn(page, ADMIN);
  await page.goto("/users");
  await page.getByRole("button", { name: "Add user" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("Duplicate Person");
  await dialog.getByLabel("Email").fill(ADMIN.email);
  await dialog.getByLabel("Password").fill("Secret@123");
  await dialog.getByRole("button", { name: "Add user" }).click();
  await expect(page.getByText("Email already exists")).toBeVisible();
});

test("a changed role applies on the next sign-in and shows in the list [R4.2]", async ({ page, request }) => {
  const email = `role-${Date.now()}@example.com`;
  const admin = await tokenFor(request, ADMIN);
  await request.post("/api/users", {
    headers: { Authorization: `Bearer ${admin}` },
    data: { name: "Role Shifter", email, password: "Secret@123", role: "employee" },
  });

  await signIn(page, ADMIN);
  await page.goto("/users");
  const roleSelect = page.getByRole("combobox", { name: `Role for ${email}` });
  await roleSelect.click();
  await page.getByRole("option", { name: "Admin", exact: true }).click();
  await expect(roleSelect).toHaveText("Admin");

  const res = await request.post("/api/auth/login", { data: { email, password: "Secret@123" } });
  expect((await res.json()).user.role).toBe("admin");
});

test("deleting a user keeps their bookings marked as Deleted user [R4.3]", async ({ page, request }) => {
  const email = `leaver-${Date.now()}@example.com`;
  const purpose = `Handover meeting ${Date.now()}`;
  const admin = await tokenFor(request, ADMIN);
  await request.post("/api/users", {
    headers: { Authorization: `Bearer ${admin}` },
    data: { name: "Leaving Person", email, password: "Secret@123", role: "employee" },
  });
  const leaver = await tokenFor(request, { email, password: "Secret@123" });
  const cedar = await roomIdByName(request, leaver, "Cedar Room");
  await createBooking(request, leaver, {
    roomId: cedar,
    date: isoDaysFromToday(4),
    startTime: "10:00",
    endTime: "11:00",
    purpose,
  });

  await signIn(page, ADMIN);
  await page.goto("/users");
  const row = page.getByRole("row").filter({ hasText: email });
  await row.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete user" }).click();
  await expect(page.getByRole("cell", { name: email, exact: true })).toHaveCount(0);

  await page.goto("/bookings");
  const booking = page.getByRole("listitem").filter({ hasText: purpose });
  await expect(booking.getByText("Booked by Deleted user")).toBeVisible();
});

test("an employee books a free slot and it shows on that day's calendar [R5.1]", async ({ page }) => {
  await signIn(page, EMPLOYEE);
  await page.getByLabel("Show bookings for").fill(isoDaysFromToday(1));
  await page.getByRole("button", { name: "Book Fjord Room at 16:00" }).click();
  await page.getByLabel("Purpose").fill("Quarterly planning");
  await page.getByRole("button", { name: "Book room" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Quarterly planning")).toBeVisible();
});

test("an overlapping booking in the same room is refused [R5.2]", async ({ page, request }) => {
  const employee = await tokenFor(request, EMPLOYEE);
  const fjord = await roomIdByName(request, employee, "Fjord Room");
  const setup = await createBooking(request, employee, {
    roomId: fjord,
    date: isoDaysFromToday(1),
    startTime: "17:00",
    endTime: "17:30",
    purpose: "Existing review",
  });
  expect(setup.status()).toBe(201);

  await signIn(page, EMPLOYEE);
  await page.getByLabel("Show bookings for").fill(isoDaysFromToday(1));
  await page.getByRole("button", { name: "New booking" }).click();
  await choose(page, "Room", "Fjord Room · seats 10");
  await choose(page, "Start time", "17:00");
  await page.getByLabel("Purpose").fill("Clashing meeting");
  await page.getByRole("button", { name: "Book room" }).click();
  await expect(page.getByText("Room already booked for this time")).toBeVisible();
});

test("a booking in the past is refused [R5.3]", async ({ page }) => {
  await signIn(page, EMPLOYEE);
  await page.getByRole("button", { name: "New booking" }).click();
  await page.getByLabel("Date", { exact: true }).fill(isoDaysFromToday(-1));
  await page.getByLabel("Purpose").fill("Backdated meeting");
  await page.getByRole("button", { name: "Book room" }).click();
  await expect(page.getByText("Cannot book in the past")).toBeVisible();
});

test("an end time before the start time is refused as an invalid slot [R5.4]", async ({ page }) => {
  await signIn(page, EMPLOYEE);
  await page.getByRole("button", { name: "New booking" }).click();
  await page.getByLabel("Date", { exact: true }).fill(isoDaysFromToday(1));
  await choose(page, "Start time", "14:00");
  await choose(page, "End time", "13:00");
  await page.getByLabel("Purpose").fill("Backwards meeting");
  await page.getByRole("button", { name: "Book room" }).click();
  await expect(page.getByText("Invalid time slot")).toBeVisible();
});

test("a blank purpose is refused [R5.5]", async ({ page }) => {
  await signIn(page, EMPLOYEE);
  await page.getByRole("button", { name: "New booking" }).click();
  await page.getByRole("button", { name: "Book room" }).click();
  await expect(page.getByText("Purpose is required")).toBeVisible();
});

test("clicking a free slot opens the form with that room and time [R6.2]", async ({ page }) => {
  await signIn(page, EMPLOYEE);
  await page.getByLabel("Show bookings for").fill(isoDaysFromToday(1));
  await page.getByRole("button", { name: "Book Beacon Room at 15:00" }).click();
  await expect(page.getByRole("combobox", { name: "Room", exact: true })).toContainText("Beacon Room");
  await expect(page.getByRole("combobox", { name: "Start time", exact: true })).toContainText("15:00");
});

test("the owner cancels a future booking and the slot is free again [R7.1]", async ({ page, request }) => {
  const employee = await tokenFor(request, EMPLOYEE);
  const cedar = await roomIdByName(request, employee, "Cedar Room");
  await createBooking(request, employee, {
    roomId: cedar,
    date: isoDaysFromToday(1),
    startTime: "16:00",
    endTime: "16:30",
    purpose: "Cancel this meeting",
  });

  await signIn(page, EMPLOYEE);
  await page.goto("/bookings");
  const item = page.getByRole("listitem").filter({ hasText: "Cancel this meeting" });
  await item.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Cancel this meeting" })).toHaveCount(0);

  await page.getByRole("link", { name: "Calendar" }).click();
  await page.getByLabel("Show bookings for").fill(isoDaysFromToday(1));
  await expect(page.getByRole("button", { name: "Book Cedar Room at 16:00" })).toBeVisible();
});

test("an employee cannot cancel another person's booking [R7.2]", async ({ request }) => {
  const admin = await tokenFor(request, ADMIN);
  const employee = await tokenFor(request, EMPLOYEE);
  const delta = await roomIdByName(request, admin, "Delta Room");
  const created = await createBooking(request, admin, {
    roomId: delta,
    date: isoDaysFromToday(3),
    startTime: "10:00",
    endTime: "11:00",
    purpose: "Admin only review",
  });
  const { id } = await created.json();

  const res = await request.post(`/api/bookings/${id}/cancel`, {
    headers: { Authorization: `Bearer ${employee}` },
  });
  expect(res.status()).toBe(403);
  expect((await res.json()).error).toBe("You can only cancel your own bookings");
});

test("a booking that has already started has no Cancel button [R7.3]", async ({ page, request }) => {
  const employee = await tokenFor(request, EMPLOYEE);
  const beacon = await roomIdByName(request, employee, "Beacon Room");
  const tomorrow = isoDaysFromToday(1);
  await createBooking(request, employee, {
    roomId: beacon,
    date: tomorrow,
    startTime: "10:00",
    endTime: "11:00",
    purpose: "Already started",
  });

  await page.clock.setFixedTime(new Date(`${tomorrow}T10:30:00`));
  await signIn(page, EMPLOYEE);
  await page.goto("/bookings");
  const item = page.getByRole("listitem").filter({ hasText: "Already started" });
  await expect(item).toBeVisible();
  await expect(item.getByRole("button", { name: "Cancel", exact: true })).toHaveCount(0);
});
