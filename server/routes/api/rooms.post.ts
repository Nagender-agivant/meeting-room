import { defineHandler } from "nitro";
import { readBody, setResponseStatus } from "nitro/h3";

import { db } from "../../utils/db";
import { authorize } from "../../utils/auth";
import { fail } from "../../utils/http";
import { toRoom, validateRoom, type RoomInput, type RoomRow } from "../../utils/rooms";

export default defineHandler(async (event) => {
  const auth = authorize(event, true);
  if ("error" in auth) return fail(event, auth.status, auth.error);

  const checked = validateRoom((await readBody<RoomInput>(event)) ?? {});
  if ("error" in checked) return fail(event, 400, checked.error, checked.field);
  const v = checked.value;

  if (db.prepare("SELECT id FROM rooms WHERE name = ?").get(v.name)) {
    return fail(event, 409, "A room with this name already exists", "name");
  }

  const row = db
    .prepare(
      "INSERT INTO rooms (name, capacity, location, amenities, active) VALUES (?, ?, ?, ?, ?) RETURNING *",
    )
    .get(v.name, v.capacity, v.location, v.amenities, v.active) as unknown as RoomRow;
  setResponseStatus(event, 201);
  return toRoom(row);
});
