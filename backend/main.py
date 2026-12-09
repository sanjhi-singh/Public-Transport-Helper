from contextlib import asynccontextmanager
from datetime import datetime, timezone
import os
from typing import Literal, Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from auth import (
    ACCESS_TOKEN_EXPIRE_MINUTES,
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from database import Base, SessionLocal, engine, get_db
from models import (
    Departure,
    EmergencyContact,
    Favourite,
    Feedback,
    LostAndFound,
    Route,
    RouteStop,
    Stop,
    User,
    UserHistory,
)
from schemas import (
    AuthTokenResponse,
    BootstrapResponse,
    EmergencyContactOut,
    EmergencyContactUpdate,
    FareBreakdownOut,
    FavouriteOut,
    FeedbackCreate,
    FeedbackOut,
    JourneyPlanResponse,
    LoginRequest,
    LostAndFoundCreate,
    LostAndFoundOut,
    MissedBusAlternativeOut,
    MissedBusResponse,
    PlannedRouteOptionOut,
    RouteDetailOut,
    RouteOut,
    SignupRequest,
    StopOut,
    StopRateRequest,
    UserContactUpdateRequest,
    UserHistoryCreate,
    UserHistoryOut,
    UserOut,
    UserPreferencesUpdate,
    WeekendTravelHistoryResponse,
)
from seed import seed_database

load_dotenv()


def _parse_time_to_minutes(raw_time: str) -> int:
    """Parse either '08:30 AM' (12h) or '14:30' (24h) into minutes since midnight."""
    cleaned = raw_time.strip().upper()
    for fmt in ("%I:%M %p", "%I:%M%p", "%H:%M"):
        try:
            dt = datetime.strptime(cleaned, fmt)
            return dt.hour * 60 + dt.minute
        except ValueError:
            continue
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Invalid time format. Use '08:30 AM' or 24-hour 'HH:MM' format.",
    )


def _calculate_fares(route: Route, stops_traversed: int) -> FareBreakdownOut:
    """Calculate single-trip, round-trip, and student pass fares in INR."""
    extra_stops = max(0, stops_traversed - 2)
    single_trip = round(route.base_fare + extra_stops * 2.5, 2)
    round_trip = round(single_trip * 1.9, 2)
    student_pass = (
        0.0
        if "free with university student" in route.fare_note.lower()
        else round(single_trip * 0.5, 2)
    )
    return FareBreakdownOut(
        single_trip_fare=single_trip,
        round_trip_fare=round_trip,
        student_pass_fare=student_pass,
        currency="INR",
        fare_note=route.fare_note,
    )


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
    is_weekend = dt.weekday() >= 5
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
        "Modular PRD v1.1 REST API for Indian campus & city bus transit built "
        "with FastAPI, SQLAlchemy, SQLite, and JWT authentication."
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


@app.get("/", tags=["Health"])
def root():
    return {
        "service": "Public Transport Helper API",
        "version": "1.1.0",
        "status": "ok",
        "docs_url": "/docs",
    }


# ==================== AUTHENTICATION & USER PROFILE ====================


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


@app.get(
    "/api/auth/me",
    response_model=UserOut,
    tags=["Authentication"],
)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@app.patch(
    "/api/auth/preferences",
    response_model=UserOut,
    tags=["Authentication"],
)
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


# ==================== BOOTSTRAP HYDRATION ====================


@app.get(
    "/api/bootstrap",
    response_model=BootstrapResponse,
    tags=["Bootstrap"],
)
def get_bootstrap_data(db: Session = Depends(get_db)):
    return {
        "stops": db.query(Stop).order_by(Stop.id.asc()).all(),
        "routes": db.query(Route).order_by(Route.id.asc()).all(),
        "route_stops": db.query(RouteStop)
        .order_by(RouteStop.route_id.asc(), RouteStop.sequence.asc())
        .all(),
        "departures": db.query(Departure).order_by(Departure.route_id.asc(), Departure.id.asc()).all(),
        "lost_and_found": db.query(LostAndFound)
        .order_by(LostAndFound.created_at.desc())
        .all(),
        "feedback": db.query(Feedback).order_by(Feedback.created_at.desc()).all(),
        "emergency_contacts": db.query(EmergencyContact)
        .order_by(EmergencyContact.id.asc())
        .all(),
    }


# ==================== JOURNEY PLANNER & MISSED BUS HELPER ====================


@app.get(
    "/api/journey/plan",
    response_model=JourneyPlanResponse,
    tags=["Journey Planner"],
)
def plan_journey(
    origin_id: int = Query(..., ge=1),
    destination_id: int = Query(..., ge=1),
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

    all_routes = db.query(Route).order_by(Route.id.asc()).all()
    matching_options: list[PlannedRouteOptionOut] = []

    for route in all_routes:
        ordered_rs = (
            db.query(RouteStop)
            .filter(RouteStop.route_id == route.id)
            .order_by(RouteStop.sequence.asc())
            .all()
        )
        seq_map = {rs.stop_id: rs.sequence for rs in ordered_rs}
        if origin_id not in seq_map or destination_id not in seq_map:
            continue

        origin_seq = seq_map[origin_id]
        dest_seq = seq_map[destination_id]
        if origin_seq >= dest_seq:
            continue

        segment_ids = [
            rs.stop_id for rs in ordered_rs if origin_seq <= rs.sequence <= dest_seq
        ]
        stops_map = {
            s.id: s for s in db.query(Stop).filter(Stop.id.in_(segment_ids)).all()
        }
        segment_stops = [stops_map[sid] for sid in segment_ids if sid in stops_map]

        departures = (
            db.query(Departure)
            .filter(Departure.route_id == route.id)
            .order_by(Departure.id.asc())
            .all()
        )

        matching_options.append(
            PlannedRouteOptionOut(
                route=route,
                origin_stop=origin,
                destination_stop=destination,
                stops_count=len(segment_stops) - 1,
                intermediate_stops=segment_stops[1:-1],
                departures=departures,
                fares=_calculate_fares(route=route, stops_traversed=len(segment_stops)),
            )
        )

    return JourneyPlanResponse(
        origin=origin,
        destination=destination,
        total_routes=len(matching_options),
        routes=matching_options,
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
    same_route_deps = (
        db.query(Departure).filter(Departure.route_id == route_id).all()
    )
    upcoming_same = sorted(
        [
            dep
            for dep in same_route_deps
            if _parse_time_to_minutes(dep.time) > missed_minutes
        ],
        key=lambda d: _parse_time_to_minutes(d.time),
    )

    # Identify origin and destination endpoints of the missed route
    ordered_rs = (
        db.query(RouteStop)
        .filter(RouteStop.route_id == route_id)
        .order_by(RouteStop.sequence.asc())
        .all()
    )
    alternatives: list[MissedBusAlternativeOut] = []

    if len(ordered_rs) >= 2:
        origin_stop_id = ordered_rs[0].stop_id
        dest_stop_id = ordered_rs[-1].stop_id
        other_routes = db.query(Route).filter(Route.id != route_id).all()

        for alt_route in other_routes:
            alt_rs = (
                db.query(RouteStop)
                .filter(RouteStop.route_id == alt_route.id)
                .order_by(RouteStop.sequence.asc())
                .all()
            )
            alt_seq = {rs.stop_id: rs.sequence for rs in alt_rs}
            if (
                origin_stop_id in alt_seq
                and dest_stop_id in alt_seq
                and alt_seq[origin_stop_id] < alt_seq[dest_stop_id]
            ):
                alt_deps = (
                    db.query(Departure)
                    .filter(Departure.route_id == alt_route.id)
                    .all()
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
            f"No later departures remain on {route.label}; check alternative "
            "routes serving the same origin and destination."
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


# ==================== ROUTE DIRECTORY & ROUTE DETAILS ====================


@app.get(
    "/api/routes",
    response_model=list[RouteOut],
    tags=["Routes"],
)
def list_routes(
    search: Optional[str] = Query(default=None, max_length=120),
    accessible_only: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    query = db.query(Route)
    if accessible_only:
        query = query.filter(Route.accessible.is_(True))

    routes = query.order_by(Route.id.asc()).all()
    if search:
        q = search.strip().lower()
        filtered: list[Route] = []
        for route in routes:
            if q in route.label.lower() or q in route.fare_note.lower():
                filtered.append(route)
                continue
            stop_matches = any(
                q in rs.stop.name.lower() or q in rs.stop.landmark.lower()
                for rs in route.route_stops
            )
            if stop_matches:
                filtered.append(route)
        return filtered

    return routes


@app.get(
    "/api/routes/{route_id}",
    response_model=RouteDetailOut,
    tags=["Routes"],
)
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
        label=route.label,
        fare_note=route.fare_note,
        base_fare=route.base_fare,
        accessible=route.accessible,
        stops=[{"sequence": rs.sequence, "stop": rs.stop} for rs in ordered_rs],
        departures=departures,
    )


# ==================== SAVED ROUTES (FAVOURITES) ====================


@app.get(
    "/api/favourites",
    response_model=list[FavouriteOut],
    tags=["Saved Routes"],
)
def list_favourites(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    favs = (
        db.query(Favourite)
        .filter(Favourite.user_id == current_user.id)
        .order_by(Favourite.saved_at.desc())
        .all()
    )
    return favs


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


@app.delete(
    "/api/favourites/{route_id}",
    status_code=status.HTTP_200_OK,
    tags=["Saved Routes"],
)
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


# ==================== USER TRAVEL HISTORY (WEEKEND & WEEKDAY) ====================


@app.get(
    "/api/history",
    response_model=list[UserHistoryOut],
    tags=["Travel History"],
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
    tags=["Travel History"],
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
    tags=["Travel History"],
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


@app.delete("/api/history", tags=["Travel History"])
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
        status="Active",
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
