import { defineHandler } from "nitro";
import { readBody } from "nitro/h3";

import { db } from "../../../utils/db";
import { checkPassword, signToken, toPublicUser, type UserRow } from "../../../utils/auth";
import { fail } from "../../../utils/http";

export default defineHandler(async (event) => {
  const body = (await readBody<{ email?: string; password?: string }>(event)) ?? {};
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as UserRow | undefined;
  if (!user || !user.active || !checkPassword(password, user.password_hash)) {
    return fail(event, 401, "Invalid email or password");
  }
  const publicUser = toPublicUser(user);
  return { token: signToken(publicUser), user: publicUser };
});
