import { defineHandler } from "nitro";

import { db } from "../../utils/db";
import { authorize, toPublicUser, type UserRow } from "../../utils/auth";
import { fail } from "../../utils/http";

export default defineHandler((event) => {
  const auth = authorize(event, true);
  if ("error" in auth) return fail(event, auth.status, auth.error);
  const rows = db.prepare("SELECT * FROM users ORDER BY name").all() as unknown as UserRow[];
  return rows.map((u) => ({ ...toPublicUser(u), active: u.active === 1 }));
});
