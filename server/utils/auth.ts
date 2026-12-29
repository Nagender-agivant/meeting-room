import { compareSync } from "bcryptjs";
import jwt from "jsonwebtoken";
import type { H3Event } from "nitro/h3";
import { getRequestHeaders } from "nitro/h3";

import { db } from "./db";

const SECRET = process.env.JWT_SECRET ?? "roombook-prototype-secret";

export interface UserRow {
  id: number;
  name: string;
  email: string;
  role: string;
  active: number;
  password_hash: string;
}

export interface PublicUser {
  id: number;
  name: string;
  email: string;
  role: string;
}

export function toPublicUser(user: UserRow): PublicUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

export function signToken(user: PublicUser): string {
  return jwt.sign({ sub: String(user.id) }, SECRET, { expiresIn: "8h" });
}

export function checkPassword(password: string, hash: string): boolean {
  return compareSync(password, hash);
}

export type Authorized = { user: UserRow } | { status: number; error: string };

/** Reads the JWT from the request and loads the user fresh from the database. */
export function authorize(event: H3Event, adminOnly = false): Authorized {
  const header = getRequestHeaders(event).authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  let id: number;
  try {
    id = Number((jwt.verify(token, SECRET) as jwt.JwtPayload).sub);
  } catch {
    return { status: 401, error: "Please sign in again" };
  }
  const user = db
    .prepare("SELECT id, name, email, role, active, password_hash FROM users WHERE id = ?")
    .get(id) as UserRow | undefined;
  if (!user || !user.active) return { status: 401, error: "Please sign in again" };
  if (adminOnly && user.role !== "admin") {
    return { status: 403, error: "Only admins can do this" };
  }
  return { user };
}
