/**
 * One card per room, with its 30-minute slots for the day. Free slots are
 * buttons that open the booking form; booked slots show the purpose; slots
 * that have passed are greyed out.
 */
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Booking, Room } from "@/lib/api";
import { dateTime, START_TIMES } from "@/lib/time";
import { cn } from "@/lib/utils";

interface DayGridProps {
  rooms: Room[];
  bookings: Booking[];
  date: string;
  onBook: (roomId: number, startTime: string) => void;
}

export function DayGrid({ rooms, bookings, date, onBook }: DayGridProps) {
  const now = new Date();

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {rooms.map((room) => (
        <Card key={room.id} className={cn(!room.active && "opacity-70")}>
          <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
            <div className="min-w-0">
              <CardTitle className="truncate text-lg">{room.name}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {room.location || "No location"} · Seats {room.capacity}
              </p>
            </div>
            {room.active ? null : <Badge variant="secondary">Inactive</Badge>}
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-5">
              {START_TIMES.map((slot) => {
                const booking = bookings.find(
                  (b) => b.roomId === room.id && b.startTime <= slot && b.endTime > slot,
                );
                const passed = dateTime(date, slot) < now;
                const cellClass = "h-auto min-h-16 flex-col items-start gap-0.5 whitespace-normal px-2.5 py-2 text-left";

                if (booking) {
                  return (
                    <div
                      key={slot}
                      className={cn(
                        "flex min-h-16 flex-col items-start gap-0.5 rounded-md border border-primary/30 bg-accent px-2.5 py-2 text-xs",
                        booking.startTime !== slot && "border-dashed",
                      )}
                    >
                      <span className="font-medium text-primary">{slot}</span>
                      <span className="line-clamp-2 break-words text-foreground">
                        {booking.startTime === slot ? booking.purpose : "Booked"}
                      </span>
                    </div>
                  );
                }

                if (!room.active || passed) {
                  return (
                    <Button
                      key={slot}
                      variant="outline"
                      disabled
                      className={cellClass}
                    >
                      <span className="text-xs font-medium">{slot}</span>
                      <span className="text-xs text-muted-foreground">
                        {room.active ? "Past" : "Unavailable"}
                      </span>
                    </Button>
                  );
                }

                return (
                  <Button
                    key={slot}
                    variant="outline"
                    aria-label={`Book ${room.name} at ${slot}`}
                    onClick={() => onBook(room.id, slot)}
                    className={cn(cellClass, "border-emerald-600/40 hover:border-primary")}
                  >
                    <span className="text-xs font-medium">{slot}</span>
                    <span className="text-xs text-muted-foreground">Free</span>
                  </Button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
