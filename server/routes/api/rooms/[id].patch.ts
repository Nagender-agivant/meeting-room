import { defineHandler } from "nitro";
import { getRouterParam, readBody } from "nitro/h3";

import { db } from "../../../utils/db";
import { authorize } from "../../../utils/auth";
import { fail } from "../../../utils/http";
import { toRoom, validateRoom, type RoomInput, type RoomRow } from "../../../utils/rooms";

export default defineHandler(async (event) => {
  const auth = authorize(event, true);
  if ("error" in auth) return fail(event, auth.status, auth.error);

  const id = Number(getRouterParam(event, "id"));
  const existing = db.prepare("SELECT * FROM rooms WHERE id = ?").get(id) as RoomRow | undefined;
  if (!existing) return fail(event, 404, "Room not found");

  const body = ((await readBody<RoomInput>(event)) ?? {}) as RoomInput;
  const checked = validateRoom({
    name: existing.name,
    capacity: existing.capacity,
    location: existing.location,
    amenities: existing.amenities ? existing.amenities.split(",") : [],
    active: existing.active === 1,
    ...body,
  });
  if ("error" in checked) return fail(event, 400, checked.error, checked.field);
  const v = checked.value;

  if (db.prepare("SELECT id FROM rooms WHERE name = ? AND id != ?").get(v.name, id)) {
    return fail(event, 409, "A room with this name already exists", "name");
  }

  const row = db
    .prepare(
      "UPDATE rooms SET name = ?, capacity = ?, location = ?, amenities = ?, active = ? WHERE id = ? RETURNING *",
    )
    .get(v.name, v.capacity, v.location, v.amenities, v.active, id) as unknown as RoomRow;
  return toRoom(row);
});
