import { hashSync } from "bcryptjs";
import type { DatabaseSync } from "node:sqlite";

const USERS = [
  { name: "Ava Admin", email: "admin@example.com", password: "Admin@123", role: "admin" },
  { name: "Eli Employee", email: "employee@example.com", password: "Employee@123", role: "employee" },
  { name: "Priya Shah", email: "priya.shah@example.com", password: "Employee@123", role: "employee" },
  { name: "Liam Chen", email: "liam.chen@example.com", password: "Employee@123", role: "employee" },
  { name: "Sofia Rossi", email: "sofia.rossi@example.com", password: "Employee@123", role: "employee" },
  { name: "Omar Haddad", email: "omar.haddad@example.com", password: "Employee@123", role: "employee" },
];

const ROOMS = [
  { name: "Atlas Room", capacity: 4, location: "Floor 2, East wing", amenities: "Whiteboard,Monitor", active: 1 },
  { name: "Beacon Room", capacity: 8, location: "Floor 2, West wing", amenities: "Video call,Whiteboard", active: 1 },
  { name: "Cedar Room", capacity: 6, location: "Floor 3", amenities: "Video call,TV screen", active: 1 },
  { name: "Delta Room", capacity: 12, location: "Floor 3", amenities: "Projector,Video call,Whiteboard", active: 1 },
  { name: "Echo Room", capacity: 2, location: "Floor 1", amenities: "Phone booth", active: 1 },
  { name: "Fjord Room", capacity: 10, location: "Ground floor", amenities: "Projector,Video call", active: 1 },
  { name: "Garden Room", capacity: 6, location: "Ground floor", amenities: "Whiteboard", active: 0 },
];

// dayOffset counts from today: 0 is today, 1 is tomorrow.
const BOOKINGS = [
  { owner: "admin@example.com", room: "Delta Room", dayOffset: 0, start: "14:00", end: "15:00", purpose: "Board pre-read review", status: "active" },
  { owner: "employee@example.com", room: "Atlas Room", dayOffset: 1, start: "09:00", end: "10:30", purpose: "Sprint planning", status: "active" },
  { owner: "priya.shah@example.com", room: "Beacon Room", dayOffset: 1, start: "11:00", end: "12:00", purpose: "Client onboarding call", status: "active" },
  { owner: "liam.chen@example.com", room: "Cedar Room", dayOffset: 1, start: "14:00", end: "15:30", purpose: "Design critique", status: "active" },
  { owner: "admin@example.com", room: "Beacon Room", dayOffset: 1, start: "16:00", end: "17:00", purpose: "Leadership sync", status: "cancelled" },
  { owner: "sofia.rossi@example.com", room: "Delta Room", dayOffset: 2, start: "10:00", end: "11:00", purpose: "Budget review", status: "active" },
  { owner: "omar.haddad@example.com", room: "Fjord Room", dayOffset: 2, start: "13:00", end: "14:30", purpose: "Vendor demo", status: "active" },
  { owner: "employee@example.com", room: "Atlas Room", dayOffset: 2, start: "15:30", end: "16:30", purpose: "One-to-one", status: "active" },
  { owner: "priya.shah@example.com", room: "Cedar Room", dayOffset: 0, start: "10:00", end: "11:30", purpose: "Team retro", status: "active" },
];

function dateFromToday(dayOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function seedDemoData(db: DatabaseSync): void {
  const insertUser = db.prepare(
    "INSERT INTO users (name, email, password_hash, role, active) VALUES (?, ?, ?, ?, 1)",
  );
  for (const u of USERS) {
    insertUser.run(u.name, u.email, hashSync(u.password, 10), u.role);
  }

  const insertRoom = db.prepare(
    "INSERT INTO rooms (name, capacity, location, amenities, active) VALUES (?, ?, ?, ?, ?)",
  );
  for (const r of ROOMS) {
    insertRoom.run(r.name, r.capacity, r.location, r.amenities, r.active);
  }

  const findUser = db.prepare("SELECT id FROM users WHERE email = ?");
  const findRoom = db.prepare("SELECT id FROM rooms WHERE name = ?");
  const insertBooking = db.prepare(
    "INSERT INTO bookings (room_id, user_id, booking_date, start_time, end_time, purpose, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  for (const b of BOOKINGS) {
    const room = findRoom.get(b.room) as { id: number };
    const user = findUser.get(b.owner) as { id: number };
    insertBooking.run(
      room.id,
      user.id,
      dateFromToday(b.dayOffset),
      b.start,
      b.end,
      b.purpose,
      b.status,
    );
  }
}
