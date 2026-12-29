import { defineHandler } from "nitro";
import { getRouterParam } from "nitro/h3";

import { db } from "../../../utils/db";
import { authorize, type UserRow } from "../../../utils/auth";
import { fail } from "../../../utils/http";

export default defineHandler((event) => {
  const auth = authorize(event, true);
  if ("error" in auth) return fail(event, auth.status, auth.error);

  const id = Number(getRouterParam(event, "id"));
  if (id === auth.user.id) return fail(event, 400, "You cannot delete your own account");
  const target = db.prepare("SELECT id FROM users WHERE id = ?").get(id) as UserRow | undefined;
  if (!target) return fail(event, 404, "User not found");

  // Their bookings stay, and show as "Deleted user" (the foreign key is set to null).
  db.prepare("DELETE FROM users WHERE id = ?").run(id);
  return { ok: true };
});
