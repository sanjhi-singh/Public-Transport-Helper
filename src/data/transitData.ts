export type CityId = 'delhi' | 'bengaluru' | 'mumbai';
export type TransitMode = 'Bus' | 'Train';
export type StopType = 'Bus Stop' | 'Train Station' | 'Bus & Train Hub';
export type CrowdLevel = 'Less Crowded' | 'Moderate' | 'Crowded';
export type DayType = 'weekday' | 'weekend';
export type RouteCategory =
  | 'City Bus'
  | 'Express Bus'
  | 'Metro Rail'
  | 'Commuter Train'
  | 'Night Transit';
export type RiderType = 'standard' | 'student' | 'senior';

export interface CityMeta {
  id: CityId;
  name: string;
  name_hi: string;
  subtitle: string;
  subtitle_hi: string;
  default_origin_id: string;
  default_dest_id: string;
  default_route_id: string;
}

export interface StopRecord {
  id: string;
  city_id: CityId;
  name: string;
  landmark: string;
  stop_type: StopType;
  map_x: number;
  map_y: number;
  lighting_score: number;
  cleanliness_score: number;
  safety_score: number;
  safety_rating: number;
  accessible: boolean;
  zone: string;
  rating_count: number;
  safety_tags: string[];
  accessibility_features: string[];
}

export interface RouteRecord {
  id: string;
  city_id: CityId;
  mode: TransitMode;
  label: string;
  code: string;
  name: string;
  category: RouteCategory;
  operator: string;
  fare_note: string;
  standard_fare: number;
  student_fare: number;
  senior_fare: number;
  accessible: boolean;
  accessibility_features: string[];
  frequency_note: string;
  summary: string;
  line_color: string;
}

export interface RouteStopRecord {
  route_id: string;
  stop_id: string;
  sequence: number;
  offset_minutes: number;
}

export interface DepartureRecord {
  id: string;
  route_id: string;
  weekday: boolean;
  time: string;
  crowd_level: CrowdLevel;
}

export interface FavouriteRecord {
  user_id: string;
  route_id: string;
}

export interface EmergencyContactRecord {
  id: string;
  category: 'police' | 'medical' | 'womens_helpline' | 'rail_security' | 'transit';
  service_name: string;
  service_name_hi: string;
  number: string;
  description: string;
  description_hi: string;
  is_primary_sos: boolean;
}

export interface LostFoundItem {
  id: string;
  status: 'Lost' | 'Found';
  item_name: string;
  location: string;
  date: string;
  contact_info: string;
}

export const CITIES: CityMeta[] = [
  {
    id: 'delhi',
    name: 'New Delhi (NCR)',
    name_hi: 'नई दिल्ली (NCR)',
    subtitle: 'DTC City Buses & Delhi Metro Rail',
    subtitle_hi: 'DTC सिटी बस और दिल्ली मेट्रो रेल',
    default_origin_id: 'D_S1',
    default_dest_id: 'D_S4',
    default_route_id: 'D_R1',
  },
  {
    id: 'bengaluru',
    name: 'Bengaluru',
    name_hi: 'बेंगलुरु',
    subtitle: 'BMTC Buses & Namma Metro',
    subtitle_hi: 'BMTC बस और नम्मा मेट्रो',
    default_origin_id: 'B_S1',
    default_dest_id: 'B_S2',
    default_route_id: 'B_R1',
  },
  {
    id: 'mumbai',
    name: 'Mumbai',
    name_hi: 'मुंबई',
    subtitle: 'BEST Buses, Suburban Local & Metro',
    subtitle_hi: 'BEST बस, लोकल ट्रेन और मेट्रो',
    default_origin_id: 'M_S1',
    default_dest_id: 'M_S3',
    default_route_id: 'M_R1',
  },
];

export const stops: StopRecord[] = [
  // ==================== NEW DELHI (NCR) ====================
  {
    id: 'D_S1',
    city_id: 'delhi',
    name: 'Kashmere Gate ISBT',
    landmark: 'Inter-State Bus Terminal & Red/Yellow/Violet Metro',
    stop_type: 'Bus & Train Hub',
    map_x: 425,
    map_y: 68,
    lighting_score: 4.7,
    cleanliness_score: 4.3,
    safety_score: 4.6,
    safety_rating: 4.5,
    accessible: true,
    zone: 'North Delhi',
    rating_count: 98,
    safety_tags: ['Well-Lit & Guarded', 'CISF Security', 'CCTV'],
    accessibility_features: ['Wheelchair Accessible', 'Elevators & Ramps', 'Tactile Paving'],
  },
  {
    id: 'D_S2',
    city_id: 'delhi',
    name: 'Chandni Chowk',
    landmark: 'Red Fort, Old Delhi Junction & Heritage Market',
    stop_type: 'Bus & Train Hub',
    map_x: 425,
    map_y: 138,
    lighting_score: 4.4,
    cleanliness_score: 4.0,
    safety_score: 4.3,
    safety_rating: 4.2,
    accessible: false,
    zone: 'Old Delhi',
    rating_count: 74,
    safety_tags: ['High Foot Traffic', 'Police Post', 'CCTV'],
    accessibility_features: ['Narrow Heritage Curb — Metro Lift Only'],
  },
  {
    id: 'D_S3',
    city_id: 'delhi',
    name: 'New Delhi Railway Stn',
    landmark: 'Ajmeri Gate Rail Concourse & Airport Express Gate',
    stop_type: 'Bus & Train Hub',
    map_x: 325,
    map_y: 205,
    lighting_score: 4.8,
    cleanliness_score: 4.4,
    safety_score: 4.7,
    safety_rating: 4.6,
    accessible: true,
    zone: 'Central Delhi',
    rating_count: 132,
    safety_tags: ['Well-Lit & Guarded', '24/7 RPF Help Desk', 'CCTV'],
    accessibility_features: ['Wheelchair Accessible', 'Elevators & Escalators', 'Tactile Paving'],
  },
  {
    id: 'D_S4',
    city_id: 'delhi',
    name: 'Rajiv Chowk (CP)',
    landmark: 'Connaught Place Outer Circle & Central Metro Hub',
    stop_type: 'Bus & Train Hub',
    map_x: 440,
    map_y: 238,
    lighting_score: 4.9,
    cleanliness_score: 4.7,
    safety_score: 4.9,
    safety_rating: 4.8,
    accessible: true,
    zone: 'Central Delhi',
    rating_count: 165,
    safety_tags: ['Well-Lit & Guarded', 'CISF Patrol', 'Emergency Phone'],
    accessibility_features: ['Wheelchair Accessible', 'Level Platform', 'Tactile Paving'],
  },
  {
    id: 'D_S5',
    city_id: 'delhi',
    name: 'India Gate / Central Sec.',
    landmark: 'Kartavya Path, National Museum & Udyog Bhawan',
    stop_type: 'Bus & Train Hub',
    map_x: 500,
    map_y: 308,
    lighting_score: 4.9,
    cleanliness_score: 4.8,
    safety_score: 4.9,
    safety_rating: 4.9,
    accessible: true,
    zone: 'Lutyens Delhi',
    rating_count: 89,
    safety_tags: ['Well-Lit & Guarded', '24/7 Patrol', 'Clear Signage'],
    accessibility_features: ['Wheelchair Accessible', 'Step-Free Ramp', 'Tactile Paving'],
  },
  {
    id: 'D_S6',
    city_id: 'delhi',
    name: 'AIIMS & Safdarjung',
    landmark: 'AIIMS Hospital Campus & Ring Road Bus Bay',
    stop_type: 'Bus & Train Hub',
    map_x: 425,
    map_y: 372,
    lighting_score: 4.8,
    cleanliness_score: 4.6,
    safety_score: 4.8,
    safety_rating: 4.7,
    accessible: true,
    zone: 'South Delhi',
    rating_count: 110,
    safety_tags: ['Well-Lit & Guarded', 'Hospital Security', 'Priority Bay'],
    accessibility_features: ['Wheelchair Accessible', 'Hospital Elevators', 'Tactile Paving'],
  },
  {
    id: 'D_S7',
    city_id: 'delhi',
    name: 'Hauz Khas',
    landmark: 'IIT Delhi Gate, SDA Market & Magenta/Yellow Interchange',
    stop_type: 'Bus & Train Hub',
    map_x: 345,
    map_y: 425,
    lighting_score: 4.7,
    cleanliness_score: 4.6,
    safety_score: 4.7,
    safety_rating: 4.7,
    accessible: true,
    zone: 'South Delhi',
    rating_count: 81,
    safety_tags: ['Well-Lit', 'Metro Security', 'Clean Shelter'],
    accessibility_features: ['Wheelchair Accessible', 'Elevators & Ramps'],
  },
  {
    id: 'D_S8',
    city_id: 'delhi',
    name: 'Anand Vihar ISBT',
    landmark: 'East Delhi Rail Terminal, Bus Adda & Blue/Pink Metro',
    stop_type: 'Bus & Train Hub',
    map_x: 705,
    map_y: 210,
    lighting_score: 4.5,
    cleanliness_score: 4.2,
    safety_score: 4.5,
    safety_rating: 4.4,
    accessible: true,
    zone: 'East Delhi',
    rating_count: 68,
    safety_tags: ['Well-Lit', 'Police Booth', 'CCTV'],
    accessibility_features: ['Wheelchair Accessible', 'Elevators & Ramps'],
  },
  {
    id: 'D_S9',
    city_id: 'delhi',
    name: 'Noida Sector 18',
    landmark: 'Atta Market, Great India Place & DND Flyway',
    stop_type: 'Train Station',
    map_x: 720,
    map_y: 335,
    lighting_score: 4.7,
    cleanliness_score: 4.6,
    safety_score: 4.7,
    safety_rating: 4.7,
    accessible: true,
    zone: 'Noida (NCR)',
    rating_count: 57,
    safety_tags: ['Well-Lit & Guarded', 'CISF Patrol', 'CCTV'],
    accessibility_features: ['Wheelchair Accessible', 'Tactile Paving'],
  },
  {
    id: 'D_S10',
    city_id: 'delhi',
    name: 'IGI Airport Terminal 3',
    landmark: 'International Departures, AeroCity & Airport Express',
    stop_type: 'Bus & Train Hub',
    map_x: 135,
    map_y: 330,
    lighting_score: 5.0,
    cleanliness_score: 4.9,
    safety_score: 5.0,
    safety_rating: 5.0,
    accessible: true,
    zone: 'Airport (West)',
    rating_count: 145,
    safety_tags: ['Well-Lit & Guarded', '24/7 Airport Police', 'CCTV'],
    accessibility_features: ['Wheelchair Accessible', 'Elevators & Buggies', 'Tactile Paving'],
  },
  {
    id: 'D_S11',
    city_id: 'delhi',
    name: 'Dwarka Sector 21',
    landmark: 'West Delhi Rail Hub & Blue/Airport Interchange',
    stop_type: 'Train Station',
    map_x: 105,
    map_y: 205,
    lighting_score: 4.6,
    cleanliness_score: 4.5,
    safety_score: 4.6,
    safety_rating: 4.6,
    accessible: true,
    zone: 'West Delhi',
    rating_count: 49,
    safety_tags: ['Well-Lit', 'Metro Security', 'Park & Ride'],
    accessibility_features: ['Wheelchair Accessible', 'Level Platform'],
  },

  // ==================== BENGALURU ====================
  {
    id: 'B_S1',
    city_id: 'bengaluru',
    name: 'Majestic (Kempegowda)',
    landmark: 'KSR Bengaluru City Rly Stn & BMTC Bus Terminal',
    stop_type: 'Bus & Train Hub',
    map_x: 335,
    map_y: 230,
    lighting_score: 4.7,
    cleanliness_score: 4.3,
    safety_score: 4.6,
    safety_rating: 4.5,
    accessible: true,
    zone: 'Central Bengaluru',
    rating_count: 120,
    safety_tags: ['Well-Lit & Guarded', 'Transit Police', 'CCTV'],
    accessibility_features: ['Wheelchair Accessible', 'Subway Lifts', 'Tactile Paving'],
  },
  {
    id: 'B_S2',
    city_id: 'bengaluru',
    name: 'MG Road Metro',
    landmark: 'Brigade Road, Cubbon Park & Purple Line',
    stop_type: 'Bus & Train Hub',
    map_x: 490,
    map_y: 220,
    lighting_score: 4.9,
    cleanliness_score: 4.8,
    safety_score: 4.8,
    safety_rating: 4.8,
    accessible: true,
    zone: 'Central Business',
    rating_count: 95,
    safety_tags: ['Well-Lit & Guarded', 'High Foot Traffic', 'CCTV'],
    accessibility_features: ['Wheelchair Accessible', 'Elevators & Ramps', 'Tactile Paving'],
  },
  {
    id: 'B_S3',
    city_id: 'bengaluru',
    name: 'Indiranagar',
    landmark: '100 Feet Road, CMH Road & Purple Line',
    stop_type: 'Bus & Train Hub',
    map_x: 635,
    map_y: 208,
    lighting_score: 4.8,
    cleanliness_score: 4.6,
    safety_score: 4.7,
    safety_rating: 4.7,
    accessible: true,
    zone: 'East Bengaluru',
    rating_count: 78,
    safety_tags: ['Well-Lit', 'Metro Security', 'Clean Shelter'],
    accessibility_features: ['Wheelchair Accessible', 'Tactile Paving'],
  },
  {
    id: 'B_S4',
    city_id: 'bengaluru',
    name: 'Whitefield (ITPL)',
    landmark: 'ITPL Tech Park & Kadugodi Metro Terminal',
    stop_type: 'Train Station',
    map_x: 755,
    map_y: 175,
    lighting_score: 4.6,
    cleanliness_score: 4.7,
    safety_score: 4.6,
    safety_rating: 4.6,
    accessible: true,
    zone: 'Whitefield',
    rating_count: 64,
    safety_tags: ['Well-Lit', 'Security Staff', 'CCTV'],
    accessibility_features: ['Wheelchair Accessible', 'Level Platform'],
  },
  {
    id: 'B_S5',
    city_id: 'bengaluru',
    name: 'Yeshwantpur',
    landmark: 'Yeshwantpur Junction Rail & Green Line Metro',
    stop_type: 'Bus & Train Hub',
    map_x: 215,
    map_y: 118,
    lighting_score: 4.6,
    cleanliness_score: 4.3,
    safety_score: 4.5,
    safety_rating: 4.5,
    accessible: true,
    zone: 'North-West',
    rating_count: 67,
    safety_tags: ['Well-Lit', 'RPF Desk', 'CCTV'],
    accessibility_features: ['Wheelchair Accessible', 'Elevators & Ramps'],
  },
  {
    id: 'B_S6',
    city_id: 'bengaluru',
    name: 'Lalbagh / Jayanagar',
    landmark: 'Lalbagh Botanical Garden & South End Circle',
    stop_type: 'Bus & Train Hub',
    map_x: 345,
    map_y: 350,
    lighting_score: 4.7,
    cleanliness_score: 4.7,
    safety_score: 4.7,
    safety_rating: 4.7,
    accessible: true,
    zone: 'South Bengaluru',
    rating_count: 58,
    safety_tags: ['Well-Lit', 'Clean Shelter', 'Clear Signage'],
    accessibility_features: ['Wheelchair Accessible', 'Tactile Paving'],
  },
  {
    id: 'B_S7',
    city_id: 'bengaluru',
    name: 'Silk Board Junction',
    landmark: 'Outer Ring Road & Hosur Road Bus Interchange',
    stop_type: 'Bus Stop',
    map_x: 525,
    map_y: 385,
    lighting_score: 4.1,
    cleanliness_score: 3.9,
    safety_score: 4.0,
    safety_rating: 4.0,
    accessible: false,
    zone: 'South-East',
    rating_count: 83,
    safety_tags: ['Traffic Police Booth', 'Busy Junction'],
    accessibility_features: ['Footbridge Access — Narrow Curb'],
  },
  {
    id: 'B_S8',
    city_id: 'bengaluru',
    name: 'Electronic City',
    landmark: 'Phase 1 Tech Campus & Elevated Expressway Bus Bay',
    stop_type: 'Bus Stop',
    map_x: 685,
    map_y: 422,
    lighting_score: 4.5,
    cleanliness_score: 4.5,
    safety_score: 4.5,
    safety_rating: 4.5,
    accessible: true,
    zone: 'South IT Hub',
    rating_count: 52,
    safety_tags: ['Well-Lit', 'Campus Security', 'CCTV'],
    accessibility_features: ['Wheelchair Accessible', 'Step-Free Bay'],
  },
  {
    id: 'B_S9',
    city_id: 'bengaluru',
    name: 'Kempegowda Airport (KIA)',
    landmark: 'Vayu Vajra AC Bus Bay & Airport Terminal 1/2',
    stop_type: 'Bus Stop',
    map_x: 525,
    map_y: 65,
    lighting_score: 5.0,
    cleanliness_score: 4.9,
    safety_score: 5.0,
    safety_rating: 5.0,
    accessible: true,
    zone: 'Devanahalli',
    rating_count: 109,
    safety_tags: ['Well-Lit & Guarded', '24/7 CISF Security', 'CCTV'],
    accessibility_features: ['Wheelchair Accessible', 'Low-Floor Ramp', 'Tactile Paving'],
  },

  // ==================== MUMBAI ====================
  {
    id: 'M_S1',
    city_id: 'mumbai',
    name: 'CSMT (Fort)',
    landmark: 'Chhatrapati Shivaji Maharaj Terminus & BEST Hub',
    stop_type: 'Bus & Train Hub',
    map_x: 255,
    map_y: 405,
    lighting_score: 4.9,
    cleanliness_score: 4.6,
    safety_score: 4.8,
    safety_rating: 4.8,
    accessible: true,
    zone: 'South Mumbai',
    rating_count: 148,
    safety_tags: ['Well-Lit & Guarded', '24/7 GRP Police', 'CCTV'],
    accessibility_features: ['Wheelchair Accessible', 'Ramps & Elevators', 'Tactile Paving'],
  },
  {
    id: 'M_S2',
    city_id: 'mumbai',
    name: 'Churchgate Station',
    landmark: 'Marine Drive, Oval Maidan & Western Rail Terminal',
    stop_type: 'Bus & Train Hub',
    map_x: 145,
    map_y: 412,
    lighting_score: 4.9,
    cleanliness_score: 4.7,
    safety_score: 4.9,
    safety_rating: 4.8,
    accessible: true,
    zone: 'South Mumbai',
    rating_count: 115,
    safety_tags: ['Well-Lit & Guarded', 'High Foot Traffic', 'CCTV'],
    accessibility_features: ['Wheelchair Accessible', 'Step-Free Concourse'],
  },
  {
    id: 'M_S3',
    city_id: 'mumbai',
    name: 'Dadar TT Circle',
    landmark: 'Western/Central Rail Interchange & Shivaji Park',
    stop_type: 'Bus & Train Hub',
    map_x: 270,
    map_y: 272,
    lighting_score: 4.6,
    cleanliness_score: 4.2,
    safety_score: 4.5,
    safety_rating: 4.4,
    accessible: false,
    zone: 'Central Mumbai',
    rating_count: 130,
    safety_tags: ['24/7 Police Chowki', 'High Foot Traffic', 'CCTV'],
    accessibility_features: ['Overbridge Stairs — Partial Lift Coverage'],
  },
  {
    id: 'M_S4',
    city_id: 'mumbai',
    name: 'Bandra Kurla Complex (BKC)',
    landmark: 'Financial District, Jio World & Aqua Metro Line 3',
    stop_type: 'Bus & Train Hub',
    map_x: 385,
    map_y: 205,
    lighting_score: 4.9,
    cleanliness_score: 4.9,
    safety_score: 4.9,
    safety_rating: 4.9,
    accessible: true,
    zone: 'BKC Midtown',
    rating_count: 91,
    safety_tags: ['Well-Lit & Guarded', 'Private Patrol', 'CCTV'],
    accessibility_features: ['Wheelchair Accessible', 'Elevators & Tactile Paving'],
  },
  {
    id: 'M_S5',
    city_id: 'mumbai',
    name: 'Bandra Station',
    landmark: 'Hill Road, Bandstand Link & Western Line',
    stop_type: 'Bus & Train Hub',
    map_x: 215,
    map_y: 202,
    lighting_score: 4.6,
    cleanliness_score: 4.3,
    safety_score: 4.6,
    safety_rating: 4.5,
    accessible: true,
    zone: 'Western Suburbs',
    rating_count: 88,
    safety_tags: ['Well-Lit', 'RPF Booth', 'CCTV'],
    accessibility_features: ['Wheelchair Accessible', 'Skywalk Elevators'],
  },
  {
    id: 'M_S6',
    city_id: 'mumbai',
    name: 'Andheri Station',
    landmark: 'Metro Line 1 & Western Suburban Rail Hub',
    stop_type: 'Bus & Train Hub',
    map_x: 230,
    map_y: 112,
    lighting_score: 4.7,
    cleanliness_score: 4.3,
    safety_score: 4.6,
    safety_rating: 4.5,
    accessible: true,
    zone: 'Western Suburbs',
    rating_count: 102,
    safety_tags: ['Well-Lit & Guarded', 'Metro Security', 'CCTV'],
    accessibility_features: ['Wheelchair Accessible', 'Metro Lifts & Escalators'],
  },
  {
    id: 'M_S7',
    city_id: 'mumbai',
    name: 'CSMIA Airport T2',
    landmark: 'International Terminal 2, Sahar & Aqua Line Metro',
    stop_type: 'Bus & Train Hub',
    map_x: 410,
    map_y: 120,
    lighting_score: 5.0,
    cleanliness_score: 4.9,
    safety_score: 5.0,
    safety_rating: 5.0,
    accessible: true,
    zone: 'Airport (Sahar)',
    rating_count: 124,
    safety_tags: ['Well-Lit & Guarded', '24/7 CISF Security', 'CCTV'],
    accessibility_features: ['Wheelchair Accessible', 'Elevators & Tactile Paving'],
  },
  {
    id: 'M_S8',
    city_id: 'mumbai',
    name: 'Ghatkopar Metro',
    landmark: 'Central Line & Metro Line 1 East Interchange',
    stop_type: 'Bus & Train Hub',
    map_x: 565,
    map_y: 155,
    lighting_score: 4.7,
    cleanliness_score: 4.4,
    safety_score: 4.6,
    safety_rating: 4.6,
    accessible: true,
    zone: 'Eastern Suburbs',
    rating_count: 79,
    safety_tags: ['Well-Lit', 'Metro Security', 'CCTV'],
    accessibility_features: ['Wheelchair Accessible', 'Metro Elevators'],
  },
  {
    id: 'M_S9',
    city_id: 'mumbai',
    name: 'Thane Junction',
    landmark: 'Central Suburban Rail Terminal & Eastern Express',
    stop_type: 'Train Station',
    map_x: 695,
    map_y: 78,
    lighting_score: 4.6,
    cleanliness_score: 4.3,
    safety_score: 4.6,
    safety_rating: 4.5,
    accessible: true,
    zone: 'Thane (MMR)',
    rating_count: 96,
    safety_tags: ['Well-Lit', 'GRP Patrol', 'CCTV'],
    accessibility_features: ['Wheelchair Accessible', 'Platform Ramps'],
  },
];

export const routes: RouteRecord[] = [
  // ==================== NEW DELHI ROUTES ====================
  {
    id: 'D_R1',
    city_id: 'delhi',
    mode: 'Train',
    label: 'Train YL • Delhi Metro Yellow Line',
    code: 'YL',
    name: 'Delhi Metro Yellow Line',
    category: 'Metro Rail',
    operator: 'DMRC Metro',
    fare_note: '₹20–₹40 Smart Card / 10% Off Metro Card / Free < 90cm',
    standard_fare: 30,
    student_fare: 20,
    senior_fare: 20,
    accessible: true,
    accessibility_features: ['Wheelchair Accessible', 'Level Platform Boarding', 'Priority Coaches', 'Tactile Paving'],
    frequency_note: 'Every 4–8 min',
    summary:
      'North–South backbone linking Kashmere Gate ISBT, Chandni Chowk, New Delhi Rly Stn, Rajiv Chowk, India Gate, AIIMS, and Hauz Khas.',
    line_color: '#CA8A04',
  },
  {
    id: 'D_R2',
    city_id: 'delhi',
    mode: 'Train',
    label: 'Train BL • Delhi Metro Blue Line',
    code: 'BL',
    name: 'Delhi Metro Blue Line',
    category: 'Metro Rail',
    operator: 'DMRC Metro',
    fare_note: '₹20–₹50 Standard / 10% Smart Card Discount',
    standard_fare: 40,
    student_fare: 30,
    senior_fare: 30,
    accessible: true,
    accessibility_features: ['Wheelchair Accessible', 'Elevators & Tactile Paving', 'Women Reserved First Coach'],
    frequency_note: 'Every 5–10 min',
    summary:
      'East–West Delhi & Noida corridor linking Dwarka Sector 21, Rajiv Chowk (CP), Anand Vihar ISBT, and Noida Sector 18.',
    line_color: '#2563EB',
  },
  {
    id: 'D_R3',
    city_id: 'delhi',
    mode: 'Train',
    label: 'Train AE • Airport Express (Orange)',
    code: 'AE',
    name: 'Airport Express Metro',
    category: 'Commuter Train',
    operator: 'DMRC Airport Line',
    fare_note: '₹60 Express Fare (New Delhi – IGI T3 in 19 min)',
    standard_fare: 60,
    student_fare: 50,
    senior_fare: 50,
    accessible: true,
    accessibility_features: ['Wheelchair Accessible', 'Luggage Racks & Level Boarding', 'QR Gate Entry'],
    frequency_note: 'Every 10–15 min',
    summary:
      'High-speed airport rail connecting New Delhi Railway Station directly to IGI Airport Terminal 3 and Dwarka Sector 21.',
    line_color: '#EA580C',
  },
  {
    id: 'D_R4',
    city_id: 'delhi',
    mode: 'Bus',
    label: 'Bus 522 • DTC City AC Trunk',
    code: '522',
    name: 'DTC 522 City AC Bus',
    category: 'City Bus',
    operator: 'DTC (Delhi Transport)',
    fare_note: '₹10–₹25 AC Fare / Free Pink Ticket for Women',
    standard_fare: 20,
    student_fare: 10,
    senior_fare: 10,
    accessible: true,
    accessibility_features: ['Low-Floor AC Bus', 'Kneeling Ramp', 'Priority Seating'],
    frequency_note: 'Every 15–20 min',
    summary:
      'Popular central surface route serving Kashmere Gate, Chandni Chowk, India Gate, AIIMS Hospital, and Hauz Khas.',
    line_color: '#1E3A8A',
  },
  {
    id: 'D_R5',
    city_id: 'delhi',
    mode: 'Bus',
    label: 'Bus 729 • DTC Airport Shuttle',
    code: '729',
    name: 'DTC 729 Airport Express Bus',
    category: 'Express Bus',
    operator: 'DTC (Delhi Transport)',
    fare_note: '₹50 Express AC / Free Pink Ticket for Women',
    standard_fare: 50,
    student_fare: 25,
    senior_fare: 25,
    accessible: true,
    accessibility_features: ['Low-Floor AC Bus', 'Luggage Space', 'Priority Seating'],
    frequency_note: 'Every 25–30 min',
    summary:
      'Surface airport express bus linking New Delhi Railway Station and Connaught Place (Rajiv Chowk) to IGI Airport T3.',
    line_color: '#059669',
  },
  {
    id: 'D_R6',
    city_id: 'delhi',
    mode: 'Bus',
    label: 'Bus N1 • Delhi Night Safe Bus',
    code: 'N1',
    name: 'Delhi Night Safe Bus',
    category: 'Night Transit',
    operator: 'DTC Night Service',
    fare_note: '₹15 Flat Night Fare / Free Pink Ticket for Women',
    standard_fare: 15,
    student_fare: 10,
    senior_fare: 10,
    accessible: true,
    accessibility_features: ['Low-Floor Bus', 'Marshalled Night Bus', 'CCTV Enabled'],
    frequency_note: 'Every 30 min (9 PM–4 AM)',
    summary:
      'Overnight marshalled bus service linking Kashmere Gate ISBT, New Delhi Rly Stn, Rajiv Chowk, AIIMS, and Hauz Khas.',
    line_color: '#475569',
  },

  // ==================== BENGALURU ROUTES ====================
  {
    id: 'B_R1',
    city_id: 'bengaluru',
    mode: 'Train',
    label: 'Train PL • Namma Metro Purple Line',
    code: 'PL',
    name: 'Namma Metro Purple Line',
    category: 'Metro Rail',
    operator: 'BMRCL Namma Metro',
    fare_note: '₹15–₹50 Smart Card / QR Ticket',
    standard_fare: 35,
    student_fare: 25,
    senior_fare: 25,
    accessible: true,
    accessibility_features: ['Wheelchair Accessible', 'Level Platform Boarding', 'Tactile Paving'],
    frequency_note: 'Every 5–10 min',
    summary:
      'East–West metro backbone linking Majestic (KSR Rly), MG Road, Indiranagar, and Whitefield (ITPL).',
    line_color: '#7C3AED',
  },
  {
    id: 'B_R2',
    city_id: 'bengaluru',
    mode: 'Train',
    label: 'Train GL • Namma Metro Green Line',
    code: 'GL',
    name: 'Namma Metro Green Line',
    category: 'Metro Rail',
    operator: 'BMRCL Namma Metro',
    fare_note: '₹15–₹40 Smart Card / QR Ticket',
    standard_fare: 30,
    student_fare: 20,
    senior_fare: 20,
    accessible: true,
    accessibility_features: ['Wheelchair Accessible', 'Elevators & Ramps', 'Priority Seating'],
    frequency_note: 'Every 6–10 min',
    summary:
      'North–South rail link connecting Yeshwantpur Junction, Majestic Interchange, and Lalbagh / Jayanagar.',
    line_color: '#059669',
  },
  {
    id: 'B_R3',
    city_id: 'bengaluru',
    mode: 'Bus',
    label: 'Bus KIA-9 • Vayu Vajra Airport AC',
    code: 'KIA9',
    name: 'BMTC Vayu Vajra KIA-9',
    category: 'Express Bus',
    operator: 'BMTC Volvo AC',
    fare_note: '₹240–₹290 Airport AC / UPI & Card Accepted',
    standard_fare: 260,
    student_fare: 220,
    senior_fare: 220,
    accessible: true,
    accessibility_features: ['Low-Floor Volvo AC', 'Luggage Hold', 'Priority Seating'],
    frequency_note: 'Every 20 min',
    summary:
      '24/7 airport express shuttle connecting Kempegowda International Airport (KIA) via Yeshwantpur to Majestic.',
    line_color: '#2563EB',
  },
  {
    id: 'B_R4',
    city_id: 'bengaluru',
    mode: 'Bus',
    label: 'Bus 500D • Outer Ring Tech Bus',
    code: '500D',
    name: 'BMTC 500-D Ring Bus',
    category: 'City Bus',
    operator: 'BMTC City Bus',
    fare_note: '₹20–₹35 Standard / Free Shakti Pass for Women',
    standard_fare: 25,
    student_fare: 15,
    senior_fare: 15,
    accessible: false,
    accessibility_features: ['Priority Seating (Step Boarding at Silk Board)'],
    frequency_note: 'Every 15–20 min',
    summary:
      'Busy tech corridor bus linking Indiranagar, Silk Board Junction, and Lalbagh / Jayanagar.',
    line_color: '#1E3A8A',
  },
  {
    id: 'B_R5',
    city_id: 'bengaluru',
    mode: 'Bus',
    label: 'Bus N-BLR • Bengaluru Night AC',
    code: 'NBLR',
    name: 'BMTC Night Safe Shuttle',
    category: 'Night Transit',
    operator: 'BMTC Night Service',
    fare_note: '₹30 Night Flat Fare / Shakti Pass Valid',
    standard_fare: 30,
    student_fare: 20,
    senior_fare: 20,
    accessible: true,
    accessibility_features: ['Low-Floor Bus', 'CCTV & Panic Button', 'Priority Front Seats'],
    frequency_note: 'Every 30 min (9 PM–4 AM)',
    summary:
      'Late-night AC bus connecting Majestic, MG Road, Silk Board, and Electronic City tech campuses.',
    line_color: '#475569',
  },

  // ==================== MUMBAI ROUTES ====================
  {
    id: 'M_R1',
    city_id: 'mumbai',
    mode: 'Train',
    label: 'Train WR • Mumbai Western Local',
    code: 'WR',
    name: 'Western Suburban Fast Local',
    category: 'Commuter Train',
    operator: 'Western Railway (Mumbai)',
    fare_note: '₹10–₹20 Second Class / ₹60–₹105 AC Local',
    standard_fare: 15,
    student_fare: 10,
    senior_fare: 10,
    accessible: true,
    accessibility_features: ['Divyangjan Reserved Coach', 'Platform Ramps at Churchgate & Bandra'],
    frequency_note: 'Every 4–8 min',
    summary:
      'High-frequency suburban rail line from Churchgate through Dadar TT and Bandra to Andheri.',
    line_color: '#2563EB',
  },
  {
    id: 'M_R2',
    city_id: 'mumbai',
    mode: 'Train',
    label: 'Train CR • Mumbai Central Local',
    code: 'CR',
    name: 'Central Suburban Fast Local',
    category: 'Commuter Train',
    operator: 'Central Railway (Mumbai)',
    fare_note: '₹10–₹20 Second Class / ₹65–₹110 AC Local',
    standard_fare: 15,
    student_fare: 10,
    senior_fare: 10,
    accessible: true,
    accessibility_features: ['Divyangjan Reserved Coach', 'Tactile Paving at CSMT & Thane'],
    frequency_note: 'Every 5–10 min',
    summary:
      'Main Central Railway trunk connecting CSMT (Fort), Dadar TT, Ghatkopar Metro, and Thane Junction.',
    line_color: '#DC2626',
  },
  {
    id: 'M_R3',
    city_id: 'mumbai',
    mode: 'Train',
    label: 'Train ML1 • Mumbai Metro Line 1',
    code: 'ML1',
    name: 'Mumbai Metro Blue Line 1',
    category: 'Metro Rail',
    operator: 'MMOPL Metro',
    fare_note: '₹20–₹40 Smart Card / Mobile QR',
    standard_fare: 30,
    student_fare: 20,
    senior_fare: 20,
    accessible: true,
    accessibility_features: ['Wheelchair Accessible', 'Elevators & Escalators', 'Level Boarding'],
    frequency_note: 'Every 4–6 min',
    summary:
      'East–West elevated metro linking Andheri Station, CSMIA Airport T2 corridor, and Ghatkopar Central Rail.',
    line_color: '#059669',
  },
  {
    id: 'M_R4',
    city_id: 'mumbai',
    mode: 'Bus',
    label: 'Bus A-1 • BEST Airport AC Express',
    code: 'A1',
    name: 'BEST A-1 Chalo AC Bus',
    category: 'Express Bus',
    operator: 'BEST Undertaking',
    fare_note: '₹25–₹55 AC Fare / Chalo App Tap',
    standard_fare: 45,
    student_fare: 30,
    senior_fare: 25,
    accessible: true,
    accessibility_features: ['Low-Floor Electric AC', 'Priority Seating', 'Digital Stop Display'],
    frequency_note: 'Every 20 min',
    summary:
      'Electric AC express connecting CSMT (South Mumbai), Dadar TT, BKC Financial Hub, and CSMIA Airport T2.',
    line_color: '#1E3A8A',
  },
  {
    id: 'M_R5',
    city_id: 'mumbai',
    mode: 'Bus',
    label: 'Bus 355 • BEST BKC Crosstown',
    code: '355',
    name: 'BEST 355 Crosstown Bus',
    category: 'City Bus',
    operator: 'BEST Undertaking',
    fare_note: '₹10–₹20 Standard / ₹6 Non-AC',
    standard_fare: 15,
    student_fare: 10,
    senior_fare: 10,
    accessible: false,
    accessibility_features: ['Priority Seating (High-Step Entry at Dadar)'],
    frequency_note: 'Every 15–20 min',
    summary:
      'Links Churchgate, Bandra Station, Bandra Kurla Complex (BKC), and Ghatkopar Metro.',
    line_color: '#0EA5E9',
  },
];

export const route_stops: RouteStopRecord[] = [
  // New Delhi
  { route_id: 'D_R1', stop_id: 'D_S1', sequence: 1, offset_minutes: 0 },
  { route_id: 'D_R1', stop_id: 'D_S2', sequence: 2, offset_minutes: 3 },
  { route_id: 'D_R1', stop_id: 'D_S3', sequence: 3, offset_minutes: 6 },
  { route_id: 'D_R1', stop_id: 'D_S4', sequence: 4, offset_minutes: 9 },
  { route_id: 'D_R1', stop_id: 'D_S5', sequence: 5, offset_minutes: 13 },
  { route_id: 'D_R1', stop_id: 'D_S6', sequence: 6, offset_minutes: 18 },
  { route_id: 'D_R1', stop_id: 'D_S7', sequence: 7, offset_minutes: 23 },

  { route_id: 'D_R2', stop_id: 'D_S11', sequence: 1, offset_minutes: 0 },
  { route_id: 'D_R2', stop_id: 'D_S4', sequence: 2, offset_minutes: 28 },
  { route_id: 'D_R2', stop_id: 'D_S8', sequence: 3, offset_minutes: 44 },
  { route_id: 'D_R2', stop_id: 'D_S9', sequence: 4, offset_minutes: 56 },

  { route_id: 'D_R3', stop_id: 'D_S3', sequence: 1, offset_minutes: 0 },
  { route_id: 'D_R3', stop_id: 'D_S10', sequence: 2, offset_minutes: 19 },
  { route_id: 'D_R3', stop_id: 'D_S11', sequence: 3, offset_minutes: 26 },

  { route_id: 'D_R4', stop_id: 'D_S1', sequence: 1, offset_minutes: 0 },
  { route_id: 'D_R4', stop_id: 'D_S2', sequence: 2, offset_minutes: 8 },
  { route_id: 'D_R4', stop_id: 'D_S5', sequence: 3, offset_minutes: 22 },
  { route_id: 'D_R4', stop_id: 'D_S6', sequence: 4, offset_minutes: 34 },
  { route_id: 'D_R4', stop_id: 'D_S7', sequence: 5, offset_minutes: 44 },

  { route_id: 'D_R5', stop_id: 'D_S3', sequence: 1, offset_minutes: 0 },
  { route_id: 'D_R5', stop_id: 'D_S4', sequence: 2, offset_minutes: 10 },
  { route_id: 'D_R5', stop_id: 'D_S10', sequence: 3, offset_minutes: 42 },

  { route_id: 'D_R6', stop_id: 'D_S1', sequence: 1, offset_minutes: 0 },
  { route_id: 'D_R6', stop_id: 'D_S3', sequence: 2, offset_minutes: 10 },
  { route_id: 'D_R6', stop_id: 'D_S4', sequence: 3, offset_minutes: 16 },
  { route_id: 'D_R6', stop_id: 'D_S6', sequence: 4, offset_minutes: 28 },
  { route_id: 'D_R6', stop_id: 'D_S7', sequence: 5, offset_minutes: 36 },

  // Bengaluru
  { route_id: 'B_R1', stop_id: 'B_S1', sequence: 1, offset_minutes: 0 },
  { route_id: 'B_R1', stop_id: 'B_S2', sequence: 2, offset_minutes: 7 },
  { route_id: 'B_R1', stop_id: 'B_S3', sequence: 3, offset_minutes: 14 },
  { route_id: 'B_R1', stop_id: 'B_S4', sequence: 4, offset_minutes: 34 },

  { route_id: 'B_R2', stop_id: 'B_S5', sequence: 1, offset_minutes: 0 },
  { route_id: 'B_R2', stop_id: 'B_S1', sequence: 2, offset_minutes: 11 },
  { route_id: 'B_R2', stop_id: 'B_S6', sequence: 3, offset_minutes: 20 },

  { route_id: 'B_R3', stop_id: 'B_S9', sequence: 1, offset_minutes: 0 },
  { route_id: 'B_R3', stop_id: 'B_S5', sequence: 2, offset_minutes: 42 },
  { route_id: 'B_R3', stop_id: 'B_S1', sequence: 3, offset_minutes: 58 },

  { route_id: 'B_R4', stop_id: 'B_S3', sequence: 1, offset_minutes: 0 },
  { route_id: 'B_R4', stop_id: 'B_S7', sequence: 2, offset_minutes: 25 },
  { route_id: 'B_R4', stop_id: 'B_S6', sequence: 3, offset_minutes: 42 },

  { route_id: 'B_R5', stop_id: 'B_S1', sequence: 1, offset_minutes: 0 },
  { route_id: 'B_R5', stop_id: 'B_S2', sequence: 2, offset_minutes: 10 },
  { route_id: 'B_R5', stop_id: 'B_S7', sequence: 3, offset_minutes: 28 },
  { route_id: 'B_R5', stop_id: 'B_S8', sequence: 4, offset_minutes: 45 },

  // Mumbai
  { route_id: 'M_R1', stop_id: 'M_S2', sequence: 1, offset_minutes: 0 },
  { route_id: 'M_R1', stop_id: 'M_S3', sequence: 2, offset_minutes: 16 },
  { route_id: 'M_R1', stop_id: 'M_S5', sequence: 3, offset_minutes: 24 },
  { route_id: 'M_R1', stop_id: 'M_S6', sequence: 4, offset_minutes: 34 },

  { route_id: 'M_R2', stop_id: 'M_S1', sequence: 1, offset_minutes: 0 },
  { route_id: 'M_R2', stop_id: 'M_S3', sequence: 2, offset_minutes: 14 },
  { route_id: 'M_R2', stop_id: 'M_S8', sequence: 3, offset_minutes: 28 },
  { route_id: 'M_R2', stop_id: 'M_S9', sequence: 4, offset_minutes: 44 },

  { route_id: 'M_R3', stop_id: 'M_S6', sequence: 1, offset_minutes: 0 },
  { route_id: 'M_R3', stop_id: 'M_S7', sequence: 2, offset_minutes: 8 },
  { route_id: 'M_R3', stop_id: 'M_S8', sequence: 3, offset_minutes: 21 },

  { route_id: 'M_R4', stop_id: 'M_S1', sequence: 1, offset_minutes: 0 },
  { route_id: 'M_R4', stop_id: 'M_S3', sequence: 2, offset_minutes: 22 },
  { route_id: 'M_R4', stop_id: 'M_S4', sequence: 3, offset_minutes: 38 },
  { route_id: 'M_R4', stop_id: 'M_S7', sequence: 4, offset_minutes: 56 },

  { route_id: 'M_R5', stop_id: 'M_S2', sequence: 1, offset_minutes: 0 },
  { route_id: 'M_R5', stop_id: 'M_S5', sequence: 2, offset_minutes: 34 },
  { route_id: 'M_R5', stop_id: 'M_S4', sequence: 3, offset_minutes: 44 },
  { route_id: 'M_R5', stop_id: 'M_S8', sequence: 4, offset_minutes: 62 },
];

export const departures: DepartureRecord[] = [
  // Delhi Yellow Line (D_R1)
  { id: 'DD101', route_id: 'D_R1', weekday: true, time: '06:30', crowd_level: 'Less Crowded' },
  { id: 'DD102', route_id: 'D_R1', weekday: true, time: '08:15', crowd_level: 'Crowded' },
  { id: 'DD103', route_id: 'D_R1', weekday: true, time: '09:30', crowd_level: 'Crowded' },
  { id: 'DD104', route_id: 'D_R1', weekday: true, time: '12:00', crowd_level: 'Moderate' },
  { id: 'DD105', route_id: 'D_R1', weekday: true, time: '17:30', crowd_level: 'Crowded' },
  { id: 'DD106', route_id: 'D_R1', weekday: true, time: '20:30', crowd_level: 'Less Crowded' },
  { id: 'DD107', route_id: 'D_R1', weekday: false, time: '08:00', crowd_level: 'Less Crowded' },
  { id: 'DD108', route_id: 'D_R1', weekday: false, time: '11:30', crowd_level: 'Moderate' },
  { id: 'DD109', route_id: 'D_R1', weekday: false, time: '17:00', crowd_level: 'Moderate' },

  // Delhi Blue Line (D_R2)
  { id: 'DD201', route_id: 'D_R2', weekday: true, time: '07:00', crowd_level: 'Moderate' },
  { id: 'DD202', route_id: 'D_R2', weekday: true, time: '08:45', crowd_level: 'Crowded' },
  { id: 'DD203', route_id: 'D_R2', weekday: true, time: '13:15', crowd_level: 'Less Crowded' },
  { id: 'DD204', route_id: 'D_R2', weekday: true, time: '18:00', crowd_level: 'Crowded' },
  { id: 'DD205', route_id: 'D_R2', weekday: true, time: '21:00', crowd_level: 'Less Crowded' },
  { id: 'DD206', route_id: 'D_R2', weekday: false, time: '09:00', crowd_level: 'Less Crowded' },
  { id: 'DD207', route_id: 'D_R2', weekday: false, time: '15:30', crowd_level: 'Moderate' },

  // Delhi Airport Express (D_R3)
  { id: 'DD301', route_id: 'D_R3', weekday: true, time: '06:00', crowd_level: 'Less Crowded' },
  { id: 'DD302', route_id: 'D_R3', weekday: true, time: '08:30', crowd_level: 'Moderate' },
  { id: 'DD303', route_id: 'D_R3', weekday: true, time: '11:30', crowd_level: 'Less Crowded' },
  { id: 'DD304', route_id: 'D_R3', weekday: true, time: '16:45', crowd_level: 'Moderate' },
  { id: 'DD305', route_id: 'D_R3', weekday: true, time: '21:15', crowd_level: 'Less Crowded' },
  { id: 'DD306', route_id: 'D_R3', weekday: false, time: '07:30', crowd_level: 'Less Crowded' },
  { id: 'DD307', route_id: 'D_R3', weekday: false, time: '14:30', crowd_level: 'Moderate' },

  // DTC 522 (D_R4)
  { id: 'DD401', route_id: 'D_R4', weekday: true, time: '07:15', crowd_level: 'Moderate' },
  { id: 'DD402', route_id: 'D_R4', weekday: true, time: '08:40', crowd_level: 'Crowded' },
  { id: 'DD403', route_id: 'D_R4', weekday: true, time: '11:15', crowd_level: 'Less Crowded' },
  { id: 'DD404', route_id: 'D_R4', weekday: true, time: '17:20', crowd_level: 'Crowded' },
  { id: 'DD405', route_id: 'D_R4', weekday: false, time: '09:00', crowd_level: 'Less Crowded' },
  { id: 'DD406', route_id: 'D_R4', weekday: false, time: '16:00', crowd_level: 'Moderate' },

  // DTC 729 (D_R5)
  { id: 'DD501', route_id: 'D_R5', weekday: true, time: '06:45', crowd_level: 'Less Crowded' },
  { id: 'DD502', route_id: 'D_R5', weekday: true, time: '09:00', crowd_level: 'Moderate' },
  { id: 'DD503', route_id: 'D_R5', weekday: true, time: '13:30', crowd_level: 'Less Crowded' },
  { id: 'DD504', route_id: 'D_R5', weekday: true, time: '18:15', crowd_level: 'Crowded' },
  { id: 'DD505', route_id: 'D_R5', weekday: false, time: '08:30', crowd_level: 'Less Crowded' },
  { id: 'DD506', route_id: 'D_R5', weekday: false, time: '17:30', crowd_level: 'Moderate' },

  // Delhi Night N1 (D_R6)
  { id: 'DD601', route_id: 'D_R6', weekday: true, time: '21:00', crowd_level: 'Less Crowded' },
  { id: 'DD602', route_id: 'D_R6', weekday: true, time: '22:15', crowd_level: 'Less Crowded' },
  { id: 'DD603', route_id: 'D_R6', weekday: true, time: '23:30', crowd_level: 'Less Crowded' },
  { id: 'DD604', route_id: 'D_R6', weekday: false, time: '21:30', crowd_level: 'Less Crowded' },
  { id: 'DD605', route_id: 'D_R6', weekday: false, time: '23:00', crowd_level: 'Less Crowded' },

  // Bengaluru Routes
  { id: 'DB101', route_id: 'B_R1', weekday: true, time: '07:15', crowd_level: 'Moderate' },
  { id: 'DB102', route_id: 'B_R1', weekday: true, time: '09:00', crowd_level: 'Crowded' },
  { id: 'DB103', route_id: 'B_R1', weekday: true, time: '13:00', crowd_level: 'Less Crowded' },
  { id: 'DB104', route_id: 'B_R1', weekday: true, time: '18:15', crowd_level: 'Crowded' },
  { id: 'DB105', route_id: 'B_R1', weekday: false, time: '09:30', crowd_level: 'Less Crowded' },
  { id: 'DB106', route_id: 'B_R1', weekday: false, time: '16:30', crowd_level: 'Moderate' },

  { id: 'DB201', route_id: 'B_R2', weekday: true, time: '07:30', crowd_level: 'Moderate' },
  { id: 'DB202', route_id: 'B_R2', weekday: true, time: '09:15', crowd_level: 'Crowded' },
  { id: 'DB203', route_id: 'B_R2', weekday: true, time: '14:00', crowd_level: 'Less Crowded' },
  { id: 'DB204', route_id: 'B_R2', weekday: false, time: '10:00', crowd_level: 'Less Crowded' },

  { id: 'DB301', route_id: 'B_R3', weekday: true, time: '06:30', crowd_level: 'Less Crowded' },
  { id: 'DB302', route_id: 'B_R3', weekday: true, time: '09:00', crowd_level: 'Moderate' },
  { id: 'DB303', route_id: 'B_R3', weekday: true, time: '16:30', crowd_level: 'Moderate' },
  { id: 'DB304', route_id: 'B_R3', weekday: false, time: '08:00', crowd_level: 'Less Crowded' },

  { id: 'DB401', route_id: 'B_R4', weekday: true, time: '08:15', crowd_level: 'Crowded' },
  { id: 'DB402', route_id: 'B_R4', weekday: true, time: '11:45', crowd_level: 'Moderate' },
  { id: 'DB403', route_id: 'B_R4', weekday: true, time: '17:45', crowd_level: 'Crowded' },
  { id: 'DB404', route_id: 'B_R4', weekday: false, time: '11:00', crowd_level: 'Moderate' },

  { id: 'DB501', route_id: 'B_R5', weekday: true, time: '21:15', crowd_level: 'Less Crowded' },
  { id: 'DB502', route_id: 'B_R5', weekday: true, time: '22:45', crowd_level: 'Less Crowded' },
  { id: 'DB503', route_id: 'B_R5', weekday: false, time: '22:00', crowd_level: 'Less Crowded' },

  // Mumbai Routes
  { id: 'DM101', route_id: 'M_R1', weekday: true, time: '07:20', crowd_level: 'Moderate' },
  { id: 'DM102', route_id: 'M_R1', weekday: true, time: '08:50', crowd_level: 'Crowded' },
  { id: 'DM103', route_id: 'M_R1', weekday: true, time: '12:30', crowd_level: 'Less Crowded' },
  { id: 'DM104', route_id: 'M_R1', weekday: true, time: '18:10', crowd_level: 'Crowded' },
  { id: 'DM105', route_id: 'M_R1', weekday: false, time: '09:15', crowd_level: 'Less Crowded' },

  { id: 'DM201', route_id: 'M_R2', weekday: true, time: '07:10', crowd_level: 'Moderate' },
  { id: 'DM202', route_id: 'M_R2', weekday: true, time: '08:40', crowd_level: 'Crowded' },
  { id: 'DM203', route_id: 'M_R2', weekday: true, time: '13:15', crowd_level: 'Less Crowded' },
  { id: 'DM204', route_id: 'M_R2', weekday: true, time: '18:30', crowd_level: 'Crowded' },
  { id: 'DM205', route_id: 'M_R2', weekday: false, time: '10:00', crowd_level: 'Moderate' },

  { id: 'DM301', route_id: 'M_R3', weekday: true, time: '07:45', crowd_level: 'Moderate' },
  { id: 'DM302', route_id: 'M_R3', weekday: true, time: '09:30', crowd_level: 'Crowded' },
  { id: 'DM303', route_id: 'M_R3', weekday: true, time: '14:15', crowd_level: 'Less Crowded' },
  { id: 'DM304', route_id: 'M_R3', weekday: false, time: '11:30', crowd_level: 'Moderate' },

  { id: 'DM401', route_id: 'M_R4', weekday: true, time: '07:00', crowd_level: 'Less Crowded' },
  { id: 'DM402', route_id: 'M_R4', weekday: true, time: '09:15', crowd_level: 'Moderate' },
  { id: 'DM403', route_id: 'M_R4', weekday: true, time: '17:30', crowd_level: 'Crowded' },
  { id: 'DM404', route_id: 'M_R4', weekday: false, time: '09:30', crowd_level: 'Less Crowded' },

  { id: 'DM501', route_id: 'M_R5', weekday: true, time: '08:15', crowd_level: 'Moderate' },
  { id: 'DM502', route_id: 'M_R5', weekday: true, time: '12:00', crowd_level: 'Less Crowded' },
  { id: 'DM503', route_id: 'M_R5', weekday: true, time: '18:00', crowd_level: 'Crowded' },
  { id: 'DM504', route_id: 'M_R5', weekday: false, time: '11:00', crowd_level: 'Moderate' },
];

export const favourites: FavouriteRecord[] = [
  { user_id: 'india_commuter_1', route_id: 'D_R1' },
  { user_id: 'india_commuter_1', route_id: 'D_R5' },
];

export const emergency_contacts: EmergencyContactRecord[] = [
  {
    id: 'EC1',
    category: 'police',
    service_name: 'National Police Emergency',
    service_name_hi: 'राष्ट्रीय पुलिस आपातकाल',
    number: '112',
    description: 'Pan-India Police & Emergency Dispatch (or 100 local)',
    description_hi: 'अखिल भारतीय पुलिस एवं आपातकालीन सहायता (या 100)',
    is_primary_sos: true,
  },
  {
    id: 'EC2',
    category: 'medical',
    service_name: 'Ambulance / Medical Aid',
    service_name_hi: 'एम्बुलेंस / चिकित्सा सहायता',
    number: '108',
    description: '24/7 Emergency Ambulance & Govt Hospital Response',
    description_hi: '24/7 आपातकालीन एम्बुलेंस एवं सरकारी अस्पताल सहायता',
    is_primary_sos: true,
  },
  {
    id: 'EC3',
    category: 'womens_helpline',
    service_name: "Women's Helpline (India)",
    service_name_hi: 'महिला हेल्पलाइन (भारत)',
    number: '1091',
    description: '24-hour Women Safety & Transit Helpline (alt: 181)',
    description_hi: '24 घंटे महिला सुरक्षा एवं यात्री हेल्पलाइन (विकल्प: 181)',
    is_primary_sos: true,
  },
  {
    id: 'EC4',
    category: 'rail_security',
    service_name: 'Rail Madad & RPF Helpline',
    service_name_hi: 'रेल मदद और RPF सुरक्षा हेल्पलाइन',
    number: '139',
    description: 'Indian Railways & Station Security 24/7 Helpline',
    description_hi: 'भारतीय रेल और स्टेशन सुरक्षा 24/7 हेल्पलाइन',
    is_primary_sos: true,
  },
  {
    id: 'EC5',
    category: 'transit',
    service_name: 'Metro Rail 24x7 Helpline',
    service_name_hi: 'मेट्रो रेल 24x7 हेल्पलाइन',
    number: '155370',
    description: 'DMRC / Metro Control Room, Accessibility & Lost Property',
    description_hi: 'मेट्रो नियंत्रण कक्ष, सुगम्यता सहायता और खोया-पाया',
    is_primary_sos: false,
  },
];

export const initialLostAndFound: LostFoundItem[] = [
  {
    id: 'LF1',
    status: 'Found',
    item_name: 'Delhi Metro NCMC Smart Card & Blue Pouch',
    location: 'Yellow Line Metro • Rajiv Chowk (CP)',
    date: '2026-12-08',
    contact_info: 'Kashmere Gate Lost & Found (155370)',
  },
  {
    id: 'LF2',
    status: 'Lost',
    item_name: 'Black Leather Laptop Backpack',
    location: 'DTC Bus 522 • AIIMS & Safdarjung',
    date: '2026-12-07',
    contact_info: 'commuter.help@citytransit.in',
  },
  {
    id: 'LF3',
    status: 'Found',
    item_name: 'Silver Tiffin & Folding Umbrella',
    location: 'Mumbai Western Local • Dadar TT',
    date: '2026-12-06',
    contact_info: 'Rail Madad Desk (139)',
  },
];

export interface TransitDatabase {
  stops: StopRecord[];
  routes: RouteRecord[];
  route_stops: RouteStopRecord[];
  departures: DepartureRecord[];
  favourites: FavouriteRecord[];
  emergency_contacts: EmergencyContactRecord[];
}

export const INITIAL_TRANSIT_DATA: TransitDatabase = {
  stops,
  routes,
  route_stops,
  departures,
  favourites,
  emergency_contacts,
};

export function timeToMinutes(time24: string): number {
  const [hh, mm] = time24.split(':').map(Number);
  return hh * 60 + mm;
}

export function addMinutesToTime24(time24: string, offsetMinutes: number): string {
  const total = (timeToMinutes(time24) + offsetMinutes) % (24 * 60);
  const hh = Math.floor(total / 60);
  const mm = total % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function formatTime12h(time24: string): string {
  const [hh, mm] = time24.split(':').map(Number);
  const period = hh >= 12 ? 'PM' : 'AM';
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${hour12}:${String(mm).padStart(2, '0')} ${period}`;
}

export function calculateFareForRider(route: RouteRecord, riderType: RiderType): number {
  if (riderType === 'student') return route.student_fare;
  if (riderType === 'senior') return route.senior_fare;
  return route.standard_fare;
}

export interface DirectRouteMatch {
  route: RouteRecord;
  originStop: StopRecord;
  destinationStop: StopRecord;
  originRouteStop: RouteStopRecord;
  destinationRouteStop: RouteStopRecord;
  intermediateStopCount: number;
  travelMinutes: number;
  departures: Array<{
    id: string;
    routeOriginTime24: string;
    stopDepartureTime24: string;
    stopArrivalTime24: string;
    crowd_level: CrowdLevel;
  }>;
}

export function findDirectRoutes(
  data: TransitDatabase,
  originStopId: string,
  destinationStopId: string,
  dayType: DayType
): DirectRouteMatch[] {
  if (!originStopId || !destinationStopId || originStopId === destinationStopId) {
    return [];
  }

  const originStop = data.stops.find((s) => s.id === originStopId);
  const destinationStop = data.stops.find((s) => s.id === destinationStopId);
  if (!originStop || !destinationStop) return [];

  const isWeekday = dayType === 'weekday';
  const matches: DirectRouteMatch[] = [];

  for (const route of data.routes) {
    const stopsOnRoute = data.route_stops
      .filter((rs) => rs.route_id === route.id)
      .sort((a, b) => a.sequence - b.sequence);

    const originRs = stopsOnRoute.find((rs) => rs.stop_id === originStopId);
    const destRs = stopsOnRoute.find((rs) => rs.stop_id === destinationStopId);

    if (originRs && destRs && originRs.sequence < destRs.sequence) {
      const routeDeps = data.departures
        .filter((d) => d.route_id === route.id && d.weekday === isWeekday)
        .sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time))
        .map((d) => ({
          id: d.id,
          routeOriginTime24: d.time,
          stopDepartureTime24: addMinutesToTime24(d.time, originRs.offset_minutes),
          stopArrivalTime24: addMinutesToTime24(d.time, destRs.offset_minutes),
          crowd_level: d.crowd_level,
        }));

      matches.push({
        route,
        originStop,
        destinationStop,
        originRouteStop: originRs,
        destinationRouteStop: destRs,
        intermediateStopCount: destRs.sequence - originRs.sequence,
        travelMinutes: destRs.offset_minutes - originRs.offset_minutes,
        departures: routeDeps,
      });
    }
  }

  return matches;
}

export function getOrderedRouteStops(
  data: TransitDatabase,
  routeId: string
): Array<RouteStopRecord & { stop: StopRecord }> {
  return data.route_stops
    .filter((rs) => rs.route_id === routeId)
    .sort((a, b) => a.sequence - b.sequence)
    .map((rs) => ({
      ...rs,
      stop: data.stops.find((s) => s.id === rs.stop_id)!,
    }))
    .filter((item) => Boolean(item.stop));
}

export function getRouteTerminals(
  data: TransitDatabase,
  routeId: string
): {
  startStop?: StopRecord;
  endStop?: StopRecord;
  stopCount: number;
  durationMinutes: number;
} {
  const ordered = getOrderedRouteStops(data, routeId);
  if (ordered.length === 0) {
    return { stopCount: 0, durationMinutes: 0 };
  }
  return {
    startStop: ordered[0].stop,
    endStop: ordered[ordered.length - 1].stop,
    stopCount: ordered.length,
    durationMinutes: ordered[ordered.length - 1].offset_minutes,
  };
}
