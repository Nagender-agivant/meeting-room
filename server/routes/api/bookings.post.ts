import { defineHandler } from "nitro";
import { readBody, setResponseStatus } from "nitro/h3";

import { db } from "../../utils/db";
import { authorize } from "../../utils/auth";
import { fail } from "../../utils/http";
import { BOOKING_QUERY, at, toBooking, toMinutes, type BookingRow } from "../../utils/bookings";

const OPENING = 8 * 60;
const CLOSING = 18 * 60;

interface BookingInput {
  roomId?: unknown;
  date?: unknown;
  startTime?: unknown;
  endTime?: unknown;
  purpose?: unknown;
}

export default defineHandler(async (event) => {
  const auth = authorize(event);
  if ("error" in auth) return fail(event, auth.status, auth.error);

  const body = (await readBody<BookingInput>(event)) ?? {};
  const purpose = String(body.purpose ?? "").trim();
  if (!purpose) return fail(event, 400, "Purpose is required", "purpose");

  const date = String(body.date ?? "");
  const startTime = String(body.startTime ?? "");
  const endTime = String(body.endTime ?? "");
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  const validSlot =
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    start !== null &&
    end !== null &&
    start % 30 === 0 &&
    end % 30 === 0 &&
    start >= OPENING &&
    end <= CLOSING &&
    end > start &&
    !Number.isNaN(at(date, startTime).getTime());
  if (!validSlot) return fail(event, 400, "Invalid time slot", "startTime");

  if (at(date, startTime) < new Date()) {
    return fail(event, 400, "Cannot book in the past", "date");
  }

  const room = db.prepare("SELECT * FROM rooms WHERE id = ?").get(Number(body.roomId)) as
    | { id: number; active: number }
    | undefined;
  if (!room) return fail(event, 400, "Choose a meeting room", "roomId");
  if (!room.active) return fail(event, 400, "This room is inactive", "roomId");

  const overlap = db
    .prepare(
      `SELECT id FROM bookings
       WHERE room_id = ? AND booking_date = ? AND status = 'active'
         AND start_time < ? AND end_time > ?`,
    )
    .get(room.id, date, endTime, startTime);
  if (overlap) return fail(event, 409, "Room already booked for this time", "startTime");

  const { id } = db
    .prepare(
      "INSERT INTO bookings (room_id, user_id, booking_date, start_time, end_time, purpose, status) VALUES (?, ?, ?, ?, ?, ?, 'active') RETURNING id",
    )
    .get(room.id, auth.user.id, date, startTime, endTime, purpose) as { id: number };
  const row = db
    .prepare(`${BOOKING_QUERY} WHERE b.id = ?`)
    .get(id) as unknown as BookingRow;
  setResponseStatus(event, 201);
  return toBooking(row);
});
