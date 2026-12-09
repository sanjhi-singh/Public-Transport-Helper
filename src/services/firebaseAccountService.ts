import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  reauthenticateWithCredential,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  OperationType,
  auth,
  buildFirestoreErrorInfo,
  db,
  handleFirestoreError,
  storage,
} from '../firebase';
import {
  sanitizeDisplayImageUrl,
  type AccountUserProfile,
  type BookingItem,
  type BookingLifecycleStatus,
  type TravelHistoryItem,
} from '../types/account';

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim()) {
    return val;
  }
  return new Date().toISOString();
}

function resolveDayMetadata(dateStr: string): {
  day_of_week: string;
  is_weekend: boolean;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    return { day_of_week: '', is_weekend: false };
  }
  const dt = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  );
  const days = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ];
  const day = dt.getUTCDay();
  return {
    day_of_week: days[day] || '',
    is_weekend: day === 0 || day === 6,
  };
}

function createSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
}

function mapUserDocToProfile(
  fbUser: FirebaseUser,
  data: Record<string, unknown>
): AccountUserProfile {
  const uid = String(data.uid || fbUser.uid);
  const fullName = String(
    data.full_name || fbUser.displayName || fbUser.email?.split('@')[0] || 'Commuter'
  ).slice(0, 120);
  const lang = data.preferred_language === 'hi' ? 'hi' : 'en';
  const savedRoutes = Array.isArray(data.saved_route_ids)
    ? data.saved_route_ids
        .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        .slice(0, 50)
    : [];

  return {
    uid,
    user_id: uid,
    id: uid,
    full_name: fullName,
    name: fullName,
    email: String(data.email || fbUser.email || ''),
    emailVerified: fbUser.emailVerified,
    phone_number: String(data.phone_number || ''),
    country: String(data.country || 'India'),
    state: String(data.state || ''),
    city: String(data.city || ''),
    address: String(data.address || ''),
    postal_code: String(data.postal_code || ''),
    date_of_birth: String(data.date_of_birth || ''),
    profile_photo_url: String(data.profile_photo_url || fbUser.photoURL || ''),
    preferred_language: lang,
    high_contrast_mode: Boolean(data.high_contrast_mode),
    saved_route_ids: savedRoutes,
    created_at: timestampToIso(data.created_at),
    updated_at: timestampToIso(data.updated_at),
  };
}

function mapTripDoc(docId: string, data: Record<string, unknown>): TravelHistoryItem {
  const imagesRaw = Array.isArray(data.images) ? data.images : [];
  const images = imagesRaw
    .filter((u): u is string => typeof u === 'string' && sanitizeDisplayImageUrl(u) !== '')
    .slice(0, 4);

  return {
    trip_id: String(data.trip_id || docId),
    uid: String(data.uid || ''),
    destination: String(data.destination || ''),
    starting_location: String(data.starting_location || ''),
    departure_date: String(data.departure_date || ''),
    return_date: String(data.return_date || ''),
    number_of_travellers: Number(data.number_of_travellers || 1),
    travel_category: String(data.travel_category || 'Campus Commute'),
    booking_id: typeof data.booking_id === 'string' && data.booking_id ? data.booking_id : null,
    booking_status:
      data.booking_status === 'Completed' || data.booking_status === 'Cancelled'
        ? data.booking_status
        : 'Upcoming',
    trip_description: String(data.trip_description || ''),
    images,
    trip_source: data.trip_source === 'Booking' ? 'Booking' : 'Manual',
    day_of_week: String(data.day_of_week || ''),
    is_weekend: Boolean(data.is_weekend),
    created_at: timestampToIso(data.created_at),
    updated_at: timestampToIso(data.updated_at),
  };
}

function mapBookingDoc(docId: string, data: Record<string, unknown>): BookingItem {
  return {
    booking_id: String(data.booking_id || docId),
    uid: String(data.uid || ''),
    destination: String(data.destination || ''),
    starting_location: String(data.starting_location || ''),
    travel_date: String(data.travel_date || ''),
    return_date: String(data.return_date || ''),
    number_of_travellers: Number(data.number_of_travellers || 1),
    travel_category: String(data.travel_category || 'City Bus'),
    fare_amount: Number(data.fare_amount || 0),
    payment_status:
      data.payment_status === 'Pending' || data.payment_status === 'Refunded'
        ? data.payment_status
        : 'Paid',
    booking_status:
      data.booking_status === 'Completed' || data.booking_status === 'Cancelled'
        ? data.booking_status
        : 'Confirmed',
    linked_trip_id: String(data.linked_trip_id || ''),
    created_at: timestampToIso(data.created_at),
    updated_at: timestampToIso(data.updated_at),
  };
}

export async function ensureUserProfileDoc(
  fbUser: FirebaseUser,
  defaults?: {
    fullName?: string;
    phoneNumber?: string;
    preferredLanguage?: 'en' | 'hi';
    highContrastMode?: boolean;
  }
): Promise<AccountUserProfile> {
  const userPath = `users/${fbUser.uid}`;
  const userRef = doc(db, 'users', fbUser.uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (snap.exists()) {
    return mapUserDocToProfile(fbUser, snap.data() as Record<string, unknown>);
  }

  const safeName = (
    defaults?.fullName ||
    fbUser.displayName ||
    fbUser.email?.split('@')[0] ||
    'Commuter'
  )
    .trim()
    .slice(0, 120);

  const initialPayload = {
    uid: fbUser.uid,
    full_name: safeName || 'Commuter',
    email: String(fbUser.email || '').trim().slice(0, 254),
    phone_number: String(defaults?.phoneNumber || '').trim().slice(0, 30),
    country: 'India',
    state: '',
    city: '',
    address: '',
    postal_code: '',
    date_of_birth: '',
    profile_photo_url: sanitizeDisplayImageUrl(fbUser.photoURL).slice(0, 1000),
    preferred_language: defaults?.preferredLanguage === 'hi' ? 'hi' : 'en',
    high_contrast_mode: Boolean(defaults?.highContrastMode),
    saved_route_ids: [] as string[],
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  };

  try {
    await setDoc(userRef, initialPayload);
    const createdSnap = await getDoc(userRef);
    if (createdSnap.exists()) {
      return mapUserDocToProfile(
        fbUser,
        createdSnap.data() as Record<string, unknown>
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  return mapUserDocToProfile(fbUser, initialPayload);
}

export async function fetchUserProfile(
  fbUser: FirebaseUser
): Promise<AccountUserProfile> {
  return ensureUserProfileDoc(fbUser);
}

export async function signUpWithFirebaseEmail(input: {
  fullName: string;
  email: string;
  password: string;
  phoneNumber: string;
  preferredLanguage: 'en' | 'hi';
  highContrastMode: boolean;
}): Promise<{ profile: AccountUserProfile; verificationEmailSent: boolean }> {
  const cred = await createUserWithEmailAndPassword(
    auth,
    input.email.trim().toLowerCase(),
    input.password
  );

  await updateProfile(cred.user, {
    displayName: input.fullName.trim().slice(0, 120),
  }).catch(() => {});

  let verificationEmailSent = false;
  try {
    await sendEmailVerification(cred.user);
    verificationEmailSent = true;
  } catch {
    verificationEmailSent = false;
  }

  const profile = await ensureUserProfileDoc(cred.user, {
    fullName: input.fullName.trim(),
    phoneNumber: input.phoneNumber.trim(),
    preferredLanguage: input.preferredLanguage,
    highContrastMode: input.highContrastMode,
  });

  return { profile, verificationEmailSent };
}

export async function signInWithFirebaseEmail(
  email: string,
  password: string,
  defaults?: { preferredLanguage?: 'en' | 'hi'; highContrastMode?: boolean }
): Promise<AccountUserProfile> {
  const cred = await signInWithEmailAndPassword(
    auth,
    email.trim().toLowerCase(),
    password
  );
  return ensureUserProfileDoc(cred.user, defaults);
}

export async function signInWithFirebaseGoogle(defaults?: {
  preferredLanguage?: 'en' | 'hi';
  highContrastMode?: boolean;
}): Promise<AccountUserProfile> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return ensureUserProfileDoc(cred.user, defaults);
}

export async function sendFirebasePasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

export async function resendFirebaseEmailVerification(): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('No active user session found.');
  }
  await sendEmailVerification(auth.currentUser);
}

export async function reloadFirebaseUserVerification(): Promise<boolean> {
  if (!auth.currentUser) return false;
  await reload(auth.currentUser);
  return Boolean(auth.currentUser?.emailVerified);
}

export async function changeFirebasePassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Please sign in again before changing your password.');
  }
  const hasPasswordProvider = user.providerData.some(
    (p) => p.providerId === 'password'
  );
  if (!hasPasswordProvider) {
    throw new Error(
      'Password changes apply to email/password accounts. Your account uses Google Sign-In.'
    );
  }
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function updateUserContactProfile(
  fbUser: FirebaseUser,
  updates: {
    full_name: string;
    phone_number: string;
    country: string;
    state: string;
    city: string;
    address: string;
    postal_code: string;
    date_of_birth: string;
    profile_photo_url: string;
  }
): Promise<AccountUserProfile> {
  const userPath = `users/${fbUser.uid}`;
  const userRef = doc(db, 'users', fbUser.uid);

  const sanitizedUrl = sanitizeDisplayImageUrl(updates.profile_photo_url);
  if (updates.profile_photo_url.trim() && !sanitizedUrl) {
    throw new Error('Profile photo URL must start with https:// or http://.');
  }

  const payload = {
    full_name: updates.full_name.trim().slice(0, 120),
    phone_number: updates.phone_number.trim().slice(0, 30),
    country: updates.country.trim().slice(0, 80),
    state: updates.state.trim().slice(0, 80),
    city: updates.city.trim().slice(0, 80),
    address: updates.address.trim().slice(0, 300),
    postal_code: updates.postal_code.trim().slice(0, 20),
    date_of_birth: updates.date_of_birth.trim().slice(0, 20),
    profile_photo_url: sanitizedUrl.slice(0, 1000),
    updated_at: serverTimestamp(),
  };

  try {
    await updateDoc(userRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  await updateProfile(fbUser, {
    displayName: payload.full_name,
    photoURL: payload.profile_photo_url || null,
  }).catch(() => {});

  return fetchUserProfile(fbUser);
}

export async function syncUserPreferencesToFirestore(
  fbUser: FirebaseUser,
  preferredLanguage: 'en' | 'hi',
  highContrastMode: boolean
): Promise<AccountUserProfile> {
  const userPath = `users/${fbUser.uid}`;
  const userRef = doc(db, 'users', fbUser.uid);
  try {
    await updateDoc(userRef, {
      preferred_language: preferredLanguage,
      high_contrast_mode: highContrastMode,
      updated_at: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
  return fetchUserProfile(fbUser);
}

export async function syncSavedRoutesToFirestore(
  uid: string,
  routeIds: string[]
): Promise<void> {
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  const cleanIds = Array.from(
    new Set(
      routeIds
        .filter((id) => typeof id === 'string' && id.trim().length > 0)
        .map((id) => id.trim().slice(0, 64))
    )
  ).slice(0, 50);

  try {
    await updateDoc(userRef, {
      saved_route_ids: cleanIds,
      updated_at: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function uploadProfileAvatarToFirebase(
  fbUser: FirebaseUser,
  file: File
): Promise<{ profile_photo_url: string; user: AccountUserProfile }> {
  const mimeToExt: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
  };
  const ext = mimeToExt[file.type];
  if (!ext) {
    throw new Error('Please choose a PNG, JPEG, or WEBP image.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Profile photo must be 2 MB or smaller.');
  }

  const storageRef = ref(storage, `avatars/${fbUser.uid}/avatar_${Date.now()}.${ext}`);
  await uploadBytes(storageRef, file, { contentType: file.type });
  const downloadUrl = await getDownloadURL(storageRef);

  const userPath = `users/${fbUser.uid}`;
  const userRef = doc(db, 'users', fbUser.uid);
  try {
    await updateDoc(userRef, {
      profile_photo_url: downloadUrl.slice(0, 1000),
      updated_at: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  await updateProfile(fbUser, { photoURL: downloadUrl }).catch(() => {});
  const freshUser = await fetchUserProfile(fbUser);
  return { profile_photo_url: downloadUrl, user: freshUser };
}

export function subscribeUserTravelHistory(
  uid: string,
  onData: (items: TravelHistoryItem[]) => void,
  onError: (msg: string) => void
): Unsubscribe {
  const path = 'travelHistory';
  const q = query(
    collection(db, path),
    where('uid', '==', uid),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((docSnap) =>
          mapTripDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
        )
        .sort((a, b) => {
          const dateCmp = b.departure_date.localeCompare(a.departure_date);
          if (dateCmp !== 0) return dateCmp;
          return b.created_at.localeCompare(a.created_at);
        });
      onData(items);
    },
    (error) => {
      const info = buildFirestoreErrorInfo(error, OperationType.LIST, path);
      console.error('Firestore Error: ', JSON.stringify(info));
      onError(info.error);
    }
  );
}

export function subscribeUserBookings(
  uid: string,
  onData: (items: BookingItem[]) => void,
  onError: (msg: string) => void
): Unsubscribe {
  const path = 'bookings';
  const q = query(collection(db, path), where('uid', '==', uid), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((docSnap) =>
          mapBookingDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
        )
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
      onData(items);
    },
    (error) => {
      const info = buildFirestoreErrorInfo(error, OperationType.LIST, path);
      console.error('Firestore Error: ', JSON.stringify(info));
      onError(info.error);
    }
  );
}

export async function createManualTravelHistory(
  uid: string,
  input: {
    destination: string;
    starting_location: string;
    departure_date: string;
    return_date: string;
    number_of_travellers: number;
    travel_category: string;
    booking_status: BookingLifecycleStatus;
    trip_description: string;
    images: string[];
  }
): Promise<TravelHistoryItem> {
  const tripId = createSafeId('trip');
  const docPath = `travelHistory/${tripId}`;
  const tripRef = doc(db, 'travelHistory', tripId);

  const safeImages = input.images
    .map((u) => sanitizeDisplayImageUrl(u))
    .filter((u) => Boolean(u))
    .slice(0, 4);

  const meta = resolveDayMetadata(input.departure_date);
  const payload = {
    trip_id: tripId,
    uid,
    destination: input.destination.trim().slice(0, 150),
    starting_location: input.starting_location.trim().slice(0, 150),
    departure_date: input.departure_date.trim(),
    return_date: input.return_date.trim(),
    number_of_travellers: Math.max(
      1,
      Math.min(50, Math.trunc(Number(input.number_of_travellers) || 1))
    ),
    travel_category: input.travel_category.trim().slice(0, 60),
    booking_id: null,
    booking_status: input.booking_status,
    trip_description: input.trip_description.trim().slice(0, 1000),
    images: safeImages,
    trip_source: 'Manual' as const,
    day_of_week: meta.day_of_week,
    is_weekend: meta.is_weekend,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  };

  try {
    await setDoc(tripRef, payload);
    const createdSnap = await getDoc(tripRef);
    if (createdSnap.exists()) {
      return mapTripDoc(tripId, createdSnap.data() as Record<string, unknown>);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }

  return mapTripDoc(tripId, payload);
}

export async function updateManualTravelHistory(
  tripId: string,
  input: {
    destination: string;
    starting_location: string;
    departure_date: string;
    return_date: string;
    number_of_travellers: number;
    travel_category: string;
    booking_status: BookingLifecycleStatus;
    trip_description: string;
    images: string[];
  }
): Promise<void> {
  const docPath = `travelHistory/${tripId}`;
  const tripRef = doc(db, 'travelHistory', tripId);
  const safeImages = input.images
    .map((u) => sanitizeDisplayImageUrl(u))
    .filter((u) => Boolean(u))
    .slice(0, 4);
  const meta = resolveDayMetadata(input.departure_date);

  try {
    await updateDoc(tripRef, {
      destination: input.destination.trim().slice(0, 150),
      starting_location: input.starting_location.trim().slice(0, 150),
      departure_date: input.departure_date.trim(),
      return_date: input.return_date.trim(),
      number_of_travellers: Math.max(
        1,
        Math.min(50, Math.trunc(Number(input.number_of_travellers) || 1))
      ),
      travel_category: input.travel_category.trim().slice(0, 60),
      booking_status: input.booking_status,
      trip_description: input.trip_description.trim().slice(0, 1000),
      images: safeImages,
      day_of_week: meta.day_of_week,
      is_weekend: meta.is_weekend,
      updated_at: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteManualTravelHistory(tripId: string): Promise<void> {
  const docPath = `travelHistory/${tripId}`;
  try {
    await deleteDoc(doc(db, 'travelHistory', tripId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

/**
 * Atomically creates a confirmed booking and its single linked travelHistory record
 * inside one Firestore writeBatch (prepared for booking checkout integration).
 */
export async function createConfirmedBookingWithHistorySync(
  uid: string,
  input: {
    starting_location: string;
    destination: string;
    travel_date: string;
    return_date: string;
    number_of_travellers: number;
    travel_category: string;
    fare_amount: number;
    trip_description?: string;
  }
): Promise<{ booking_id: string; trip_id: string }> {
  const bookingId = createSafeId('PTH_BK');
  const tripId = createSafeId('trip_bk');
  const bookingRef = doc(db, 'bookings', bookingId);
  const tripRef = doc(db, 'travelHistory', tripId);

  const existingBooking = await getDoc(bookingRef).catch(() => null);
  if (existingBooking?.exists()) {
    throw new Error('Booking ID already exists. Please retry.');
  }

  const travellers = Math.max(
    1,
    Math.min(50, Math.trunc(Number(input.number_of_travellers) || 1))
  );
  const meta = resolveDayMetadata(input.travel_date);
  const desc = (
    input.trip_description ||
    `Confirmed ${input.travel_category} booking from ${input.starting_location} to ${input.destination}.`
  )
    .trim()
    .slice(0, 1000);

  const batch = writeBatch(db);
  batch.set(bookingRef, {
    booking_id: bookingId,
    uid,
    destination: input.destination.trim().slice(0, 150),
    starting_location: input.starting_location.trim().slice(0, 150),
    travel_date: input.travel_date.trim(),
    return_date: input.return_date.trim(),
    number_of_travellers: travellers,
    travel_category: input.travel_category.trim().slice(0, 60),
    fare_amount: Math.max(0, Number(input.fare_amount) || 0),
    payment_status: 'Paid',
    booking_status: 'Confirmed',
    linked_trip_id: tripId,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  });

  batch.set(tripRef, {
    trip_id: tripId,
    uid,
    destination: input.destination.trim().slice(0, 150),
    starting_location: input.starting_location.trim().slice(0, 150),
    departure_date: input.travel_date.trim(),
    return_date: input.return_date.trim(),
    number_of_travellers: travellers,
    travel_category: input.travel_category.trim().slice(0, 60),
    booking_id: bookingId,
    booking_status: 'Upcoming',
    trip_description: desc,
    images: [],
    trip_source: 'Booking',
    day_of_week: meta.day_of_week,
    is_weekend: meta.is_weekend,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bookings/${bookingId}`);
  }

  return { booking_id: bookingId, trip_id: tripId };
}

export async function cancelBookingWithHistorySync(
  booking: BookingItem
): Promise<void> {
  if (booking.booking_status === 'Cancelled') return;
  const bookingRef = doc(db, 'bookings', booking.booking_id);
  const tripRef = doc(db, 'travelHistory', booking.linked_trip_id);

  const nextPaymentStatus =
    booking.payment_status === 'Paid' ? 'Refunded' : booking.payment_status;

  const batch = writeBatch(db);
  batch.update(bookingRef, {
    booking_status: 'Cancelled',
    payment_status: nextPaymentStatus,
    updated_at: serverTimestamp(),
  });
  batch.update(tripRef, {
    booking_status: 'Cancelled',
    updated_at: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `bookings/${booking.booking_id}`
    );
  }
}
