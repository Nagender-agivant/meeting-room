"""Sample users, rooms and bookings, written on the first start when the database is empty."""
from datetime import date, datetime, timedelta

from sqlalchemy.orm import Session

from auth import hash_password
from models import Booking, Room, User


def seed_database(db: Session) -> None:
    if db.query(User).first() is not None:
        return

    users = {
        "admin@example.com": User(
            name="Ava Admin", email="admin@example.com",
            password_hash=hash_password("Admin@123"), role="admin",
        ),
        "employee@example.com": User(
            name="Sam Employee", email="employee@example.com",
            password_hash=hash_password("Employee@123"), role="employee",
        ),
        "priya.nair@example.com": User(
            name="Priya Nair", email="priya.nair@example.com",
            password_hash=hash_password("Employee@123"), role="employee",
        ),
        "tom.becker@example.com": User(
            name="Tom Becker", email="tom.becker@example.com",
            password_hash=hash_password("Employee@123"), role="employee",
        ),
        "lina.garcia@example.com": User(
            name="Lina Garcia", email="lina.garcia@example.com",
            password_hash=hash_password("Employee@123"), role="employee",
        ),
    }
    db.add_all(users.values())

    rooms = {
        "Maple": Room(name="Maple", capacity=6, location="Floor 2, East wing",
                      amenities="Projector,Whiteboard,Video call"),
        "Oak": Room(name="Oak", capacity=4, location="Floor 2, West wing",
                    amenities="Whiteboard,Video call"),
        "Cedar": Room(name="Cedar", capacity=12, location="Floor 3",
                      amenities="Projector,Video call,Speakerphone"),
        "Birch": Room(name="Birch", capacity=2, location="Floor 1",
                      amenities="Whiteboard"),
        "Willow": Room(name="Willow", capacity=8, location="Floor 3, Quiet zone",
                       amenities="Projector,Whiteboard"),
        "Pine": Room(name="Pine", capacity=20, location="Ground floor, Town hall",
                     amenities="Projector,Stage microphone,Video call"),
        "Elm": Room(name="Elm", capacity=6, location="Floor 1", amenities="Video call",
                    is_active=False),
    }
    db.add_all(rooms.values())
    db.flush()

    # (room, booker email, days from today, start, end, purpose)
    samples = [
        ("Maple", "employee@example.com", 0, "09:00", "10:00", "Weekly sprint planning"),
        ("Cedar", "priya.nair@example.com", 0, "10:00", "11:30", "Quarterly budget review"),
        ("Oak", "tom.becker@example.com", 0, "13:00", "13:30", "Client onboarding call"),
        ("Willow", "lina.garcia@example.com", 0, "14:00", "15:00", "Design critique"),
        ("Pine", "admin@example.com", 0, "16:00", "17:00", "All-hands preparation"),
        ("Maple", "priya.nair@example.com", 1, "09:30", "10:30", "Product roadmap"),
        ("Birch", "employee@example.com", 1, "11:00", "11:30", "One-to-one"),
        ("Oak", "lina.garcia@example.com", 1, "15:00", "16:00", "Recruitment interview"),
        ("Cedar", "tom.becker@example.com", 2, "09:00", "12:00", "Vendor workshop"),
    ]
    today = date.today()
    for room_name, email, days, start, end, purpose in samples:
        day = today + timedelta(days=days)
        start_at = datetime.combine(day, datetime.strptime(start, "%H:%M").time())
        end_at = datetime.combine(day, datetime.strptime(end, "%H:%M").time())
        db.add(Booking(
            room_id=rooms[room_name].id,
            user_id=users[email].id,
            start_at=start_at,
            end_at=end_at,
            purpose=purpose,
            status="active",
        ))

    db.commit()
