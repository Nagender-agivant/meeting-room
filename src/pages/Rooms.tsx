import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DoorOpen, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";

import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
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
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, ApiError, type Room } from "@/lib/api";

type Errors = Partial<Record<"name" | "capacity", string>>;

export default function Rooms() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Room | "new" | null>(null);

  const rooms = useQuery({
    queryKey: ["rooms"],
    queryFn: () => api<Room[]>("/rooms"),
  });

  const toggle = useMutation({
    mutationFn: (room: Room) =>
      api<Room>(`/rooms/${room.id}`, { method: "PATCH", body: { active: !room.active } }),
    onSuccess: (room) => {
      toast.success(room.active ? "Room activated" : "Room deactivated");
      void queryClient.invalidateQueries({ queryKey: ["rooms"] });
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <PageContainer>
      <PageHeader
        title="Meeting rooms"
        description="Add rooms, change their details, and turn them on or off for booking."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus className="size-4" />
            Add room
          </Button>
        }
      />

      {rooms.isPending ? (
        <LoadingState variant="table" />
      ) : rooms.error ? (
        <ErrorState message={rooms.error.message} onRetry={() => void rooms.refetch()} />
      ) : rooms.data.length === 0 ? (
        <EmptyState
          icon={DoorOpen}
          title="No meeting rooms yet"
          description="Add the first room people can book."
          action={<Button onClick={() => setEditing("new")}>Add room</Button>}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Capacity</TableHead>
                <TableHead>Floor or location</TableHead>
                <TableHead>Amenities</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rooms.data.map((room) => (
                <TableRow key={room.id}>
                  <TableCell className="font-medium">{room.name}</TableCell>
                  <TableCell>{room.capacity}</TableCell>
                  <TableCell>{room.location || "—"}</TableCell>
                  <TableCell>{room.amenities.join(", ") || "—"}</TableCell>
                  <TableCell>
                    <Badge variant={room.active ? "default" : "secondary"}>
                      {room.active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" size="sm" onClick={() => setEditing(room)}>
                        <Pencil className="size-4" />
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={toggle.isPending}
                        onClick={() => toggle.mutate(room)}
                      >
                        {room.active ? "Deactivate" : "Activate"}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {editing ? (
        <RoomDialog
          room={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </PageContainer>
  );
}

function RoomDialog({ room, onClose }: { room?: Room; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(room?.name ?? "");
  const [capacity, setCapacity] = useState(room ? String(room.capacity) : "");
  const [location, setLocation] = useState(room?.location ?? "");
  const [amenities, setAmenities] = useState(room?.amenities.join(", ") ?? "");
  const [active, setActive] = useState(room?.active ?? true);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: (body: object) =>
      room
        ? api<Room>(`/rooms/${room.id}`, { method: "PATCH", body })
        : api<Room>("/rooms", { method: "POST", body }),
    onSuccess: () => {
      toast.success(room ? "Room updated" : "Room added");
      void queryClient.invalidateQueries({ queryKey: ["rooms"] });
      onClose();
    },
    onError: (err) => {
      const message = err instanceof ApiError ? err.message : "Could not save the room.";
      if (err instanceof ApiError && (err.field === "name" || err.field === "capacity")) {
        setErrors({ [err.field]: message });
      } else {
        setFormError(message);
      }
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: Errors = {};
    if (!name.trim()) next.name = "Room name is required";
    const seats = Number(capacity);
    if (!Number.isInteger(seats) || seats < 1) next.capacity = "Capacity must be at least 1";
    setErrors(next);
    setFormError(null);
    if (next.name || next.capacity) return;

    save.mutate({
      name: name.trim(),
      capacity: seats,
      location: location.trim(),
      amenities: amenities.split(",").map((a) => a.trim()).filter(Boolean),
      active,
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{room ? "Edit room" : "Add room"}</DialogTitle>
          <DialogDescription>Rooms that are off cannot be booked.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit} noValidate>
          {formError ? (
            <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {formError}
            </p>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="room-name">Name</Label>
            <Input id="room-name" value={name} onChange={(e) => setName(e.target.value)} />
            {errors.name ? <p className="text-sm text-destructive">{errors.name}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="room-capacity">Capacity</Label>
            <Input
              id="room-capacity"
              type="number"
              min={1}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
            />
            {errors.capacity ? <p className="text-sm text-destructive">{errors.capacity}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="room-location">Floor or location</Label>
            <Input id="room-location" value={location} onChange={(e) => setLocation(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="room-amenities">Amenities</Label>
            <Input
              id="room-amenities"
              value={amenities}
              onChange={(e) => setAmenities(e.target.value)}
              placeholder="Projector, Whiteboard, Video call"
            />
          </div>
          <div className="flex items-center justify-between rounded-md border px-4 py-3">
            <Label htmlFor="room-active">Active (can be booked)</Label>
            <Switch id="room-active" checked={active} onCheckedChange={setActive} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save room"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
