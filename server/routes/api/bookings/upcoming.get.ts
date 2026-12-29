import { defineHandler } from "nitro";

import { db } from "../../../utils/db";
import { authorize } from "../../../utils/auth";
import { fail } from "../../../utils/http";
import { BOOKING_QUERY, at, todayString, toBooking, type BookingRow } from "../../../utils/bookings";

/** Active bookings that have not ended yet: your own, or everyone's for an admin. */
export default defineHandler((event) => {
  const auth = authorize(event);
  if ("error" in auth) return fail(event, auth.status, auth.error);

  const rows = db
    .prepare(
      `${BOOKING_QUERY}
       WHERE b.status = 'active' AND b.booking_date >= ? AND (? = 'admin' OR b.user_id = ?)
       ORDER BY b.booking_date, b.start_time`,
    )
    .all(todayString(), auth.user.role, auth.user.id) as unknown as BookingRow[];
  const now = new Date();
  return rows
    .map(toBooking)
    .filter((b) => at(b.date, b.endTime) > now);
});
