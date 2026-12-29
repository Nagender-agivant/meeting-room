"""RoomBook API: sign-in, rooms, users and bookings.

Run from the backend folder:  uvicorn main:app --reload --port 8000
"""
from contextlib import asynccontextmanager
from datetime import date, datetime, time, timedelta

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from auth import create_token, get_current_user, hash_password, require_admin, verify_password
from database import Base, SessionLocal, engine, get_db
from models import Booking, Room, User
from schemas import (
    BookingIn, BookingOut, LoginIn, RoleIn, RoomIn, RoomOut, StatusIn,
    TokenOut, UserIn, UserOut,
)
from seed import seed_database

OPEN_TIME = time(8, 0)
CLOSE_TIME = time(18, 0)
SLOT_MINUTES = 30
VALID_ROLES = {"admin", "employee"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_database(db)
    yield


app = FastAPI(title="RoomBook API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- helpers ----------

def room_out(room: Room) -> RoomOut:
    amenities = [a.strip() for a in room.amenities.split(",") if a.strip()]
    return RoomOut(
        id=room.id, name=room.name, capacity=room.capacity, location=room.location,
        amenities=amenities, is_active=room.is_active,
    )


def booking_out(booking: Booking, viewer: User) -> BookingOut:
    is_owner = booking.user_id == viewer.id
    can_cancel = (
        booking.status == "active"
        and booking.start_at > datetime.now()
        and (viewer.role == "admin" or is_owner)
    )
    return BookingOut(
        id=booking.id,
        room_id=booking.room_id,
        room_name=booking.room.name,
        user_id=booking.user_id,
        user_name=booking.user.name if booking.user else "Deleted user",
        date=booking.start_at.date().isoformat(),
        start_time=booking.start_at.strftime("%H:%M"),
        end_time=booking.end_at.strftime("%H:%M"),
        start_at=booking.start_at,
        end_at=booking.end_at,
        purpose=booking.purpose,
        status=booking.status,
        can_cancel=can_cancel,
    )


def parse_slot(day_str: str, start_str: str, end_str: str) -> tuple[datetime, datetime]:
    """Turn the form's date and times into datetimes, or refuse an invalid slot."""
    invalid = HTTPException(status_code=400, detail="Invalid time slot")
    try:
        day = date.fromisoformat(day_str)
        start_t = time.fromisoformat(start_str)
        end_t = time.fromisoformat(end_str)
    except ValueError:
        raise invalid

    on_grid = all(t.minute % SLOT_MINUTES == 0 and t.second == 0 and t.microsecond == 0
                  for t in (start_t, end_t))
    if not on_grid or end_t <= start_t or start_t < OPEN_TIME or end_t > CLOSE_TIME:
        raise invalid
    return datetime.combine(day, start_t), datetime.combine(day, end_t)


def clean_room(data: RoomIn) -> tuple[str, str, str]:
    name = data.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Room name is required")
    if data.capacity < 1:
        raise HTTPException(status_code=400, detail="Capacity must be at least 1")
    amenities = ",".join(a.strip() for a in data.amenities if a.strip())
    return name, data.location.strip(), amenities


def get_room_or_404(db: Session, room_id: int) -> Room:
    room = db.get(Room, room_id)
    if room is None:
        raise HTTPException(status_code=404, detail="Room not found")
    return room


def get_user_or_404(db: Session, user_id: int) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return user


# ---------- sign-in ----------

@app.post("/api/auth/login", response_model=TokenOut)
def login(body: LoginIn, db: Session = Depends(get_db)):
    email = body.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="This account is deactivated")
    return {"access_token": create_token(user), "token_type": "bearer",
            "user": UserOut.model_validate(user)}


@app.get("/api/auth/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return UserOut.model_validate(user)


# ---------- rooms ----------

@app.get("/api/rooms", response_model=list[RoomOut])
def list_rooms(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return [room_out(r) for r in db.query(Room).order_by(Room.name).all()]


@app.post("/api/rooms", response_model=RoomOut, status_code=201)
def create_room(body: RoomIn, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    name, location, amenities = clean_room(body)
    room = Room(name=name, capacity=body.capacity, location=location,
                amenities=amenities, is_active=body.is_active)
    db.add(room)
    db.commit()
    db.refresh(room)
    return room_out(room)


@app.put("/api/rooms/{room_id}", response_model=RoomOut)
def update_room(room_id: int, body: RoomIn, db: Session = Depends(get_db),
                _: User = Depends(require_admin)):
    room = get_room_or_404(db, room_id)
    name, location, amenities = clean_room(body)
    room.name = name
    room.capacity = body.capacity
    room.location = location
    room.amenities = amenities
    room.is_active = body.is_active
    db.commit()
    return room_out(room)


# ---------- users (admin only) ----------

@app.get("/api/users", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return [UserOut.model_validate(u) for u in db.query(User).order_by(User.name).all()]


@app.post("/api/users", response_model=UserOut, status_code=201)
def create_user(body: UserIn, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    name = body.name.strip()
    email = body.email.strip().lower()
    if not name:
        raise HTTPException(status_code=400, detail="Name is required")
    if "@" not in email:
        raise HTTPException(status_code=400, detail="Enter a valid email")
    if len(body.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
    if body.role not in VALID_ROLES:
        raise HTTPException(status_code=400, detail="Role must be admin or employee")
    if db.query(User).filter(User.email == email).first() is not None:
        raise HTTPException(status_code=409, detail="Email already exists")
    user = User(name=name, email=email, password_hash=hash_password(body.password),
                role=body.role, is_active=True)
    db.add(user)
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)


@app.put("/api/users/{user_id}/role", response_model=UserOut)
def change_role(user_id: int, body: RoleIn, db: Session = Depends(get_db),
                admin: User = Depends(require_admin)):
    if body.role not in VALID_ROLES:
        raise HTTPException(status_code=400, detail="Role must be admin or employee")
    user = get_user_or_404(db, user_id)
    if user.id == admin.id:
        raise HTTPException(status_code=400, detail="You cannot change your own role")
    user.role = body.role
    db.commit()
    return UserOut.model_validate(user)


@app.put("/api/users/{user_id}/status", response_model=UserOut)
def change_status(user_id: int, body: StatusIn, db: Session = Depends(get_db),
                  admin: User = Depends(require_admin)):
    user = get_user_or_404(db, user_id)
    if user.id == admin.id:
        raise HTTPException(status_code=400, detail="You cannot deactivate your own account")
    user.is_active = body.is_active
    db.commit()
    return UserOut.model_validate(user)


@app.delete("/api/users/{user_id}", status_code=204)
def delete_user(user_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    user = get_user_or_404(db, user_id)
    if user.id == admin.id:
        raise HTTPException(status_code=400, detail="You cannot delete your own account")
    db.query(Booking).filter(Booking.user_id == user.id).update({"user_id": None})
    db.delete(user)
    db.commit()


# ---------- bookings ----------

@app.get("/api/bookings", response_model=list[BookingOut])
def bookings_for_day(
    day: str = Query(..., alias="date"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    try:
        start_of_day = datetime.combine(date.fromisoformat(day), time(0, 0))
    except ValueError:
        raise HTTPException(status_code=400, detail="Date must be YYYY-MM-DD")
    rows = (
        db.query(Booking)
        .filter(Booking.status == "active",
                Booking.start_at >= start_of_day,
                Booking.start_at < start_of_day + timedelta(days=1))
        .order_by(Booking.start_at)
        .all()
    )
    return [booking_out(b, user) for b in rows]


@app.get("/api/bookings/upcoming", response_model=list[BookingOut])
def upcoming_bookings(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    query = db.query(Booking).filter(Booking.status == "active",
                                     Booking.start_at >= datetime.now())
    if user.role != "admin":
        query = query.filter(Booking.user_id == user.id)
    return [booking_out(b, user) for b in query.order_by(Booking.start_at).all()]


@app.post("/api/bookings", response_model=BookingOut, status_code=201)
def create_booking(body: BookingIn, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    purpose = body.purpose.strip()
    if not purpose:
        raise HTTPException(status_code=400, detail="Purpose is required")

    start_at, end_at = parse_slot(body.date, body.start_time, body.end_time)

    if start_at < datetime.now():
        raise HTTPException(status_code=400, detail="Cannot book in the past")

    room = get_room_or_404(db, body.room_id)
    if not room.is_active:
        raise HTTPException(status_code=400, detail="This room is inactive")

    overlap = (
        db.query(Booking)
        .filter(Booking.room_id == room.id,
                Booking.status == "active",
                Booking.start_at < end_at,
                Booking.end_at > start_at)
        .first()
    )
    if overlap is not None:
        raise HTTPException(status_code=409, detail="Room already booked for this time")

    booking = Booking(room_id=room.id, user_id=user.id, start_at=start_at,
                      end_at=end_at, purpose=purpose, status="active")
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return booking_out(booking, user)


@app.post("/api/bookings/{booking_id}/cancel", response_model=BookingOut)
def cancel_booking(booking_id: int, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    booking = db.get(Booking, booking_id)
    if booking is None:
        raise HTTPException(status_code=404, detail="Booking not found")
    if user.role != "admin" and booking.user_id != user.id:
        raise HTTPException(status_code=403, detail="You can only cancel your own bookings")
    if booking.status != "active":
        raise HTTPException(status_code=400, detail="Booking is already cancelled")
    if booking.start_at <= datetime.now():
        raise HTTPException(status_code=400, detail="This booking has already started")
    booking.status = "cancelled"
    db.commit()
    return booking_out(booking, user)
