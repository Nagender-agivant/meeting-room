"""Request and response shapes for the API."""
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class LoginIn(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    role: str
    is_active: bool


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class UserIn(BaseModel):
    name: str
    email: str
    password: str
    role: str = "employee"


class RoleIn(BaseModel):
    role: str


class StatusIn(BaseModel):
    is_active: bool


class RoomIn(BaseModel):
    name: str
    capacity: int
    location: str = ""
    amenities: list[str] = []
    is_active: bool = True


class RoomOut(BaseModel):
    id: int
    name: str
    capacity: int
    location: str
    amenities: list[str]
    is_active: bool


class BookingIn(BaseModel):
    room_id: int
    date: str
    start_time: str
    end_time: str
    purpose: str


class BookingOut(BaseModel):
    id: int
    room_id: int
    room_name: str
    user_id: int | None
    user_name: str
    date: str
    start_time: str
    end_time: str
    start_at: datetime
    end_at: datetime
    purpose: str
    status: str
    can_cancel: bool
