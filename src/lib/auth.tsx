/**
 * Sign-in for RoomBook. The server issues a JWT at sign-in; it is kept between
 * visits and sent with every request by src/lib/api.ts. The server checks the
 * token and the role on every request too: these checks only decide what the
 * screens show.
 *
 *   // src/App.tsx: the sign-in page is open to everyone, the rest needs a user
 *   <Route path="/login" element={<Login />} />
 *   <Route path="/*" element={<RequireSignIn>...</RequireSignIn>} />
 *
 *   signIn(token, user);      // after a successful sign-in
 *   const user = useUser();   // who is signed in, or null
 *   signOut();                // clears the token
 */
import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";

import { createStore } from "@/lib/store";

export interface User {
  id: number;
  name: string;
  email: string;
  role: "admin" | "employee";
}

interface Session {
  token: string;
  user: User;
}

const session = createStore<Session | null>("session", () => null);

/** Who is signed in, or null. Redraws when that changes. */
export function useUser(): User | null {
  return session.use()?.user ?? null;
}

export function getToken(): string | null {
  return session.get()?.token ?? null;
}

export function signIn(token: string, user: User): void {
  session.set({ token, user });
}

export function signOut(): void {
  session.set(null);
}

/** Shows its content only to someone signed in; sends anyone else to /login. */
export function RequireSignIn({ children }: { children: ReactNode }) {
  const user = useUser();
  const location = useLocation();
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}

/** Shows its content only to an admin; sends everyone else to the calendar. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const user = useUser();
  if (user?.role !== "admin") return <Navigate to="/" replace />;
  return <>{children}</>;
}
