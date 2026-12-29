import { test, expect, APIRequestContext } from "@playwright/test";

// The FastAPI server started with: uvicorn main:app --port 8000 (run from the backend folder).
const API = process.env.ROOMBOOK_API_URL ?? "http://localhost:8000";

function ymd(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// A day far enough ahead that earlier test runs never block it.
function futureDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 60 + Math.floor(Math.random() * 300));
  return ymd(d);
}

function pastDate(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return ymd(d);
}

async function signIn(request: APIRequestContext, email: string, password: string) {
  const res = await request.post(`${API}/api/auth/login`, { data: { email, password } });
  expect(res.ok(), "sign-in should succeed").toBeTruthy();
  const body = await res.json();
  return { Authorization: `Bearer ${body.access_token}` };
}

async function roomIdByName(request: APIRequestContext, headers: Record<string, string>, name: string) {
  const rooms = await (await request.get(`${API}/api/rooms`, { headers })).json();
  return rooms.find((r: { name: string }) => r.name === name).id as number;
}

test("a wrong password is refused [R1.2]", async ({ request }) => {
  const res = await request.post(`${API}/api/auth/login`, {
    data: { email: "employee@example.com", password: "wrong-password" },
  });
  expect(res.status()).toBe(401);
  expect((await res.json()).detail).toBe("Invalid email or password");
});

test("an employee is refused on admin endpoints [R2.1]", async ({ request }) => {
  const headers = await signIn(request, "employee@example.com", "Employee@123");
  const res = await request.get(`${API}/api/users`, { headers });
  expect(res.status()).toBe(403);
});

test("a duplicate email is refused [R4.1]", async ({ request }) => {
  const headers = await signIn(request, "admin@example.com", "Admin@123");
  const res = await request.post(`${API}/api/users`, {
    headers,
    data: { name: "Copycat", email: "admin@example.com", password: "Secret1", role: "employee" },
  });
  expect(res.status()).toBe(409);
  expect((await res.json()).detail).toBe("Email already exists");
});

test("a blank room name or capacity below 1 is refused [R3.1]", async ({ request }) => {
  const headers = await signIn(request, "admin@example.com", "Admin@123");
  const blankName = await request.post(`${API}/api/rooms`, {
    headers,
    data: { name: "   ", capacity: 4, location: "", amenities: [], is_active: true },
  });
  expect(blankName.status()).toBe(400);
  expect((await blankName.json()).detail).toBe("Room name is required");

  const lowCapacity = await request.post(`${API}/api/rooms`, {
    headers,
    data: { name: "Tiny", capacity: 0, location: "", amenities: [], is_active: true },
  });
  expect(lowCapacity.status()).toBe(400);
  expect((await lowCapacity.json()).detail).toBe("Capacity must be at least 1");
});

test("a valid booking is saved and listed for its day [R5.1]", async ({ request }) => {
  const headers = await signIn(request, "employee@example.com", "Employee@123");
  const day = futureDate();
  const roomId = await roomIdByName(request, headers, "Oak");
  const res = await request.post(`${API}/api/bookings`, {
    headers,
    data: { room_id: roomId, date: day, start_time: "09:00", end_time: "10:00", purpose: "Planning" },
  });
  expect(res.status()).toBe(201);
  const booking = await res.json();

  const list = await (await request.get(`${API}/api/bookings?date=${day}`, { headers })).json();
  expect(list.map((b: { id: number }) => b.id)).toContain(booking.id);
});

test("an overlapping booking in the same room is refused [R5.2]", async ({ request }) => {
  const headers = await signIn(request, "employee@example.com", "Employee@123");
  const day = futureDate();
  const roomId = await roomIdByName(request, headers, "Cedar");
  const first = await request.post(`${API}/api/bookings`, {
    headers,
    data: { room_id: roomId, date: day, start_time: "13:00", end_time: "14:00", purpose: "Review" },
  });
  expect(first.status()).toBe(201);

  const overlap = await request.post(`${API}/api/bookings`, {
    headers,
    data: { room_id: roomId, date: day, start_time: "13:30", end_time: "14:30", purpose: "Clash" },
  });
  expect(overlap.status()).toBe(409);
  expect((await overlap.json()).detail).toBe("Room already booked for this time");
});

test("a booking in the past is refused [R5.3]", async ({ request }) => {
  const headers = await signIn(request, "employee@example.com", "Employee@123");
  const roomId = await roomIdByName(request, headers, "Oak");
  const res = await request.post(`${API}/api/bookings`, {
    headers,
    data: { room_id: roomId, date: pastDate(), start_time: "09:00", end_time: "10:00", purpose: "Late" },
  });
  expect(res.status()).toBe(400);
  expect((await res.json()).detail).toBe("Cannot book in the past");
});

test("an invalid time slot is refused [R5.4]", async ({ request }) => {
  const headers = await signIn(request, "employee@example.com", "Employee@123");
  const roomId = await roomIdByName(request, headers, "Oak");
  const day = futureDate();
  const cases = [
    { start_time: "09:15", end_time: "10:00" }, // not on a 30-minute boundary
    { start_time: "10:00", end_time: "09:30" }, // end before start
    { start_time: "07:30", end_time: "08:30" }, // before 08:00
    { start_time: "17:30", end_time: "18:30" }, // after 18:00
  ];
  for (const times of cases) {
    const res = await request.post(`${API}/api/bookings`, {
      headers,
      data: { room_id: roomId, date: day, purpose: "Slot test", ...times },
    });
    expect(res.status(), JSON.stringify(times)).toBe(400);
    expect((await res.json()).detail).toBe("Invalid time slot");
  }
});

test("a booking without a purpose is refused [R5.5]", async ({ request }) => {
  const headers = await signIn(request, "employee@example.com", "Employee@123");
  const roomId = await roomIdByName(request, headers, "Oak");
  const res = await request.post(`${API}/api/bookings`, {
    headers,
    data: { room_id: roomId, date: futureDate(), start_time: "09:00", end_time: "10:00", purpose: "   " },
  });
  expect(res.status()).toBe(400);
  expect((await res.json()).detail).toBe("Purpose is required");
});

test("the owner's cancelled booking frees the slot [R7.1]", async ({ request }) => {
  const headers = await signIn(request, "employee@example.com", "Employee@123");
  const day = futureDate();
  const roomId = await roomIdByName(request, headers, "Birch");
  const body = { room_id: roomId, date: day, start_time: "11:00", end_time: "11:30", purpose: "Sync" };

  const created = await (await request.post(`${API}/api/bookings`, { headers, data: body })).json();
  const cancel = await request.post(`${API}/api/bookings/${created.id}/cancel`, { headers });
  expect(cancel.status()).toBe(200);
  expect((await cancel.json()).status).toBe("cancelled");

  const rebook = await request.post(`${API}/api/bookings`, { headers, data: body });
  expect(rebook.status()).toBe(201);
});

test("an employee cannot cancel another person's booking [R7.2]", async ({ request }) => {
  const priya = await signIn(request, "priya.nair@example.com", "Employee@123");
  const employee = await signIn(request, "employee@example.com", "Employee@123");
  const roomId = await roomIdByName(request, priya, "Pine");
  const booking = await (await request.post(`${API}/api/bookings`, {
    headers: priya,
    data: { room_id: roomId, date: futureDate(), start_time: "15:00", end_time: "16:00", purpose: "Town hall prep" },
  })).json();

  const res = await request.post(`${API}/api/bookings/${booking.id}/cancel`, { headers: employee });
  expect(res.status()).toBe(403);
  expect((await res.json()).detail).toBe("You can only cancel your own bookings");
});
