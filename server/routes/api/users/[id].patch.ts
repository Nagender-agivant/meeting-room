import { defineHandler } from "nitro";
import { getRouterParam, readBody } from "nitro/h3";

import { db } from "../../../utils/db";
import { authorize, toPublicUser, type UserRow } from "../../../utils/auth";
import { fail } from "../../../utils/http";

export default defineHandler(async (event) => {
  const auth = authorize(event, true);
  if ("error" in auth) return fail(event, auth.status, auth.error);

  const id = Number(getRouterParam(event, "id"));
  const target = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
  if (!target) return fail(event, 404, "User not found");

  const body = (await readBody<{ role?: unknown; active?: unknown }>(event)) ?? {};
  if (target.id === auth.user.id && (body.role !== undefined || body.active !== undefined)) {
    return fail(event, 400, "You cannot change your own role or status");
  }
  if (body.role !== undefined && body.role !== "admin" && body.role !== "employee") {
    return fail(event, 400, "Role must be admin or employee", "role");
  }

  const role = body.role === undefined ? target.role : String(body.role);
  const active = body.active === undefined ? target.active : body.active ? 1 : 0;
  const row = db
    .prepare("UPDATE users SET role = ?, active = ? WHERE id = ? RETURNING *")
    .get(role, active, id) as unknown as UserRow;
  return { ...toPublicUser(row), active: row.active === 1 };
});
