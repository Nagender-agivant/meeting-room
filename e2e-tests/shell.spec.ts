import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

const ADMIN = { email: "admin@example.com", password: "Admin@123" };
const EMPLOYEE = { email: "employee@example.com", password: "Employee@123" };

async function signIn(page: Page, user: { email: string; password: string }) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Daily calendar" })).toBeVisible();
}

// Lets a test slow down or fail the room request made by the page, via a flag in sessionStorage.
async function useRoomsFlags(page: Page) {
  await page.addInitScript(() => {
    const realFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = String(input instanceof Request ? input.url : input);
      if (url.includes("/api/rooms") && sessionStorage.getItem("failRooms")) {
        return new Response(JSON.stringify({ error: "Rooms could not be loaded" }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/rooms") && sessionStorage.getItem("slowRooms")) {
        await new Promise((resolve) => setTimeout(resolve, 3000));
      }
      return realFetch(input, init);
    };
  });
}

async function setFlag(page: Page, flag: string, on: boolean) {
  await page.evaluate(
    ([name, value]) => {
      if (value) sessionStorage.setItem(name, "1");
      else sessionStorage.removeItem(name);
    },
    [flag, on] as const,
  );
}

test("a valid sign-in stores the token and opens the calendar [R1.1]", async ({ page }) => {
  await signIn(page, EMPLOYEE);
  await expect(page).toHaveURL(/\/$/);
  const session = await page.evaluate(() => localStorage.getItem("app:session"));
  expect(session).toContain("token");
});

test("a wrong password shows 'Invalid email or password' and stays on login [R1.2]", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(ADMIN.email);
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Invalid email or password")).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("a signed-out visitor opening another page is sent to login [R1.3]", async ({ page }) => {
  await page.goto("/bookings");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Sign in to RoomBook" })).toBeVisible();
});

test("signing out clears the token and returns to login [R1.4]", async ({ page }) => {
  await signIn(page, EMPLOYEE);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  const session = await page.evaluate(() => localStorage.getItem("app:session"));
  expect(session ?? "").not.toContain("token");
});

test("an employee calling an admin endpoint gets 403 Forbidden [R2.1]", async ({ request }) => {
  const login = await request.post("/api/auth/login", { data: EMPLOYEE });
  const { token } = (await login.json()) as { token: string };
  const res = await request.post("/api/rooms", {
    headers: { Authorization: `Bearer ${token}` },
    data: { name: "Shell Test Room", capacity: 4 },
  });
  expect(res.status()).toBe(403);
});

test("an employee sees no Admin menu and is sent to the calendar from admin pages [R2.2]", async ({ page }) => {
  await signIn(page, EMPLOYEE);
  await expect(page.getByRole("link", { name: "Users", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Rooms", exact: true })).toHaveCount(0);
  await page.goto("/users");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "Daily calendar" })).toBeVisible();
});

test("while rooms are loading, a loading indicator is shown [R9.1]", async ({ page }) => {
  await useRoomsFlags(page);
  await signIn(page, ADMIN);
  await setFlag(page, "slowRooms", true);
  await page.reload();
  await expect(page.getByRole("status", { name: "Loading" })).toBeVisible();
  await setFlag(page, "slowRooms", false);
  await expect(page.getByRole("status", { name: "Loading" })).toHaveCount(0, { timeout: 10000 });
});

test("a failed request shows an error with a Retry button that recovers [R9.2]", async ({ page }) => {
  await useRoomsFlags(page);
  await signIn(page, ADMIN);
  await setFlag(page, "failRooms", true);
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("Rooms could not be loaded");
  await setFlag(page, "failRooms", false);
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Daily calendar" })).toBeVisible();
});

test("on a phone the navigation is stacked behind a menu button [R9.3]", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, EMPLOYEE);
  const menuButton = page.getByRole("button", { name: "Toggle Sidebar" });
  await expect(menuButton).toBeVisible();
  await expect(page.getByRole("link", { name: "Calendar", exact: true })).toBeHidden();
  await menuButton.click();
  await expect(page.getByRole("link", { name: "Calendar", exact: true })).toBeVisible();
});
