import { defineHandler } from "nitro";

import { db } from "../../utils/db";
import { authorize } from "../../utils/auth";
import { fail } from "../../utils/http";
import { toRoom, type RoomRow } from "../../utils/rooms";

export default defineHandler((event) => {
  const auth = authorize(event);
  if ("error" in auth) return fail(event, auth.status, auth.error);
  const rows = db.prepare("SELECT * FROM rooms ORDER BY name").all() as unknown as RoomRow[];
  return rows.map(toRoom);
});
