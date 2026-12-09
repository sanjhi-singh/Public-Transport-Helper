export interface AccountStats {
  total_trips: number;
  upcoming_bookings: number;
  saved_routes: number;
}

export interface AccountUserProfile {
  uid: string;
  user_id: string;
  id: string;
  full_name: string;
  name: string;
  email: string;
  emailVerified: boolean;
  phone_number: string;
  country: string;
  state: string;
  city: string;
  address: string;
  postal_code: string;
  date_of_birth: string;
  profile_photo_url: string;
  preferred_language: 'en' | 'hi';
  high_contrast_mode: boolean;
  saved_route_ids: string[];
  created_at: string;
  updated_at: string;
  stats?: AccountStats;
}

export type BookingLifecycleStatus = 'Upcoming' | 'Completed' | 'Cancelled';
export type TripSourceType = 'Manual' | 'Booking';

export interface TravelHistoryItem {
  trip_id: string;
  uid: string;
  destination: string;
  starting_location: string;
  departure_date: string;
  return_date: string;
  number_of_travellers: number;
  travel_category: string;
  booking_id: string | null;
  booking_status: BookingLifecycleStatus;
  trip_description: string;
  images: string[];
  trip_source: TripSourceType;
  day_of_week?: string;
  is_weekend?: boolean;
  created_at: string;
  updated_at: string;
}

export interface BookingItem {
  booking_id: string;
  uid: string;
  destination: string;
  starting_location: string;
  travel_date: string;
  return_date: string;
  number_of_travellers: number;
  travel_category: string;
  fare_amount: number;
  payment_status: 'Paid' | 'Pending' | 'Refunded';
  booking_status: 'Confirmed' | 'Completed' | 'Cancelled';
  linked_trip_id: string;
  created_at: string;
  updated_at: string;
}

export function sanitizeDisplayImageUrl(raw: string | undefined | null): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (val.startsWith('/uploads/avatars/')) return val;
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}
