/**
 * The booking dialog. It checks the purpose on screen; the server checks the
 * date, the slot, the past and the overlap, and its message is shown beside the
 * field it is about (or at the top of the form).
 */
import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api, ApiError, type Booking, type Room } from "@/lib/api";
import { addMinutes, END_TIMES, START_TIMES } from "@/lib/time";

interface BookingFormProps {
  date: string;
  rooms: Room[];
  initialRoomId?: number;
  initialStart: string;
  onClose: () => void;
  onBooked: (date: string) => void;
}

type Errors = Partial<Record<"date" | "roomId" | "startTime" | "purpose", string>>;

export function BookingForm({
  date,
  rooms,
  initialRoomId,
  initialStart,
  onClose,
  onBooked,
}: BookingFormProps) {
  const queryClient = useQueryClient();
  const [roomId, setRoomId] = useState(String(initialRoomId ?? rooms[0]?.id ?? ""));
  const [bookingDate, setBookingDate] = useState(date);
  const [startTime, setStartTime] = useState(initialStart);
  const [endTime, setEndTime] = useState(addMinutes(initialStart, 30));
  const [purpose, setPurpose] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () =>
      api<Booking>("/bookings", {
        method: "POST",
        body: {
          roomId: Number(roomId),
          date: bookingDate,
          startTime,
          endTime,
          purpose: purpose.trim(),
        },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["bookings"] });
      toast.success("Booking saved");
      onBooked(bookingDate);
    },
    onError: (err) => {
      const message = err instanceof ApiError ? err.message : "Could not save the booking.";
      const field = err instanceof ApiError ? err.field : undefined;
      if (field === "date" || field === "roomId" || field === "startTime" || field === "purpose") {
        setErrors({ [field]: message });
      } else {
        setFormError(message);
      }
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!purpose.trim()) {
      setErrors({ purpose: "Purpose is required" });
      return;
    }
    setErrors({});
    create.mutate();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New booking</DialogTitle>
          <DialogDescription>Choose a room, a time and the purpose of the meeting.</DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={submit} noValidate>
          {formError ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="booking-room">Room</Label>
            <Select value={roomId} onValueChange={setRoomId}>
              <SelectTrigger id="booking-room" className="w-full">
                <SelectValue placeholder="Choose a room" />
              </SelectTrigger>
              <SelectContent>
                {rooms.map((room) => (
                  <SelectItem key={room.id} value={String(room.id)}>
                    {room.name} · seats {room.capacity}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.roomId ? <p className="text-sm text-destructive">{errors.roomId}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="booking-date">Date</Label>
            <Input
              id="booking-date"
              type="date"
              value={bookingDate}
              onChange={(e) => setBookingDate(e.target.value)}
            />
            {errors.date ? <p className="text-sm text-destructive">{errors.date}</p> : null}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="booking-start">Start time</Label>
              <Select
                value={startTime}
                onValueChange={(value) => {
                  setStartTime(value);
                  setEndTime(addMinutes(value, 30));
                }}
              >
                <SelectTrigger id="booking-start" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {START_TIMES.map((time) => (
                    <SelectItem key={time} value={time}>
                      {time}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="booking-end">End time</Label>
              <Select value={endTime} onValueChange={setEndTime}>
                <SelectTrigger id="booking-end" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {END_TIMES.map((time) => (
                    <SelectItem key={time} value={time}>
                      {time}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {errors.startTime ? <p className="text-sm text-destructive">{errors.startTime}</p> : null}

          <div className="space-y-2">
            <Label htmlFor="booking-purpose">Purpose</Label>
            <Input
              id="booking-purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g. Sprint planning"
            />
            {errors.purpose ? <p className="text-sm text-destructive">{errors.purpose}</p> : null}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={create.isPending || !roomId}>
              {create.isPending ? "Booking…" : "Book room"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
