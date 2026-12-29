/**
 * Calls the app's own server at /api, adding the signed-in user's JWT.
 * A failed call throws an ApiError whose message is ready to show on screen.
 */
import { getToken, signOut } from "@/lib/auth";

export class ApiError extends Error {
  status: number;
  field?: string;

  constructor(message: string, status: number, field?: string) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError("Could not reach the server. Check your connection and try again.", 0);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    // A token the server no longer accepts (expired, or the user was removed) ends the session.
    if (response.status === 401 && token) signOut();
    throw new ApiError(
      data.error ?? "Something went wrong. Please try again.",
      response.status,
      data.field,
    );
  }
  return data as T;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: "admin" | "employee";
}

export interface Room {
  id: number;
  name: string;
  capacity: number;
  location: string;
  amenities: string[];
  active: boolean;
}

export interface Booking {
  id: number;
  roomId: number;
  roomName: string;
  ownerId: number | null;
  ownerName: string;
  date: string;
  startTime: string;
  endTime: string;
  purpose: string;
  status: string;
}

export interface ManagedUser extends User {
  active: boolean;
}
