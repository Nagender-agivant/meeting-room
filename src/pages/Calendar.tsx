import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CalendarX, ChevronLeft, ChevronRight, Plus } from "lucide-react";

import { BookingForm } from "@/components/BookingForm";
import { DayGrid } from "@/components/DayGrid";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { api, type Booking, type Room } from "@/lib/api";
import { useUser } from "@/lib/auth";
import { dateToISO, formatDay, todayISO } from "@/lib/time";

interface NewBooking {
  roomId?: number;
  startTime?: string;
}

export default function Calendar() {
  const user = useUser();
  const [date, setDate] = useState(todayISO());
  const [newBooking, setNewBooking] = useState<NewBooking | null>(null);

  const rooms = useQuery({
    queryKey: ["rooms"],
    queryFn: () => api<Room[]>("/rooms"),
  });
  const bookings = useQuery({
    queryKey: ["bookings", date],
    queryFn: () => api<Booking[]>(`/bookings?date=${date}`),
  });

  const shiftDay = (days: number) => {
    const d = new Date(`${date}T00:00:00`);
    d.setDate(d.getDate() + days);
    setDate(dateToISO(d));
  };

  const retry = () => {
    void rooms.refetch();
    void bookings.refetch();
  };

  const activeRooms = rooms.data?.filter((room) => room.active) ?? [];

  return (
    <PageContainer>
      <PageHeader
        title="Daily calendar"
        description={`Room availability for ${formatDay(date)}.`}
        actions={
          <Button onClick={() => setNewBooking({})} disabled={activeRooms.length === 0}>
            <Plus className="size-4" />
            New booking
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Previous day" onClick={() => shiftDay(-1)}>
          <ChevronLeft className="size-4" />
        </Button>
        <Input
          type="date"
          aria-label="Show bookings for"
          value={date}
          onChange={(e) => {
            if (e.target.value) setDate(e.target.value);
          }}
          className="w-auto"
        />
        <Button variant="outline" size="icon" aria-label="Next day" onClick={() => shiftDay(1)}>
          <ChevronRight className="size-4" />
        </Button>
        <Button variant="ghost" onClick={() => setDate(todayISO())}>
          Today
        </Button>
      </div>

      {rooms.isPending || bookings.isPending ? (
        <LoadingState variant="cards" count={3} />
      ) : rooms.error || bookings.error ? (
        <ErrorState
          message={(rooms.error ?? bookings.error)?.message}
          onRetry={retry}
        />
      ) : rooms.data.length === 0 ? (
        <EmptyState
          icon={CalendarX}
          title="No meeting rooms yet"
          description={
            user?.role === "admin"
              ? "Add a meeting room to start taking bookings."
              : "Please contact an admin to add meeting rooms."
          }
          action={
            user?.role === "admin" ? (
              <Button asChild>
                <Link to="/rooms">Go to Rooms</Link>
              </Button>
            ) : null
          }
        />
      ) : (
        <DayGrid
          rooms={rooms.data}
          bookings={bookings.data}
          date={date}
          onBook={(roomId, startTime) => setNewBooking({ roomId, startTime })}
        />
      )}

      {newBooking ? (
        <BookingForm
          date={date}
          rooms={activeRooms}
          initialRoomId={newBooking.roomId}
          initialStart={newBooking.startTime ?? "09:00"}
          onClose={() => setNewBooking(null)}
          onBooked={(bookedDate) => {
            setNewBooking(null);
            setDate(bookedDate);
          }}
        />
      ) : null}
    </PageContainer>
  );
}
