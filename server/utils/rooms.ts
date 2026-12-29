export interface RoomRow {
  id: number;
  name: string;
  capacity: number;
  location: string;
  amenities: string;
  active: number;
}

export function toRoom(room: RoomRow) {
  return {
    id: room.id,
    name: room.name,
    capacity: room.capacity,
    location: room.location,
    amenities: room.amenities ? room.amenities.split(",") : [],
    active: room.active === 1,
  };
}

export interface RoomInput {
  name?: unknown;
  capacity?: unknown;
  location?: unknown;
  amenities?: unknown;
  active?: unknown;
}

export function validateRoom(input: RoomInput) {
  const name = String(input.name ?? "").trim();
  if (!name) return { field: "name", error: "Room name is required" };
  const capacity = Number(input.capacity);
  if (!Number.isInteger(capacity) || capacity < 1) {
    return { field: "capacity", error: "Capacity must be at least 1" };
  }
  const amenities = Array.isArray(input.amenities)
    ? input.amenities.map((a) => String(a).replace(/,/g, " ").trim()).filter(Boolean)
    : [];
  return {
    value: {
      name,
      capacity,
      location: String(input.location ?? "").trim(),
      amenities: amenities.join(","),
      active: input.active === false ? 0 : 1,
    },
  };
}
