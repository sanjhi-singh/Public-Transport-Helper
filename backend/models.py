from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    preferred_language = Column(String(10), default="en", nullable=False)
    high_contrast_mode = Column(Boolean, default=False, nullable=False)
    phone_number = Column(String(30), nullable=True)
    emergency_contact_name = Column(String(120), nullable=True)
    emergency_contact_phone = Column(String(30), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    favourites = relationship(
        "Favourite", back_populates="user", cascade="all, delete-orphan"
    )
    history_entries = relationship(
        "UserHistory", back_populates="user", cascade="all, delete-orphan"
    )


class Stop(Base):
    __tablename__ = "stops"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), unique=True, index=True, nullable=False)
    landmark = Column(String(255), nullable=False)
    lighting_score = Column(Float, default=4.5, nullable=False)
    cleanliness_score = Column(Float, default=4.2, nullable=False)
    safety_score = Column(Float, default=4.4, nullable=False)
    rating_count = Column(Integer, default=1, nullable=False)
    accessible = Column(Boolean, default=True, nullable=False)

    route_stops = relationship(
        "RouteStop", back_populates="stop", cascade="all, delete-orphan"
    )


class Route(Base):
    __tablename__ = "routes"

    id = Column(Integer, primary_key=True, index=True)
    label = Column(String(160), unique=True, index=True, nullable=False)
    fare_note = Column(String(255), nullable=False)
    base_fare = Column(Float, nullable=False)
    accessible = Column(Boolean, default=True, nullable=False)

    route_stops = relationship(
        "RouteStop",
        back_populates="route",
        order_by="RouteStop.sequence",
        cascade="all, delete-orphan",
    )
    departures = relationship(
        "Departure",
        back_populates="route",
        cascade="all, delete-orphan",
    )
    favourites = relationship(
        "Favourite", back_populates="route", cascade="all, delete-orphan"
    )


class RouteStop(Base):
    __tablename__ = "route_stops"
    __table_args__ = (
        UniqueConstraint("route_id", "stop_id", name="uq_route_stop_pair"),
        UniqueConstraint("route_id", "sequence", name="uq_route_stop_seq"),
    )

    id = Column(Integer, primary_key=True, index=True)
    route_id = Column(
        Integer, ForeignKey("routes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    stop_id = Column(
        Integer, ForeignKey("stops.id", ondelete="CASCADE"), nullable=False, index=True
    )
    sequence = Column(Integer, nullable=False)

    route = relationship("Route", back_populates="route_stops")
    stop = relationship("Stop", back_populates="route_stops")


class Departure(Base):
    __tablename__ = "departures"

    id = Column(Integer, primary_key=True, index=True)
    route_id = Column(
        Integer, ForeignKey("routes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    weekday = Column(String(20), nullable=False)  # "Mon-Fri" or "Sat-Sun"
    time = Column(String(20), nullable=False)  # e.g. "08:30 AM"
    crowd_level = Column(String(30), nullable=False)  # "Less Crowded" | "Moderate" | "Crowded"

    route = relationship("Route", back_populates="departures")


class Favourite(Base):
    __tablename__ = "favourites"
    __table_args__ = (
        UniqueConstraint("user_id", "route_id", name="uq_user_route_favourite"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    route_id = Column(
        Integer, ForeignKey("routes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    saved_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="favourites")
    route = relationship("Route", back_populates="favourites")


class LostAndFound(Base):
    __tablename__ = "lost_and_found"

    id = Column(Integer, primary_key=True, index=True)
    type = Column(String(20), nullable=False, index=True)  # "Lost" or "Found"
    item_name = Column(String(160), nullable=False)
    route_or_stop = Column(String(180), nullable=False)
    date = Column(String(30), nullable=False)
    contact = Column(String(160), nullable=False)
    status = Column(String(30), default="Active", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class Feedback(Base):
    __tablename__ = "feedback"

    id = Column(Integer, primary_key=True, index=True)
    user_name = Column(String(120), nullable=False)
    category = Column(
        String(60), nullable=False, index=True
    )  # "Route Accuracy" | "Schedule Clarity" | "Website Usability"
    rating = Column(Integer, nullable=False)
    message = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class EmergencyContact(Base):
    __tablename__ = "emergency_contacts"

    id = Column(Integer, primary_key=True, index=True)
    service_name = Column(String(150), nullable=False)
    phone_number = Column(String(40), nullable=False)
    category = Column(String(60), nullable=False, index=True)
    verified = Column(Boolean, default=True, nullable=False)


class UserHistory(Base):
    __tablename__ = "user_history"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    route_id = Column(
        Integer, ForeignKey("routes.id", ondelete="SET NULL"), nullable=True, index=True
    )
    origin_stop_id = Column(Integer, nullable=False)
    destination_stop_id = Column(Integer, nullable=False)
    origin_name = Column(String(150), nullable=False)
    destination_name = Column(String(150), nullable=False)
    travel_date = Column(String(20), nullable=False, index=True)
    day_of_week = Column(String(20), nullable=False)
    day_type = Column(String(20), default="weekday", nullable=False, index=True)
    is_weekend = Column(Boolean, default=False, nullable=False, index=True)
    notes = Column(String(255), nullable=True)
    searched_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="history_entries")
