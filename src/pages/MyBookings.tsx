import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck } from "lucide-react";
import { toast } from "sonner";

import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api, type Booking } from "@/lib/api";
import { useUser } from "@/lib/auth";
import { dateTime, formatDay } from "@/lib/time";

export default function MyBookings() {
  const user = useUser();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === "admin";
  const now = new Date();

  const bookings = useQuery({
    queryKey: ["bookings", "upcoming"],
    queryFn: () => api<Booking[]>("/bookings/upcoming"),
  });

  const cancel = useMutation({
    mutationFn: (id: number) => api<Booking>(`/bookings/${id}/cancel`, { method: "POST" }),
    onSuccess: () => {
      toast.success("Booking cancelled");
      void queryClient.invalidateQueries({ queryKey: ["bookings"] });
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <PageContainer>
      <PageHeader
        title={isAdmin ? "All bookings" : "My bookings"}
        description={
          isAdmin
            ? "Upcoming bookings from everyone. You can cancel any of them."
            : "Your upcoming meeting room bookings."
        }
      />

      {bookings.isPending ? (
        <LoadingState variant="list" count={3} />
      ) : bookings.error ? (
        <ErrorState message={bookings.error.message} onRetry={() => void bookings.refetch()} />
      ) : bookings.data.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="No upcoming bookings"
          description="Rooms you book will appear here."
          action={
            <Button asChild>
              <Link to="/">Book a room</Link>
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3">
          {bookings.data.map((booking) => {
            const started = dateTime(booking.date, booking.startTime) <= now;
            const canCancel = (isAdmin || booking.ownerId === user?.id) && !started;
            return (
              <li
                key={booking.id}
                className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <p className="font-medium">{booking.purpose}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatDay(booking.date)} · {booking.startTime}–{booking.endTime} · {booking.roomName}
                  </p>
                  {isAdmin ? (
                    <p className="text-sm text-muted-foreground">Booked by {booking.ownerName}</p>
                  ) : null}
                </div>
                <div className="flex items-center gap-3">
                  {started ? <Badge variant="secondary">In progress</Badge> : null}
                  {canCancel ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={cancel.isPending}
                      onClick={() => cancel.mutate(booking.id)}
                    >
                      Cancel
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </PageContainer>
  );
}
