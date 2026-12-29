import { defineHandler } from "nitro";
import { getQuery } from "nitro/h3";

import { db } from "../../utils/db";
import { authorize } from "../../utils/auth";
import { fail } from "../../utils/http";
import { BOOKING_QUERY, toBooking, type BookingRow } from "../../utils/bookings";

export default defineHandler((event) => {
  const auth = authorize(event);
  if ("error" in auth) return fail(event, auth.status, auth.error);

  const date = String(getQuery(event).date ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail(event, 400, "Choose a valid date");

  const rows = db
    .prepare(`${BOOKING_QUERY} WHERE b.booking_date = ? AND b.status = 'active' ORDER BY b.start_time`)
    .all(date) as unknown as BookingRow[];
  return rows.map(toBooking);
});
