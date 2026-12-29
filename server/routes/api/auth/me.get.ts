import { defineHandler } from "nitro";

import { authorize, toPublicUser } from "../../../utils/auth";
import { fail } from "../../../utils/http";

export default defineHandler((event) => {
  const auth = authorize(event);
  if ("error" in auth) return fail(event, auth.status, auth.error);
  return toPublicUser(auth.user);
});
