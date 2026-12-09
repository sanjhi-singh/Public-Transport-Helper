from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


# -------------------- Auth & User Profile --------------------


class SignupRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    preferred_language: Literal["en", "hi"] = "en"
    high_contrast_mode: bool = False
    phone_number: Optional[str] = Field(
        default=None, min_length=7, max_length=30, pattern=r"^[0-9+\-\s()]{7,30}$"
    )
    emergency_contact_name: Optional[str] = Field(
        default=None, min_length=2, max_length=120
    )
    emergency_contact_phone: Optional[str] = Field(
        default=None, min_length=7, max_length=30, pattern=r"^[0-9+\-\s()]{7,30}$"
    )


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)


class UserPreferencesUpdate(BaseModel):
    preferred_language: Optional[Literal["en", "hi"]] = None
    high_contrast_mode: Optional[bool] = None


class UserContactUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone_number: Optional[str] = Field(
        default=None, min_length=7, max_length=30, pattern=r"^[0-9+\-\s()]{7,30}$"
    )
    emergency_contact_name: Optional[str] = Field(
        default=None, min_length=2, max_length=120
    )
    emergency_contact_phone: Optional[str] = Field(
        default=None, min_length=7, max_length=30, pattern=r"^[0-9+\-\s()]{7,30}$"
    )


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    preferred_language: str
    high_contrast_mode: bool
    phone_number: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    created_at: datetime


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    user: UserOut


# -------------------- Stops, Routes & Departures --------------------


class StopOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    landmark: str
    lighting_score: float
    cleanliness_score: float
    safety_score: float
    rating_count: int
    accessible: bool


class StopRateRequest(BaseModel):
    lighting_score: float = Field(..., ge=1.0, le=5.0)
    cleanliness_score: float = Field(..., ge=1.0, le=5.0)
    safety_score: float = Field(..., ge=1.0, le=5.0)


class RouteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    label: str
    fare_note: str
    base_fare: float
    accessible: bool


class RouteStopOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    route_id: int
    stop_id: int
    sequence: int


class DepartureOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    route_id: int
    weekday: str
    time: str
    crowd_level: str


class OrderedRouteStopOut(BaseModel):
    sequence: int
    stop: StopOut


class RouteDetailOut(RouteOut):
    stops: list[OrderedRouteStopOut]
    departures: list[DepartureOut]


# -------------------- Journey Planner & Missed Bus Helper --------------------


class FareBreakdownOut(BaseModel):
    single_trip_fare: float
    round_trip_fare: float
    student_pass_fare: float
    currency: str = "INR"
    fare_note: str


class PlannedRouteOptionOut(BaseModel):
    route: RouteOut
    origin_stop: StopOut
    destination_stop: StopOut
    stops_count: int
    intermediate_stops: list[StopOut]
    departures: list[DepartureOut]
    fares: FareBreakdownOut


class JourneyPlanResponse(BaseModel):
    origin: StopOut
    destination: StopOut
    total_routes: int
    routes: list[PlannedRouteOptionOut]


class MissedBusAlternativeOut(BaseModel):
    route: RouteOut
    next_departure: Optional[DepartureOut] = None


class MissedBusResponse(BaseModel):
    route: RouteOut
    missed_time: str
    next_departure_same_route: Optional[DepartureOut] = None
    upcoming_departures_same_route: list[DepartureOut]
    alternative_routes: list[MissedBusAlternativeOut]
    message: str


# -------------------- Favourites (Saved Routes) --------------------


class FavouriteOut(BaseModel):
    id: int
    user_id: int
    route_id: int
    saved_at: datetime
    route: RouteOut


# -------------------- User Travel History (Weekend & Weekday) --------------------


class UserHistoryCreate(BaseModel):
    origin_stop_id: int = Field(..., ge=1)
    destination_stop_id: int = Field(..., ge=1)
    route_id: Optional[int] = Field(default=None, ge=1)
    travel_date: Optional[str] = Field(
        default=None, pattern=r"^\d{4}-\d{2}-\d{2}$"
    )
    notes: Optional[str] = Field(default=None, max_length=255)


class UserHistoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    route_id: Optional[int] = None
    origin_stop_id: int
    destination_stop_id: int
    origin_name: str
    destination_name: str
    travel_date: str
    day_of_week: str
    day_type: str
    is_weekend: bool
    notes: Optional[str] = None
    searched_at: datetime


class WeekendTravelHistoryResponse(BaseModel):
    user_id: int
    total_weekend_trips: int
    trips: list[UserHistoryOut]


# -------------------- Lost & Found, Feedback & Emergency Contacts --------------------


class LostAndFoundCreate(BaseModel):
    type: Literal["Lost", "Found"]
    item_name: str = Field(..., min_length=2, max_length=160)
    route_or_stop: str = Field(..., min_length=2, max_length=180)
    date: str = Field(..., min_length=4, max_length=30)
    contact: str = Field(..., min_length=3, max_length=160)


class LostAndFoundOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    type: str
    item_name: str
    route_or_stop: str
    date: str
    contact: str
    status: str
    created_at: datetime


class FeedbackCreate(BaseModel):
    user_name: str = Field(..., min_length=2, max_length=120)
    category: Literal["Route Accuracy", "Schedule Clarity", "Website Usability"]
    rating: int = Field(..., ge=1, le=5)
    message: str = Field(..., min_length=3, max_length=1000)


class FeedbackOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_name: str
    category: str
    rating: int
    message: str
    created_at: datetime


class EmergencyContactOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    service_name: str
    phone_number: str
    category: str
    verified: bool


class EmergencyContactUpdate(BaseModel):
    service_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    phone_number: str = Field(..., min_length=3, max_length=40, pattern=r"^[0-9+\-\s()]{3,40}$")
    category: Optional[str] = Field(default=None, min_length=2, max_length=60)
    verified: bool = True


# -------------------- Bootstrap Payload --------------------


class BootstrapResponse(BaseModel):
    stops: list[StopOut]
    routes: list[RouteOut]
    route_stops: list[RouteStopOut]
    departures: list[DepartureOut]
    lost_and_found: list[LostAndFoundOut]
    feedback: list[FeedbackOut]
    emergency_contacts: list[EmergencyContactOut]
