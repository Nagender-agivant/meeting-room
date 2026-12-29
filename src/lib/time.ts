/** Booking times: 30-minute slots from 08:00 to 18:00, shown as HH:MM. */

export function minutesToTime(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function addMinutes(time: string, minutes: number): string {
  const [h, m] = time.split(":").map(Number);
  return minutesToTime(h * 60 + m + minutes);
}

/** Start times a booking can begin at: 08:00 to 17:30. */
export const START_TIMES = Array.from({ length: 20 }, (_, i) => minutesToTime(480 + i * 30));

/** End times a booking can finish at: 08:30 to 18:00. */
export const END_TIMES = Array.from({ length: 20 }, (_, i) => minutesToTime(510 + i * 30));

/** Today's date as YYYY-MM-DD in local time. */
export function todayISO(): string {
  return dateToISO(new Date());
}

export function dateToISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** A local date and time from a YYYY-MM-DD date and an HH:MM time. */
export function dateTime(date: string, time: string): Date {
  return new Date(`${date}T${time}:00`);
}

export function formatDay(date: string): string {
  return dateTime(date, "00:00").toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
