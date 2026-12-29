import { defineHandler } from "nitro";
import { readBody, setResponseStatus } from "nitro/h3";
import { hashSync } from "bcryptjs";

import { db } from "../../utils/db";
import { authorize, toPublicUser, type UserRow } from "../../utils/auth";
import { fail } from "../../utils/http";

export default defineHandler(async (event) => {
  const auth = authorize(event, true);
  if ("error" in auth) return fail(event, auth.status, auth.error);

  const body = (await readBody<Record<string, unknown>>(event)) ?? {};
  const name = String(body.name ?? "").trim();
  if (!name) return fail(event, 400, "Name is required", "name");
  const email = String(body.email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return fail(event, 400, "Enter a valid email address", "email");
  }
  const password = String(body.password ?? "");
  if (password.length < 8) {
    return fail(event, 400, "Password must be at least 8 characters", "password");
  }
  if (body.role !== "admin" && body.role !== "employee") {
    return fail(event, 400, "Role must be admin or employee", "role");
  }

  if (db.prepare("SELECT id FROM users WHERE email = ?").get(email)) {
    return fail(event, 409, "Email already exists", "email");
  }

  const row = db
    .prepare(
      "INSERT INTO users (name, email, password_hash, role, active) VALUES (?, ?, ?, ?, 1) RETURNING *",
    )
    .get(name, email, hashSync(password, 10), body.role) as unknown as UserRow;
  setResponseStatus(event, 201);
  return { ...toPublicUser(row), active: true };
});
