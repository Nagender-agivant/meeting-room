export const BOOKING_QUERY = `
SELECT b.id, b.room_id, b.user_id, b.booking_date, b.start_time, b.end_time,
       b.purpose, b.status, r.name AS room_name, u.name AS owner_name
FROM bookings b
JOIN rooms r ON r.id = b.room_id
LEFT JOIN users u ON u.id = b.user_id`;

export interface BookingRow {
  id: number;
  room_id: number;
  user_id: number | null;
  booking_date: string;
  start_time: string;
  end_time: string;
  purpose: string;
  status: string;
  room_name: string;
  owner_name: string | null;
}

export function toBooking(b: BookingRow) {
  return {
    id: b.id,
    roomId: b.room_id,
    roomName: b.room_name,
    ownerId: b.user_id,
    ownerName: b.owner_name ?? "Deleted user",
    date: b.booking_date,
    startTime: b.start_time,
    endTime: b.end_time,
    purpose: b.purpose,
    status: b.status,
  };
}

/** A local date and time, e.g. at("2025-06-01", "09:30"). */
export function at(date: string, time: string): Date {
  return new Date(`${date}T${time}:00`);
}

export function todayString(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toMinutes(time: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}
