from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


# -------------------- Auth & Preferences --------------------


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


class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone_number: Optional[str] = Field(
        default=None, max_length=30, pattern=r"^$|^[0-9+\-\s()]{7,30}$"
    )
    country: Optional[str] = Field(default=None, max_length=80)
    state: Optional[str] = Field(default=None, max_length=80)
    city: Optional[str] = Field(default=None, max_length=80)
    address: Optional[str] = Field(default=None, max_length=300)
    postal_code: Optional[str] = Field(
        default=None, max_length=20, pattern=r"^$|^[a-zA-Z0-9\-\s]{3,20}$"
    )
    date_of_birth: Optional[str] = Field(
        default=None, pattern=r"^$|^\d{4}-\d{2}-\d{2}$"
    )
    profile_photo_url: Optional[str] = Field(default=None, max_length=500)
    preferred_language: Optional[Literal["en", "hi"]] = None
    high_contrast_mode: Optional[bool] = None


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=6, max_length=128)
    new_password: str = Field(..., min_length=6, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    preferred_language: str
    high_contrast_mode: bool
    phone_number: Optional[str] = None
    country: Optional[str] = "India"
    state: Optional[str] = None
    city: Optional[str] = None
    address: Optional[str] = None
    postal_code: Optional[str] = None
    date_of_birth: Optional[str] = None
    profile_photo_url: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None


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
    latitude: float
    longitude: float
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
    mode: str
    label: str
    fare_note: str
    base_fare: float
    per_stop_fare: float
    accessible: bool


class RouteStopOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    route_id: int
    stop_id: int
    sequence: int
    arrival_time: str
    departure_time: str


class DepartureOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    route_id: int
    weekday: str
    time: str
    crowd_level: str


class OrderedRouteStopOut(BaseModel):
    sequence: int
    arrival_time: str
    departure_time: str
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


class JourneyLegOut(BaseModel):
    route: RouteOut
    from_stop: StopOut
    to_stop: StopOut
    stops_count: int
    intermediate_stops: list[StopOut]
    departures: list[DepartureOut]
    leg_fare: float


class JourneyOptionOut(BaseModel):
    journey_type: Literal["direct", "transfer"]
    transfer_hub: Optional[StopOut] = None
    total_stops: int
    legs: list[JourneyLegOut]
    fares: FareBreakdownOut


class JourneyPlanResponse(BaseModel):
    origin: StopOut
    destination: StopOut
    mode_filter: str
    total_options: int
    options: list[JourneyOptionOut]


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


# -------------------- Favourites, History & Notifications --------------------


class FavouriteOut(BaseModel):
    id: int
    user_id: int
    route_id: int
    saved_at: datetime
    route: RouteOut


class UserHistoryCreate(BaseModel):
    origin_stop_id: int = Field(..., ge=1)
    destination_stop_id: int = Field(..., ge=1)
    route_id: Optional[int] = Field(default=None, ge=1)
    mode_filter: Literal["all", "bus", "train"] = "all"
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
    mode_filter: str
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


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: Optional[int] = None
    title: str
    message: str
    severity: str
    is_read: bool
    created_at: datetime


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
    phone_number: str = Field(
        ..., min_length=3, max_length=40, pattern=r"^[0-9+\-\s()]{3,40}$"
    )
    category: Optional[str] = Field(default=None, min_length=2, max_length=60)
    verified: bool = True


# -------------------- Bootstrap & Health Check --------------------


class BootstrapResponse(BaseModel):
    stops: list[StopOut]
    routes: list[RouteOut]
    route_stops: list[RouteStopOut]
    departures: list[DepartureOut]
    lost_and_found: list[LostAndFoundOut]
    feedback: list[FeedbackOut]
    emergency_contacts: list[EmergencyContactOut]
    notifications: list[NotificationOut]


class HealthCheckItem(BaseModel):
    name: str
    status: Literal["pass", "fail"]
    detail: str


class FullHealthResponse(BaseModel):
    overall_status: Literal["healthy", "degraded"]
    checks: list[HealthCheckItem]


# -------------------- My Account: Travel History & Bookings --------------------


class TravelHistoryCreate(BaseModel):
    destination: str = Field(..., min_length=2, max_length=180)
    starting_location: str = Field(..., min_length=2, max_length=180)
    departure_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    return_date: Optional[str] = Field(
        default=None, pattern=r"^$|^\d{4}-\d{2}-\d{2}$"
    )
    number_of_travellers: int = Field(default=1, ge=1, le=50)
    travel_category: str = Field(default="Campus Commute", min_length=2, max_length=80)
    booking_status: Literal["Upcoming", "Completed", "Cancelled"] = "Upcoming"
    trip_description: Optional[str] = Field(default="", max_length=1000)
    images: list[str] = Field(default_factory=list)


class TravelHistoryUpdate(BaseModel):
    destination: Optional[str] = Field(default=None, min_length=2, max_length=180)
    starting_location: Optional[str] = Field(default=None, min_length=2, max_length=180)
    departure_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    return_date: Optional[str] = Field(
        default=None, pattern=r"^$|^\d{4}-\d{2}-\d{2}$"
    )
    number_of_travellers: Optional[int] = Field(default=None, ge=1, le=50)
    travel_category: Optional[str] = Field(default=None, min_length=2, max_length=80)
    booking_status: Optional[Literal["Upcoming", "Completed", "Cancelled"]] = None
    trip_description: Optional[str] = Field(default=None, max_length=1000)
    images: Optional[list[str]] = None


class TravelHistoryOut(BaseModel):
    trip_id: int
    user_id: int
    destination: str
    starting_location: str
    departure_date: str
    return_date: str = ""
    number_of_travellers: int
    travel_category: str
    booking_id: Optional[str] = None
    booking_status: str
    trip_description: str = ""
    images: list[str] = Field(default_factory=list)
    trip_source: str
    created_at: datetime
    updated_at: datetime


class BookingCreate(BaseModel):
    destination: str = Field(..., min_length=2, max_length=180)
    starting_location: str = Field(..., min_length=2, max_length=180)
    travel_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    return_date: Optional[str] = Field(
        default=None, pattern=r"^$|^\d{4}-\d{2}-\d{2}$"
    )
    number_of_travellers: int = Field(default=1, ge=1, le=50)
    travel_category: str = Field(default="City Bus", min_length=2, max_length=80)
    fare_amount: float = Field(default=0.0, ge=0.0)
    payment_status: Literal["Paid", "Pending", "Refunded"] = "Paid"
    trip_description: Optional[str] = Field(default=None, max_length=1000)


class BookingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    booking_id: str
    user_id: int
    destination: str
    starting_location: str
    travel_date: str
    return_date: Optional[str] = ""
    number_of_travellers: int
    travel_category: str
    fare_amount: float
    payment_status: str
    booking_status: str
    created_at: datetime
    updated_at: datetime


class BookingActionResponse(BaseModel):
    booking: BookingOut
    travel_history_entry: Optional[TravelHistoryOut] = None

