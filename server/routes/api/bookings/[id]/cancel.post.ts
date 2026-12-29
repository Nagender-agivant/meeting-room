import { defineHandler } from "nitro";
import { getRouterParam } from "nitro/h3";

import { db } from "../../../../utils/db";
import { authorize } from "../../../../utils/auth";
import { fail } from "../../../../utils/http";
import { BOOKING_QUERY, at, toBooking, type BookingRow } from "../../../../utils/bookings";

export default defineHandler((event) => {
  const auth = authorize(event);
  if ("error" in auth) return fail(event, auth.status, auth.error);

  const id = Number(getRouterParam(event, "id"));
  const booking = db
    .prepare(`${BOOKING_QUERY} WHERE b.id = ?`)
    .get(id) as unknown as BookingRow | undefined;
  if (!booking) return fail(event, 404, "Booking not found");

  const isOwner = booking.user_id === auth.user.id;
  if (!isOwner && auth.user.role !== "admin") {
    return fail(event, 403, "You can only cancel your own bookings");
  }
  if (booking.status === "cancelled") return fail(event, 409, "Booking is already cancelled");
  if (at(booking.booking_date, booking.start_time) <= new Date()) {
    return fail(event, 409, "This booking has already started");
  }

  db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(id);
  return toBooking({ ...booking, status: "cancelled" });
});
