import type { H3Event } from "nitro/h3";
import { setResponseStatus } from "nitro/h3";

/** Sends an error status with a message the screens can show, and the field it is about. */
export function fail(event: H3Event, status: number, error: string, field?: string) {
  setResponseStatus(event, status);
  return { error, field };
}
