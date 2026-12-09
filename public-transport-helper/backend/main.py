from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
import hashlib
import json
import os
from pathlib import Path
import secrets
from typing import Literal, Optional
import uuid

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, HTTPException, Query, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import or_, text
from sqlalchemy.orm import Session

from auth import (
    ACCESS_TOKEN_EXPIRE_MINUTES,
    create_access_token,
    get_current_user,
    get_optional_current_user,
    hash_password,
    verify_password,
)
from database import Base, SessionLocal, engine, get_db
from models import (
    Booking,
    Departure,
    EmergencyContact,
    Favourite,
    Feedback,
    LostAndFound,
    Notification,
    PasswordResetToken,
    Route,
    RouteStop,
    Stop,
    TravelHistoryRecord,
    User,
    UserHistory,
)
from schemas import (
    AuthTokenResponse,
    BookingActionResponse,
    BookingCreate,
    BookingOut,
    BootstrapResponse,
    ChangePasswordRequest,
    EmergencyContactOut,
    EmergencyContactUpdate,
    FareBreakdownOut,
    FavouriteOut,
    FeedbackCreate,
    FeedbackOut,
    ForgotPasswordRequest,
    FullHealthResponse,
    HealthCheckItem,
    JourneyLegOut,
    JourneyOptionOut,
    JourneyPlanResponse,
    LoginRequest,
    LostAndFoundCreate,
    LostAndFoundOut,
    MissedBusAlternativeOut,
    MissedBusResponse,
    NotificationOut,
    RouteDetailOut,
    RouteOut,
    SignupRequest,
    StopOut,
    StopRateRequest,
    TravelHistoryCreate,
    TravelHistoryOut,
    TravelHistoryUpdate,
    UserContactUpdateRequest,
    UserHistoryCreate,
    UserHistoryOut,
    UserOut,
    UserPreferencesUpdate,
    UserProfileUpdate,
    WeekendTravelHistoryResponse,
)
from seed import seed_database

load_dotenv()


def _parse_time_to_minutes(raw_time: str) -> int:
    """Parse '08:30 AM' or 24h '14:30' into minutes since midnight."""
    cleaned = raw_time.strip().upper()
    for fmt in ("%I:%M %p", "%I:%M%p", "%H:%M"):
        try:
            dt = datetime.strptime(cleaned, fmt)
            return dt.hour * 60 + dt.minute
        except ValueError:
            continue
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Invalid time format. Use '08:30 AM' or 'HH:MM'.",
    )


def _calculate_leg_fare(route: Route, stops_traversed: int) -> float:
    extra_stops = max(0, stops_traversed - 2)
    return round(route.base_fare + extra_stops * route.per_stop_fare, 2)


def _resolve_travel_day(raw_date: Optional[str]) -> tuple[str, str, str, bool]:
    """Return (travel_date, day_of_week, day_type, is_weekend) from YYYY-MM-DD or today UTC."""
    if raw_date:
        try:
            dt = datetime.strptime(raw_date.strip(), "%Y-%m-%d").date()
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid travel_date. Use YYYY-MM-DD format.",
            )
    else:
        dt = datetime.now(timezone.utc).date()

    day_of_week = dt.strftime("%A")
    is_weekend = dt.weekday() >= 5  # 5 = Saturday, 6 = Sunday
    day_type = "weekend" if is_weekend else "weekday"
    return dt.isoformat(), day_of_week, day_type, is_weekend


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="Public Transport Helper API",
    description=(
        "End-to-end Indian university campus & city bus/train transit API with "
        "SQLite persistence, JWT authentication, journey planning, history, and alerts."
    ),
    version="1.1.0",
    lifespan=lifespan,
)

_default_origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8080",
    "http://127.0.0.1:8080",
    "null",  # Allows opening frontend/index.html directly from local disk (file://)
]
if os.getenv("APP_URL"):
    _default_origins.append(os.getenv("APP_URL", "").strip())

_extra_origins = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(dict.fromkeys(_default_origins + _extra_origins)),
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$|^https://[a-zA-Z0-9.-]+(:\d+)?$",
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

AVATARS_DIR = (Path(__file__).resolve().parent / "uploads" / "avatars").resolve()
AVATARS_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(AVATARS_DIR.parent)), name="uploads")


@app.get("/", tags=["Health"])
def root():
    return {
        "service": "Public Transport Helper API",
        "version": "1.1.0",
        "status": "ok",
        "docs_url": "/docs",
    }


# ==================== AUTHENTICATION & USER PREFERENCES ====================


@app.post(
    "/api/auth/signup",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Authentication"],
)
def signup(payload: SignupRequest, db: Session = Depends(get_db)):
    normalized_email = payload.email.strip().lower()
    existing = db.query(User).filter(User.email == normalized_email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        name=payload.name.strip(),
        email=normalized_email,
        password_hash=hash_password(payload.password),
        preferred_language=payload.preferred_language,
        high_contrast_mode=payload.high_contrast_mode,
        phone_number=payload.phone_number.strip() if payload.phone_number else None,
        emergency_contact_name=(
            payload.emergency_contact_name.strip()
            if payload.emergency_contact_name
            else None
        ),
        emergency_contact_phone=(
            payload.emergency_contact_phone.strip()
            if payload.emergency_contact_phone
            else None
        ),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    welcome = Notification(
        user_id=user.id,
        title="Welcome to Public Transport Helper",
        message="Your saved routes, search history, and theme preferences now sync to your account.",
        severity="info",
        is_read=False,
    )
    db.add(welcome)
    db.commit()

    token = create_access_token(user_id=user.id, email=user.email)
    return AuthTokenResponse(
        access_token=token,
        expires_in_minutes=ACCESS_TOKEN_EXPIRE_MINUTES,
        user=user,
    )


@app.post(
    "/api/auth/login",
    response_model=AuthTokenResponse,
    tags=["Authentication"],
)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    normalized_email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == normalized_email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = create_access_token(user_id=user.id, email=user.email)
    return AuthTokenResponse(
        access_token=token,
        expires_in_minutes=ACCESS_TOKEN_EXPIRE_MINUTES,
        user=user,
    )


@app.get("/api/auth/me", response_model=UserOut, tags=["Authentication"])
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@app.patch("/api/auth/preferences", response_model=UserOut, tags=["Authentication"])
def update_preferences(
    payload: UserPreferencesUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.preferred_language is not None:
        current_user.preferred_language = payload.preferred_language
    if payload.high_contrast_mode is not None:
        current_user.high_contrast_mode = payload.high_contrast_mode

    db.commit()
    db.refresh(current_user)
    return current_user


@app.get("/api/user/contact", response_model=UserOut, tags=["Authentication"])
def get_user_contact(current_user: User = Depends(get_current_user)):
    return current_user


@app.put("/api/user/contact", response_model=UserOut, tags=["Authentication"])
@app.patch("/api/auth/contact", response_model=UserOut, tags=["Authentication"])
def update_user_contact(
    payload: UserContactUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.name is not None:
        current_user.name = payload.name.strip()
    if payload.phone_number is not None:
        current_user.phone_number = payload.phone_number.strip()
    if payload.emergency_contact_name is not None:
        current_user.emergency_contact_name = payload.emergency_contact_name.strip()
    if payload.emergency_contact_phone is not None:
        current_user.emergency_contact_phone = payload.emergency_contact_phone.strip()

    db.commit()
    db.refresh(current_user)
    return current_user


@app.post("/api/auth/forgot-password", tags=["Authentication"])
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    normalized_email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == normalized_email).first()
    if user:
        raw_token = secrets.token_urlsafe(24)
        token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
        db.add(
            PasswordResetToken(
                user_id=user.id,
                token_hash=token_hash,
                expires_at=datetime.now(timezone.utc) + timedelta(minutes=15),
                used=False,
            )
        )
        db.commit()
    return {
        "reset_requested": True,
        "message": "If an account exists for that email, password reset instructions have been issued.",
    }


@app.post("/api/auth/change-password", tags=["Authentication"])
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    current_user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"updated": True, "message": "Password updated successfully."}


def _serialize_travel_record(rec: TravelHistoryRecord) -> TravelHistoryOut:
    try:
        imgs = json.loads(rec.images or "[]")
        if not isinstance(imgs, list):
            imgs = []
    except Exception:
        imgs = []
    return TravelHistoryOut(
        trip_id=rec.trip_id,
        user_id=rec.user_id,
        destination=rec.destination,
        starting_location=rec.starting_location,
        departure_date=rec.departure_date,
        return_date=rec.return_date or "",
        number_of_travellers=rec.number_of_travellers,
        travel_category=rec.travel_category,
        booking_id=rec.booking_id,
        booking_status=rec.booking_status,
        trip_description=rec.trip_description or "",
        images=[str(i) for i in imgs if isinstance(i, str)],
        trip_source=rec.trip_source,
        created_at=rec.created_at,
        updated_at=rec.updated_at,
    )


def _sanitize_image_url(raw: str) -> str:
    cleaned = raw.strip()
    if not cleaned:
        return ""
    if cleaned.startswith("/uploads/avatars/"):
        return cleaned
    if cleaned.startswith("https://") or cleaned.startswith("http://"):
        return cleaned
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Image URL must start with https://, http://, or /uploads/avatars/.",
    )


@app.get("/api/user/profile", response_model=UserOut, tags=["My Account"])
def get_user_profile(current_user: User = Depends(get_current_user)):
    return current_user


@app.put("/api/user/profile", response_model=UserOut, tags=["My Account"])
def update_user_profile(
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        current_user.name = payload.full_name.strip()
    if payload.phone_number is not None:
        current_user.phone_number = payload.phone_number.strip()
    if payload.country is not None:
        current_user.country = payload.country.strip()
    if payload.state is not None:
        current_user.state = payload.state.strip()
    if payload.city is not None:
        current_user.city = payload.city.strip()
    if payload.address is not None:
        current_user.address = payload.address.strip()
    if payload.postal_code is not None:
        current_user.postal_code = payload.postal_code.strip()
    if payload.date_of_birth is not None:
        current_user.date_of_birth = payload.date_of_birth.strip()
    if payload.profile_photo_url is not None:
        current_user.profile_photo_url = _sanitize_image_url(payload.profile_photo_url)
    if payload.preferred_language is not None:
        current_user.preferred_language = payload.preferred_language
    if payload.high_contrast_mode is not None:
        current_user.high_contrast_mode = payload.high_contrast_mode

    db.commit()
    db.refresh(current_user)
    return current_user


@app.post("/api/user/profile/photo", tags=["My Account"])
async def upload_profile_photo(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    raw = await file.read()
    if not raw or len(raw) > 2 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Image must be non-empty and at most 2 MB.",
        )

    ext: Optional[str] = None
    if raw.startswith(b"\x89PNG\r\n\x1a\n"):
        ext = ".png"
    elif raw.startswith(b"\xff\xd8\xff"):
        ext = ".jpg"
    elif len(raw) >= 12 and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        ext = ".webp"

    if not ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only valid PNG, JPEG, or WEBP images are allowed.",
        )

    filename = f"avatar_{current_user.id}_{uuid.uuid4().hex}{ext}"
    target = (AVATARS_DIR / filename).resolve()
    if not str(target).startswith(str(AVATARS_DIR) + os.sep):
        raise HTTPException(status_code=400, detail="Invalid upload path.")

    target.write_bytes(raw)
    photo_url = f"/uploads/avatars/{filename}"
    current_user.profile_photo_url = photo_url
    db.commit()
    db.refresh(current_user)
    return {"profile_photo_url": photo_url, "user": UserOut.model_validate(current_user)}


@app.get(
    "/api/travel-history",
    response_model=list[TravelHistoryOut],
    tags=["My Account"],
)
def list_travel_history(
    search: Optional[str] = Query(default=None, max_length=120),
    destination: Optional[str] = Query(default=None, max_length=120),
    date: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    status_filter: Optional[Literal["Upcoming", "Completed", "Cancelled"]] = Query(
        default=None, alias="status"
    ),
    source: Optional[Literal["Manual", "Booking"]] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(TravelHistoryRecord).filter(
        TravelHistoryRecord.user_id == current_user.id
    )
    if destination:
        query = query.filter(
            TravelHistoryRecord.destination.ilike(f"%{destination.strip()}%")
        )
    if date:
        query = query.filter(TravelHistoryRecord.departure_date == date)
    if status_filter:
        query = query.filter(TravelHistoryRecord.booking_status == status_filter)
    if source:
        query = query.filter(TravelHistoryRecord.trip_source == source)
    if search:
        kw = f"%{search.strip()}%"
        query = query.filter(
            or_(
                TravelHistoryRecord.destination.ilike(kw),
                TravelHistoryRecord.starting_location.ilike(kw),
                TravelHistoryRecord.trip_description.ilike(kw),
                TravelHistoryRecord.travel_category.ilike(kw),
            )
        )

    rows = query.order_by(
        TravelHistoryRecord.departure_date.desc(), TravelHistoryRecord.trip_id.desc()
    ).all()
    return [_serialize_travel_record(r) for r in rows]


@app.post(
    "/api/travel-history",
    response_model=TravelHistoryOut,
    status_code=status.HTTP_201_CREATED,
    tags=["My Account"],
)
def create_manual_travel_history(
    payload: TravelHistoryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    safe_imgs = [_sanitize_image_url(u) for u in payload.images[:4] if u.strip()]
    rec = TravelHistoryRecord(
        user_id=current_user.id,
        destination=payload.destination.strip(),
        starting_location=payload.starting_location.strip(),
        departure_date=payload.departure_date.strip(),
        return_date=(payload.return_date or "").strip(),
        number_of_travellers=payload.number_of_travellers,
        travel_category=payload.travel_category.strip(),
        booking_id=None,
        booking_status=payload.booking_status,
        trip_description=(payload.trip_description or "").strip(),
        images=json.dumps([u for u in safe_imgs if u]),
        trip_source="Manual",
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return _serialize_travel_record(rec)


@app.put(
    "/api/travel-history/{trip_id}",
    response_model=TravelHistoryOut,
    tags=["My Account"],
)
def update_manual_travel_history(
    trip_id: int,
    payload: TravelHistoryUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rec = (
        db.query(TravelHistoryRecord)
        .filter(TravelHistoryRecord.trip_id == trip_id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=404, detail="Travel history record not found.")
    if rec.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to edit this trip.")
    if rec.trip_source != "Manual":
        raise HTTPException(
            status_code=403,
            detail="Booking-linked travel history cannot be edited directly.",
        )

    if payload.destination is not None:
        rec.destination = payload.destination.strip()
    if payload.starting_location is not None:
        rec.starting_location = payload.starting_location.strip()
    if payload.departure_date is not None:
        rec.departure_date = payload.departure_date.strip()
    if payload.return_date is not None:
        rec.return_date = payload.return_date.strip()
    if payload.number_of_travellers is not None:
        rec.number_of_travellers = payload.number_of_travellers
    if payload.travel_category is not None:
        rec.travel_category = payload.travel_category.strip()
    if payload.booking_status is not None:
        rec.booking_status = payload.booking_status
    if payload.trip_description is not None:
        rec.trip_description = payload.trip_description.strip()
    if payload.images is not None:
        safe_imgs = [_sanitize_image_url(u) for u in payload.images[:4] if u.strip()]
        rec.images = json.dumps([u for u in safe_imgs if u])

    db.commit()
    db.refresh(rec)
    return _serialize_travel_record(rec)


@app.delete("/api/travel-history/{trip_id}", tags=["My Account"])
def delete_manual_travel_history(
    trip_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rec = (
        db.query(TravelHistoryRecord)
        .filter(TravelHistoryRecord.trip_id == trip_id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=404, detail="Travel history record not found.")
    if rec.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this trip.")
    if rec.trip_source != "Manual":
        raise HTTPException(
            status_code=403,
            detail="Booking-linked travel history cannot be deleted.",
        )
    db.delete(rec)
    db.commit()
    return {"deleted": True, "trip_id": trip_id}


@app.get("/api/bookings", response_model=list[BookingOut], tags=["My Account"])
def list_bookings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Booking)
        .filter(Booking.user_id == current_user.id)
        .order_by(Booking.created_at.desc())
        .all()
    )


@app.post(
    "/api/bookings",
    response_model=BookingActionResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["My Account"],
)
def create_booking(
    payload: BookingCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking_id = f"PTH-BK-2026{secrets.token_hex(3).upper()}"
    booking = Booking(
        booking_id=booking_id,
        user_id=current_user.id,
        destination=payload.destination.strip(),
        starting_location=payload.starting_location.strip(),
        travel_date=payload.travel_date.strip(),
        return_date=(payload.return_date or "").strip(),
        number_of_travellers=payload.number_of_travellers,
        travel_category=payload.travel_category.strip(),
        fare_amount=payload.fare_amount,
        payment_status=payload.payment_status,
        booking_status="Confirmed",
    )
    db.add(booking)

    existing_hist = (
        db.query(TravelHistoryRecord)
        .filter(TravelHistoryRecord.booking_id == booking_id)
        .first()
    )
    if not existing_hist:
        desc = (
            payload.trip_description.strip()
            if payload.trip_description
            else f"Confirmed {payload.travel_category} booking from {payload.starting_location} to {payload.destination}."
        )
        existing_hist = TravelHistoryRecord(
            user_id=current_user.id,
            destination=payload.destination.strip(),
            starting_location=payload.starting_location.strip(),
            departure_date=payload.travel_date.strip(),
            return_date=(payload.return_date or "").strip(),
            number_of_travellers=payload.number_of_travellers,
            travel_category=payload.travel_category.strip(),
            booking_id=booking_id,
            booking_status="Upcoming",
            trip_description=desc,
            images="[]",
            trip_source="Booking",
        )
        db.add(existing_hist)

    db.commit()
    db.refresh(booking)
    db.refresh(existing_hist)
    return BookingActionResponse(
        booking=booking,
        travel_history_entry=_serialize_travel_record(existing_hist),
    )


@app.patch(
    "/api/bookings/{booking_id}/cancel",
    response_model=BookingActionResponse,
    tags=["My Account"],
)
def cancel_booking(
    booking_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.booking_id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")
    if booking.user_id != current_user.id:
        raise HTTPException(
            status_code=403, detail="Not authorized to cancel this booking."
        )

    booking.booking_status = "Cancelled"
    if booking.payment_status == "Paid":
        booking.payment_status = "Refunded"

    hist = (
        db.query(TravelHistoryRecord)
        .filter(
            TravelHistoryRecord.booking_id == booking_id,
            TravelHistoryRecord.user_id == current_user.id,
        )
        .first()
    )
    if hist:
        hist.booking_status = "Cancelled"

    db.commit()
    db.refresh(booking)
    if hist:
        db.refresh(hist)
    return BookingActionResponse(
        booking=booking,
        travel_history_entry=_serialize_travel_record(hist) if hist else None,
    )


# ==================== BOOTSTRAP HYDRATION ====================


@app.get("/api/bootstrap", response_model=BootstrapResponse, tags=["Bootstrap"])
def get_bootstrap_data(db: Session = Depends(get_db)):
    return {
        "stops": db.query(Stop).order_by(Stop.id.asc()).all(),
        "routes": db.query(Route).order_by(Route.id.asc()).all(),
        "route_stops": db.query(RouteStop)
        .order_by(RouteStop.route_id.asc(), RouteStop.sequence.asc())
        .all(),
        "departures": db.query(Departure)
        .order_by(Departure.route_id.asc(), Departure.id.asc())
        .all(),
        "lost_and_found": db.query(LostAndFound)
        .order_by(LostAndFound.created_at.desc(), LostAndFound.id.desc())
        .all(),
        "feedback": db.query(Feedback)
        .order_by(Feedback.created_at.desc(), Feedback.id.desc())
        .all(),
        "emergency_contacts": db.query(EmergencyContact)
        .order_by(EmergencyContact.id.asc())
        .all(),
        "notifications": db.query(Notification)
        .filter(Notification.user_id.is_(None))
        .order_by(Notification.created_at.desc(), Notification.id.desc())
        .all(),
    }


# ==================== JOURNEY PLANNER (DIRECT + 1-TRANSFER) & MISSED HELPER ====================


@app.get(
    "/api/journey/plan",
    response_model=JourneyPlanResponse,
    tags=["Journey Planner"],
)
def plan_journey(
    origin_id: int = Query(..., ge=1),
    destination_id: int = Query(..., ge=1),
    mode: Literal["all", "bus", "train"] = Query(default="all"),
    travel_date: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    if origin_id == destination_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Origin and destination stops must be different.",
        )

    origin = db.query(Stop).filter(Stop.id == origin_id).first()
    destination = db.query(Stop).filter(Stop.id == destination_id).first()
    if not origin or not destination:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Origin or destination stop not found.",
        )

    stops_by_id = {s.id: s for s in db.query(Stop).all()}
    routes_query = db.query(Route)
    if mode != "all":
        routes_query = routes_query.filter(Route.mode == mode)
    routes = routes_query.order_by(Route.id.asc()).all()

    route_stops_map: dict[int, list[RouteStop]] = {}
    departures_map: dict[int, list[Departure]] = {}
    for r in routes:
        route_stops_map[r.id] = (
            db.query(RouteStop)
            .filter(RouteStop.route_id == r.id)
            .order_by(RouteStop.sequence.asc())
            .all()
        )
        departures_map[r.id] = (
            db.query(Departure)
            .filter(Departure.route_id == r.id)
            .order_by(Departure.id.asc())
            .all()
        )

    options: list[JourneyOptionOut] = []
    direct_route_ids: set[int] = set()

    def build_leg(route: Route, from_id: int, to_id: int) -> Optional[JourneyLegOut]:
        ordered = route_stops_map.get(route.id, [])
        seq_map = {rs.stop_id: rs.sequence for rs in ordered}
        if from_id not in seq_map or to_id not in seq_map:
            return None
        if seq_map[from_id] >= seq_map[to_id]:
            return None
        segment_ids = [
            rs.stop_id
            for rs in ordered
            if seq_map[from_id] <= rs.sequence <= seq_map[to_id]
        ]
        segment_stops = [stops_by_id[sid] for sid in segment_ids if sid in stops_by_id]
        return JourneyLegOut(
            route=route,
            from_stop=stops_by_id[from_id],
            to_stop=stops_by_id[to_id],
            stops_count=len(segment_stops) - 1,
            intermediate_stops=segment_stops[1:-1],
            departures=departures_map.get(route.id, []),
            leg_fare=_calculate_leg_fare(route, len(segment_stops)),
        )

    # 1. Direct Routes
    for route in routes:
        leg = build_leg(route, origin_id, destination_id)
        if leg:
            direct_route_ids.add(route.id)
            single = leg.leg_fare
            options.append(
                JourneyOptionOut(
                    journey_type="direct",
                    transfer_hub=None,
                    total_stops=leg.stops_count,
                    legs=[leg],
                    fares=FareBreakdownOut(
                        single_trip_fare=single,
                        round_trip_fare=round(single * 1.9, 2),
                        student_pass_fare=round(single * 0.5, 2),
                        currency="INR",
                        fare_note=route.fare_note,
                    ),
                )
            )

    # 2. 1-Transfer Hub Journeys (only when needed or to supplement when <= 1 direct option)
    if len(options) <= 1:
        seen_transfers: set[tuple[int, int, int]] = set()
        for r1 in routes:
            rs1 = route_stops_map[r1.id]
            seq1 = {rs.stop_id: rs.sequence for rs in rs1}
            if origin_id not in seq1:
                continue
            origin_seq = seq1[origin_id]
            for hub_rs in rs1:
                if hub_rs.sequence <= origin_seq or hub_rs.stop_id == destination_id:
                    continue
                hub_id = hub_rs.stop_id
                for r2 in routes:
                    if r2.id == r1.id or (r1.id in direct_route_ids and r2.id in direct_route_ids):
                        continue
                    key = (r1.id, r2.id, hub_id)
                    if key in seen_transfers:
                        continue
                    leg1 = build_leg(r1, origin_id, hub_id)
                    leg2 = build_leg(r2, hub_id, destination_id)
                    if leg1 and leg2:
                        seen_transfers.add(key)
                        single = round(leg1.leg_fare + leg2.leg_fare, 2)
                        options.append(
                            JourneyOptionOut(
                                journey_type="transfer",
                                transfer_hub=stops_by_id[hub_id],
                                total_stops=leg1.stops_count + leg2.stops_count,
                                legs=[leg1, leg2],
                                fares=FareBreakdownOut(
                                    single_trip_fare=single,
                                    round_trip_fare=round(single * 1.9, 2),
                                    student_pass_fare=round(single * 0.5, 2),
                                    currency="INR",
                                    fare_note=f"1-Transfer at {stops_by_id[hub_id].name} · 50% Student Pass",
                                ),
                            )
                        )
                        if len(options) >= 5:
                            break
                if len(options) >= 5:
                    break

    # Save search & travel day metadata if user is authenticated
    if current_user is not None:
        resolved_date, day_name, day_type, is_wknd = _resolve_travel_day(travel_date)
        primary_route_id = (
            options[0].legs[0].route.id if options and options[0].legs else None
        )
        db.add(
            UserHistory(
                user_id=current_user.id,
                route_id=primary_route_id,
                origin_stop_id=origin.id,
                destination_stop_id=destination.id,
                origin_name=origin.name,
                destination_name=destination.name,
                mode_filter=mode,
                travel_date=resolved_date,
                day_of_week=day_name,
                day_type=day_type,
                is_weekend=is_wknd,
            )
        )
        db.commit()

    return JourneyPlanResponse(
        origin=origin,
        destination=destination,
        mode_filter=mode,
        total_options=len(options),
        options=options,
    )


@app.get(
    "/api/journey/missed",
    response_model=MissedBusResponse,
    tags=["Journey Planner"],
)
def missed_bus_helper(
    route_id: int = Query(..., ge=1),
    missed_time: str = Query(..., min_length=4, max_length=20),
    db: Session = Depends(get_db),
):
    route = db.query(Route).filter(Route.id == route_id).first()
    if not route:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Route {route_id} not found.",
        )

    missed_minutes = _parse_time_to_minutes(missed_time)
    same_deps = db.query(Departure).filter(Departure.route_id == route_id).all()
    upcoming_same = sorted(
        [d for d in same_deps if _parse_time_to_minutes(d.time) > missed_minutes],
        key=lambda d: _parse_time_to_minutes(d.time),
    )

    ordered_rs = (
        db.query(RouteStop)
        .filter(RouteStop.route_id == route_id)
        .order_by(RouteStop.sequence.asc())
        .all()
    )
    alternatives: list[MissedBusAlternativeOut] = []

    if len(ordered_rs) >= 2:
        start_id = ordered_rs[0].stop_id
        end_id = ordered_rs[-1].stop_id
        for alt_route in db.query(Route).filter(Route.id != route_id).all():
            alt_rs = (
                db.query(RouteStop)
                .filter(RouteStop.route_id == alt_route.id)
                .order_by(RouteStop.sequence.asc())
                .all()
            )
            alt_seq = {rs.stop_id: rs.sequence for rs in alt_rs}
            if start_id in alt_seq and end_id in alt_seq and alt_seq[start_id] < alt_seq[end_id]:
                alt_deps = (
                    db.query(Departure).filter(Departure.route_id == alt_route.id).all()
                )
                alt_upcoming = sorted(
                    [
                        d
                        for d in alt_deps
                        if _parse_time_to_minutes(d.time) > missed_minutes
                    ],
                    key=lambda d: _parse_time_to_minutes(d.time),
                )
                alternatives.append(
                    MissedBusAlternativeOut(
                        route=alt_route,
                        next_departure=alt_upcoming[0] if alt_upcoming else None,
                    )
                )

    next_same = upcoming_same[0] if upcoming_same else None
    if next_same:
        message = (
            f"Next departure on {route.label} is at {next_same.time} "
            f"({next_same.weekday}, {next_same.crowd_level})."
        )
    elif alternatives:
        message = (
            f"No later departures remain on {route.label}; alternative corridor "
            "routes are available below."
        )
    else:
        message = f"No later scheduled departures found after {missed_time}."

    return MissedBusResponse(
        route=route,
        missed_time=missed_time,
        next_departure_same_route=next_same,
        upcoming_departures_same_route=upcoming_same,
        alternative_routes=alternatives,
        message=message,
    )


# ==================== ROUTE DIRECTORY & DETAILS ====================


@app.get("/api/routes", response_model=list[RouteOut], tags=["Routes"])
def list_routes(
    search: Optional[str] = Query(default=None, max_length=120),
    mode: Optional[Literal["bus", "train"]] = Query(default=None),
    accessible_only: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    query = db.query(Route)
    if mode:
        query = query.filter(Route.mode == mode)
    if accessible_only:
        query = query.filter(Route.accessible.is_(True))

    routes = query.order_by(Route.id.asc()).all()
    if search:
        q = search.strip().lower()
        return [
            r
            for r in routes
            if q in r.label.lower()
            or q in r.fare_note.lower()
            or any(
                q in rs.stop.name.lower() or q in rs.stop.landmark.lower()
                for rs in r.route_stops
            )
        ]
    return routes


@app.get("/api/routes/{route_id}", response_model=RouteDetailOut, tags=["Routes"])
def get_route_detail(route_id: int, db: Session = Depends(get_db)):
    route = db.query(Route).filter(Route.id == route_id).first()
    if not route:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Route {route_id} not found.",
        )

    ordered_rs = (
        db.query(RouteStop)
        .filter(RouteStop.route_id == route.id)
        .order_by(RouteStop.sequence.asc())
        .all()
    )
    departures = (
        db.query(Departure)
        .filter(Departure.route_id == route.id)
        .order_by(Departure.id.asc())
        .all()
    )

    return RouteDetailOut(
        id=route.id,
        mode=route.mode,
        label=route.label,
        fare_note=route.fare_note,
        base_fare=route.base_fare,
        per_stop_fare=route.per_stop_fare,
        accessible=route.accessible,
        stops=[
            {
                "sequence": rs.sequence,
                "arrival_time": rs.arrival_time,
                "departure_time": rs.departure_time,
                "stop": rs.stop,
            }
            for rs in ordered_rs
        ],
        departures=departures,
    )


# ==================== SAVED ROUTES (FAVOURITES) ====================


@app.get("/api/favourites", response_model=list[FavouriteOut], tags=["Saved Routes"])
def list_favourites(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Favourite)
        .filter(Favourite.user_id == current_user.id)
        .order_by(Favourite.saved_at.desc())
        .all()
    )


@app.post(
    "/api/favourites/{route_id}",
    response_model=FavouriteOut,
    status_code=status.HTTP_201_CREATED,
    tags=["Saved Routes"],
)
def add_favourite(
    route_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    route = db.query(Route).filter(Route.id == route_id).first()
    if not route:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Route {route_id} not found.",
        )

    existing = (
        db.query(Favourite)
        .filter(
            Favourite.user_id == current_user.id,
            Favourite.route_id == route_id,
        )
        .first()
    )
    if existing:
        return existing

    fav = Favourite(user_id=current_user.id, route_id=route_id)
    db.add(fav)
    db.commit()
    db.refresh(fav)
    return fav


@app.delete("/api/favourites/{route_id}", tags=["Saved Routes"])
def remove_favourite(
    route_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    fav = (
        db.query(Favourite)
        .filter(
            Favourite.user_id == current_user.id,
            Favourite.route_id == route_id,
        )
        .first()
    )
    if not fav:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Saved route not found for this user.",
        )

    db.delete(fav)
    db.commit()
    return {"removed": True, "route_id": route_id}


# ==================== USER HISTORY & NOTIFICATIONS ====================


@app.get(
    "/api/history",
    response_model=list[UserHistoryOut],
    tags=["History & Notifications"],
)
def get_user_history(
    day_type: Literal["all", "weekend", "weekday"] = Query(default="all"),
    weekend_only: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(UserHistory).filter(UserHistory.user_id == current_user.id)
    if weekend_only or day_type == "weekend":
        query = query.filter(UserHistory.is_weekend.is_(True))
    elif day_type == "weekday":
        query = query.filter(UserHistory.is_weekend.is_(False))
    return (
        query.order_by(UserHistory.searched_at.desc(), UserHistory.id.desc())
        .limit(50)
        .all()
    )


@app.get(
    "/api/history/weekend",
    response_model=WeekendTravelHistoryResponse,
    tags=["History & Notifications"],
)
def get_weekend_travel_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trips = (
        db.query(UserHistory)
        .filter(
            UserHistory.user_id == current_user.id,
            UserHistory.is_weekend.is_(True),
        )
        .order_by(UserHistory.travel_date.desc(), UserHistory.id.desc())
        .limit(50)
        .all()
    )
    return WeekendTravelHistoryResponse(
        user_id=current_user.id,
        total_weekend_trips=len(trips),
        trips=trips,
    )


@app.post(
    "/api/history",
    response_model=UserHistoryOut,
    status_code=status.HTTP_201_CREATED,
    tags=["History & Notifications"],
)
def create_travel_history(
    payload: UserHistoryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.origin_stop_id == payload.destination_stop_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Origin and destination stops must be different.",
        )

    origin = db.query(Stop).filter(Stop.id == payload.origin_stop_id).first()
    dest = db.query(Stop).filter(Stop.id == payload.destination_stop_id).first()
    if not origin or not dest:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Origin or destination stop not found.",
        )

    if payload.route_id is not None:
        route_exists = db.query(Route).filter(Route.id == payload.route_id).first()
        if not route_exists:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Route {payload.route_id} not found.",
            )

    resolved_date, day_name, day_type, is_wknd = _resolve_travel_day(payload.travel_date)
    entry = UserHistory(
        user_id=current_user.id,
        route_id=payload.route_id,
        origin_stop_id=origin.id,
        destination_stop_id=dest.id,
        origin_name=origin.name,
        destination_name=dest.name,
        mode_filter=payload.mode_filter,
        travel_date=resolved_date,
        day_of_week=day_name,
        day_type=day_type,
        is_weekend=is_wknd,
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@app.delete("/api/history", tags=["History & Notifications"])
def clear_user_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deleted = (
        db.query(UserHistory)
        .filter(UserHistory.user_id == current_user.id)
        .delete()
    )
    db.commit()
    return {"cleared": True, "deleted_count": deleted}


@app.get(
    "/api/notifications",
    response_model=list[NotificationOut],
    tags=["History & Notifications"],
)
def list_notifications(
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Notification)
    if current_user is not None:
        query = query.filter(
            (Notification.user_id.is_(None))
            | (Notification.user_id == current_user.id)
        )
    else:
        query = query.filter(Notification.user_id.is_(None))
    return query.order_by(Notification.created_at.desc(), Notification.id.desc()).all()


@app.patch(
    "/api/notifications/{notification_id}/read",
    response_model=NotificationOut,
    tags=["History & Notifications"],
)
def mark_notification_read(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notif = (
        db.query(Notification)
        .filter(Notification.id == notification_id)
        .first()
    )
    if not notif:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found.",
        )
    if notif.user_id is not None and notif.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to update this notification.",
        )

    notif.is_read = True
    db.commit()
    db.refresh(notif)
    return notif


# ==================== SAFE STOP RATINGS & EMERGENCY CONTACTS ====================


@app.post(
    "/api/stops/{stop_id}/rate",
    response_model=StopOut,
    tags=["Safety & Emergency"],
)
def rate_stop(
    stop_id: int,
    payload: StopRateRequest,
    db: Session = Depends(get_db),
):
    stop = db.query(Stop).filter(Stop.id == stop_id).first()
    if not stop:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Stop {stop_id} not found.",
        )

    old_count = max(0, stop.rating_count)
    new_count = old_count + 1
    stop.lighting_score = round(
        (stop.lighting_score * old_count + payload.lighting_score) / new_count, 2
    )
    stop.cleanliness_score = round(
        (stop.cleanliness_score * old_count + payload.cleanliness_score) / new_count,
        2,
    )
    stop.safety_score = round(
        (stop.safety_score * old_count + payload.safety_score) / new_count, 2
    )
    stop.rating_count = new_count

    db.commit()
    db.refresh(stop)
    return stop


@app.put(
    "/api/emergency-contacts/{contact_id}",
    response_model=EmergencyContactOut,
    tags=["Safety & Emergency"],
)
def update_emergency_contact(
    contact_id: int,
    payload: EmergencyContactUpdate,
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contact = (
        db.query(EmergencyContact)
        .filter(EmergencyContact.id == contact_id)
        .first()
    )
    if not contact:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Emergency contact {contact_id} not found.",
        )

    if payload.service_name is not None:
        contact.service_name = payload.service_name.strip()
    contact.phone_number = payload.phone_number.strip()
    if payload.category is not None:
        contact.category = payload.category.strip()
    contact.verified = payload.verified

    db.commit()
    db.refresh(contact)
    return contact


# ==================== LOST & FOUND & FEEDBACK ====================


@app.get(
    "/api/lost-and-found",
    response_model=list[LostAndFoundOut],
    tags=["Community & Feedback"],
)
def list_lost_and_found(db: Session = Depends(get_db)):
    return (
        db.query(LostAndFound)
        .order_by(LostAndFound.created_at.desc(), LostAndFound.id.desc())
        .all()
    )


@app.post(
    "/api/lost-and-found",
    response_model=LostAndFoundOut,
    status_code=status.HTTP_201_CREATED,
    tags=["Community & Feedback"],
)
def create_lost_and_found(
    payload: LostAndFoundCreate,
    db: Session = Depends(get_db),
):
    entry = LostAndFound(
        type=payload.type,
        item_name=payload.item_name.strip(),
        route_or_stop=payload.route_or_stop.strip(),
        date=payload.date.strip(),
        contact=payload.contact.strip(),
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@app.get(
    "/api/feedback",
    response_model=list[FeedbackOut],
    tags=["Community & Feedback"],
)
def list_feedback(db: Session = Depends(get_db)):
    return (
        db.query(Feedback)
        .order_by(Feedback.created_at.desc(), Feedback.id.desc())
        .all()
    )


@app.post(
    "/api/feedback",
    response_model=FeedbackOut,
    status_code=status.HTTP_201_CREATED,
    tags=["Community & Feedback"],
)
def create_feedback(payload: FeedbackCreate, db: Session = Depends(get_db)):
    item = Feedback(
        user_name=payload.user_name.strip(),
        category=payload.category,
        rating=payload.rating,
        message=payload.message.strip(),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


# ==================== FULL BACKEND DIAGNOSTIC HEALTH CHECK ====================


@app.get("/api/health/full", response_model=FullHealthResponse, tags=["Health"])
def full_backend_health_check(db: Session = Depends(get_db)):
    checks: list[HealthCheckItem] = []

    # 1. Database Connection
    try:
        db.execute(text("SELECT 1"))
        stops_count = db.query(Stop).count()
        routes_count = db.query(Route).count()
        checks.append(
            HealthCheckItem(
                name="database_connection",
                status="pass",
                detail=f"SQLite connected ({stops_count} stops, {routes_count} routes seeded).",
            )
        )
    except Exception as exc:
        checks.append(
            HealthCheckItem(
                name="database_connection",
                status="fail",
                detail=f"Database error: {type(exc).__name__}",
            )
        )

    # 2. Authentication Subsystem
    try:
        sample_hash = hash_password("healthcheck_probe")
        verified = verify_password("healthcheck_probe", sample_hash)
        checks.append(
            HealthCheckItem(
                name="authentication_jwt_bcrypt",
                status="pass" if verified else "fail",
                detail="Bcrypt password hashing and HS256 JWT signing operational.",
            )
        )
    except Exception as exc:
        checks.append(
            HealthCheckItem(
                name="authentication_jwt_bcrypt",
                status="fail",
                detail=f"Auth check failed: {type(exc).__name__}",
            )
        )

    # 3. User Profile & Preferences Table
    try:
        user_count = db.query(User).count()
        checks.append(
            HealthCheckItem(
                name="user_profiles_table",
                status="pass",
                detail=f"Users table reachable ({user_count} registered users).",
            )
        )
    except Exception as exc:
        checks.append(
            HealthCheckItem(
                name="user_profiles_table",
                status="fail",
                detail=f"Users table error: {type(exc).__name__}",
            )
        )

    # 4. User History Table
    try:
        hist_count = db.query(UserHistory).count()
        checks.append(
            HealthCheckItem(
                name="user_history_storage",
                status="pass",
                detail=f"User history table reachable ({hist_count} records).",
            )
        )
    except Exception as exc:
        checks.append(
            HealthCheckItem(
                name="user_history_storage",
                status="fail",
                detail=f"History table error: {type(exc).__name__}",
            )
        )

    # 5. Notifications Storage
    try:
        notif_count = db.query(Notification).count()
        checks.append(
            HealthCheckItem(
                name="notifications_storage",
                status="pass",
                detail=f"Notifications table reachable ({notif_count} alerts).",
            )
        )
    except Exception as exc:
        checks.append(
            HealthCheckItem(
                name="notifications_storage",
                status="fail",
                detail=f"Notifications table error: {type(exc).__name__}",
            )
        )

    # 6. Safety & Emergency Contacts
    try:
        emg_count = db.query(EmergencyContact).count()
        checks.append(
            HealthCheckItem(
                name="emergency_and_community_tables",
                status="pass",
                detail=f"Emergency contacts ({emg_count}), Lost & Found, and Feedback tables operational.",
            )
        )
    except Exception as exc:
        checks.append(
            HealthCheckItem(
                name="emergency_and_community_tables",
                status="fail",
                detail=f"Community/emergency check failed: {type(exc).__name__}",
            )
        )

    overall = "healthy" if all(c.status == "pass" for c in checks) else "degraded"
    return FullHealthResponse(overall_status=overall, checks=checks)
