import { useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  AlertCircle,
  Calendar,
  Camera,
  CheckCircle2,
  Compass,
  Edit3,
  Eye,
  KeyRound,
  Loader2,
  LogOut,
  MailCheck,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Ticket,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import type { Language, TranslationDict } from '../data/translations';
import { formatFirebaseErrorMessage } from '../firebase';
import {
  cancelBookingWithHistorySync,
  changeFirebasePassword,
  createConfirmedBookingWithHistorySync,
  createManualTravelHistory,
  deleteManualTravelHistory,
  reloadFirebaseUserVerification,
  resendFirebaseEmailVerification,
  subscribeUserBookings,
  subscribeUserTravelHistory,
  syncUserPreferencesToFirestore,
  updateManualTravelHistory,
  updateUserContactProfile,
  uploadProfileAvatarToFirebase,
} from '../services/firebaseAccountService';
import {
  sanitizeDisplayImageUrl,
  type AccountUserProfile,
  type BookingItem,
  type BookingLifecycleStatus,
  type TravelHistoryItem,
} from '../types/account';

export type AccountTab =
  | 'profile'
  | 'contact'
  | 'history'
  | 'bookings'
  | 'settings';

interface MyAccountViewProps {
  user: AccountUserProfile;
  firebaseUser: FirebaseUser;
  savedRoutesCount: number;
  language: Language;
  themeMode: 'standard' | 'bw';
  t: TranslationDict;
  onUserUpdated: (updated: AccountUserProfile) => void;
  onChangeLanguage: (lang: Language) => void;
  onChangeTheme: (theme: 'standard' | 'bw') => void;
  onSignOut: () => void;
  onShowToast: (msg: string) => void;
  onPlanJourney: () => void;
}

const TRAVEL_CATEGORIES = [
  'Campus Commute',
  'City Bus',
  'Local/Outstation Train',
  'Metro Rail',
  'Leisure/Holiday',
];

export function MyAccountView({
  user,
  firebaseUser,
  savedRoutesCount,
  language,
  themeMode,
  t,
  onUserUpdated,
  onChangeLanguage,
  onChangeTheme,
  onSignOut,
  onShowToast,
  onPlanJourney,
}: MyAccountViewProps) {
  const [activeTab, setActiveTab] = useState<AccountTab>('profile');

  // Real-time Firestore collections
  const [trips, setTrips] = useState<TravelHistoryItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loadingTrips, setLoadingTrips] = useState<boolean>(true);
  const [loadingBookings, setLoadingBookings] = useState<boolean>(true);
  const [dataError, setDataError] = useState<string | null>(null);

  // Email verification banner state
  const [sendingVerification, setSendingVerification] = useState(false);
  const [checkingVerification, setCheckingVerification] = useState(false);

  // Contact Details form state
  const [isEditingContact, setIsEditingContact] = useState<boolean>(false);
  const [savingContact, setSavingContact] = useState<boolean>(false);
  const [uploadingPhoto, setUploadingPhoto] = useState<boolean>(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactForm, setContactForm] = useState({
    full_name: user.full_name,
    phone_number: user.phone_number || '',
    country: user.country || 'India',
    state: user.state || '',
    city: user.city || '',
    address: user.address || '',
    postal_code: user.postal_code || '',
    date_of_birth: user.date_of_birth || '',
    profile_photo_url: user.profile_photo_url || '',
  });
  const [localPhotoPreview, setLocalPhotoPreview] = useState<string>('');

  // Travel History filter & modal states
  const [searchKeyword, setSearchKeyword] = useState('');
  const [destFilter, setDestFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BookingLifecycleStatus>('all');
  const [quickFilter, setQuickFilter] = useState<
    'all' | 'Upcoming' | 'Completed' | 'Cancelled' | 'Manual'
  >('all');

  const [tripModalMode, setTripModalMode] = useState<'closed' | 'add' | 'edit'>('closed');
  const [editingTripId, setEditingTripId] = useState<string | null>(null);
  const [tripFormError, setTripFormError] = useState<string | null>(null);
  const [savingTrip, setSavingTrip] = useState(false);
  const [deletingTripId, setDeletingTripId] = useState<string | null>(null);
  const [tripForm, setTripForm] = useState({
    destination: '',
    starting_location: '',
    departure_date: '2026-12-12',
    return_date: '',
    number_of_travellers: 1,
    travel_category: 'Campus Commute',
    booking_status: 'Upcoming' as BookingLifecycleStatus,
    trip_description: '',
    image_url: '',
  });
  const [viewingTrip, setViewingTrip] = useState<TravelHistoryItem | null>(null);

  // Bookings modal & cancellation states
  const [isNewBookingOpen, setIsNewBookingOpen] = useState(false);
  const [bookingFormError, setBookingFormError] = useState<string | null>(null);
  const [savingBooking, setSavingBooking] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [viewingBooking, setViewingBooking] = useState<BookingItem | null>(null);
  const [bookingForm, setBookingForm] = useState({
    starting_location: 'Kashmere Gate ISBT',
    destination: 'IGI Airport Terminal 3',
    travel_date: '2026-12-14',
    return_date: '',
    number_of_travellers: 1,
    travel_category: 'City Bus',
    fare_amount: 60,
    trip_description: '',
  });

  // Account Settings password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadingData = loadingTrips || loadingBookings;

  useEffect(() => {
    setLoadingTrips(true);
    setLoadingBookings(true);
    setDataError(null);

    const unsubTrips = subscribeUserTravelHistory(
      user.uid,
      (items) => {
        setTrips(items);
        setLoadingTrips(false);
      },
      (errMsg) => {
        setDataError(errMsg);
        setLoadingTrips(false);
      }
    );

    const unsubBookings = subscribeUserBookings(
      user.uid,
      (items) => {
        setBookings(items);
        setLoadingBookings(false);
      },
      (errMsg) => {
        setDataError(errMsg);
        setLoadingBookings(false);
      }
    );

    return () => {
      unsubTrips();
      unsubBookings();
    };
  }, [user.uid]);

  useEffect(() => {
    if (!isEditingContact) {
      setContactForm({
        full_name: user.full_name,
        phone_number: user.phone_number || '',
        country: user.country || 'India',
        state: user.state || '',
        city: user.city || '',
        address: user.address || '',
        postal_code: user.postal_code || '',
        date_of_birth: user.date_of_birth || '',
        profile_photo_url: user.profile_photo_url || '',
      });
      setLocalPhotoPreview('');
    }
  }, [user, isEditingContact]);

  const avatarSrc = useMemo(() => {
    if (localPhotoPreview) return localPhotoPreview;
    return sanitizeDisplayImageUrl(user.profile_photo_url);
  }, [localPhotoPreview, user.profile_photo_url]);

  const upcomingBookingsCount = useMemo(
    () => bookings.filter((b) => b.booking_status === 'Confirmed').length,
    [bookings]
  );

  const filteredTrips = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();
    const destKw = destFilter.trim().toLowerCase();
    return trips.filter((trip) => {
      if (quickFilter === 'Manual' && trip.trip_source !== 'Manual') return false;
      if (
        (quickFilter === 'Upcoming' ||
          quickFilter === 'Completed' ||
          quickFilter === 'Cancelled') &&
        trip.booking_status !== quickFilter
      ) {
        return false;
      }
      if (statusFilter !== 'all' && trip.booking_status !== statusFilter) return false;
      if (dateFilter && trip.departure_date !== dateFilter) return false;
      if (destKw && !trip.destination.toLowerCase().includes(destKw)) return false;
      if (kw) {
        const hay = `${trip.destination} ${trip.starting_location} ${trip.travel_category} ${trip.trip_description} ${trip.booking_id || ''}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [trips, searchKeyword, destFilter, dateFilter, statusFilter, quickFilter]);

  const handleResendVerification = async () => {
    setSendingVerification(true);
    try {
      await resendFirebaseEmailVerification();
      onShowToast('Verification link sent to your email.');
    } catch (err) {
      onShowToast(
        formatFirebaseErrorMessage(err, 'Unable to send verification email right now.')
      );
    } finally {
      setSendingVerification(false);
    }
  };

  const handleRefreshVerification = async () => {
    setCheckingVerification(true);
    try {
      const verified = await reloadFirebaseUserVerification();
      onUserUpdated({ ...user, emailVerified: verified });
      onShowToast(
        verified
          ? 'Email address verified!'
          : 'Email not verified yet. Please click the link in your inbox.'
      );
    } catch (err) {
      onShowToast(formatFirebaseErrorMessage(err, 'Could not refresh status.'));
    } finally {
      setCheckingVerification(false);
    }
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setContactError('Please choose a PNG, JPEG, or WEBP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setContactError('Profile photo must be 2 MB or smaller.');
      return;
    }

    setContactError(null);
    const previewUrl = URL.createObjectURL(file);
    setLocalPhotoPreview(previewUrl);
    setUploadingPhoto(true);
    try {
      const res = await uploadProfileAvatarToFirebase(firebaseUser, file);
      onUserUpdated(res.user);
      setContactForm((prev) => ({
        ...prev,
        profile_photo_url: res.profile_photo_url,
      }));
      setLocalPhotoPreview('');
      onShowToast(t.accountPhotoUpdatedToast);
    } catch (err) {
      setLocalPhotoPreview('');
      setContactError(
        formatFirebaseErrorMessage(err, 'Failed to upload profile photo.')
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);

    if (contactForm.full_name.trim().length < 2) {
      setContactError('Full name must be at least 2 characters.');
      return;
    }
    if (
      contactForm.phone_number.trim() &&
      !/^[0-9+\-\s()]{7,30}$/.test(contactForm.phone_number.trim())
    ) {
      setContactError('Please enter a valid mobile number (7–30 digits).');
      return;
    }
    if (
      contactForm.postal_code.trim() &&
      !/^[a-zA-Z0-9\-\s]{3,20}$/.test(contactForm.postal_code.trim())
    ) {
      setContactError('Please enter a valid postal code.');
      return;
    }

    setSavingContact(true);
    try {
      const updated = await updateUserContactProfile(firebaseUser, {
        full_name: contactForm.full_name.trim(),
        phone_number: contactForm.phone_number.trim(),
        country: contactForm.country.trim(),
        state: contactForm.state.trim(),
        city: contactForm.city.trim(),
        address: contactForm.address.trim(),
        postal_code: contactForm.postal_code.trim(),
        date_of_birth: contactForm.date_of_birth.trim(),
        profile_photo_url: contactForm.profile_photo_url.trim(),
      });
      onUserUpdated(updated);
      setIsEditingContact(false);
      onShowToast(t.accountProfileSavedToast);
    } catch (err) {
      setContactError(
        formatFirebaseErrorMessage(err, 'Unable to save contact details.')
      );
    } finally {
      setSavingContact(false);
    }
  };

  const handleCancelContactEdit = () => {
    setIsEditingContact(false);
    setContactError(null);
    setLocalPhotoPreview('');
    setContactForm({
      full_name: user.full_name,
      phone_number: user.phone_number || '',
      country: user.country || 'India',
      state: user.state || '',
      city: user.city || '',
      address: user.address || '',
      postal_code: user.postal_code || '',
      date_of_birth: user.date_of_birth || '',
      profile_photo_url: user.profile_photo_url || '',
    });
  };

  const openAddTripModal = () => {
    setTripFormError(null);
    setEditingTripId(null);
    setTripForm({
      destination: '',
      starting_location: '',
      departure_date: '2026-12-12',
      return_date: '',
      number_of_travellers: 1,
      travel_category: 'Campus Commute',
      booking_status: 'Upcoming',
      trip_description: '',
      image_url: '',
    });
    setTripModalMode('add');
  };

  const openEditTripModal = (trip: TravelHistoryItem) => {
    if (trip.trip_source !== 'Manual') return;
    setTripFormError(null);
    setEditingTripId(trip.trip_id);
    setTripForm({
      destination: trip.destination,
      starting_location: trip.starting_location,
      departure_date: trip.departure_date,
      return_date: trip.return_date || '',
      number_of_travellers: trip.number_of_travellers,
      travel_category: trip.travel_category,
      booking_status: trip.booking_status,
      trip_description: trip.trip_description || '',
      image_url: trip.images[0] || '',
    });
    setTripModalMode('edit');
  };

  const handleSaveTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    setTripFormError(null);
    if (
      tripForm.destination.trim().length < 2 ||
      tripForm.starting_location.trim().length < 2
    ) {
      setTripFormError('Starting location and destination are required.');
      return;
    }
    if (
      tripForm.image_url.trim() &&
      !sanitizeDisplayImageUrl(tripForm.image_url.trim())
    ) {
      setTripFormError('Image URL must start with https:// or http://.');
      return;
    }

    setSavingTrip(true);
    try {
      const payload = {
        destination: tripForm.destination.trim(),
        starting_location: tripForm.starting_location.trim(),
        departure_date: tripForm.departure_date,
        return_date: tripForm.return_date.trim(),
        number_of_travellers: Number(tripForm.number_of_travellers) || 1,
        travel_category: tripForm.travel_category,
        booking_status: tripForm.booking_status,
        trip_description: tripForm.trip_description.trim(),
        images: tripForm.image_url.trim() ? [tripForm.image_url.trim()] : [],
      };

      if (tripModalMode === 'add') {
        await createManualTravelHistory(user.uid, payload);
        onShowToast(t.accountTripAddedToast);
      } else if (tripModalMode === 'edit' && editingTripId !== null) {
        await updateManualTravelHistory(editingTripId, payload);
        onShowToast(t.accountTripUpdatedToast);
      }
      setTripModalMode('closed');
    } catch (err) {
      setTripFormError(
        formatFirebaseErrorMessage(err, 'Unable to save trip to Firestore.')
      );
    } finally {
      setSavingTrip(false);
    }
  };

  const handleDeleteManualTrip = async (trip: TravelHistoryItem) => {
    if (trip.trip_source !== 'Manual') return;
    setDeletingTripId(trip.trip_id);
    try {
      await deleteManualTravelHistory(trip.trip_id);
      onShowToast(t.accountTripDeletedToast);
    } catch (err) {
      onShowToast(
        formatFirebaseErrorMessage(err, 'Unable to delete trip from Firestore.')
      );
    } finally {
      setDeletingTripId(null);
    }
  };

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingFormError(null);
    if (
      bookingForm.starting_location.trim().length < 2 ||
      bookingForm.destination.trim().length < 2
    ) {
      setBookingFormError('Starting location and destination are required.');
      return;
    }

    setSavingBooking(true);
    try {
      await createConfirmedBookingWithHistorySync(user.uid, {
        starting_location: bookingForm.starting_location.trim(),
        destination: bookingForm.destination.trim(),
        travel_date: bookingForm.travel_date,
        return_date: bookingForm.return_date.trim(),
        number_of_travellers: Number(bookingForm.number_of_travellers) || 1,
        travel_category: bookingForm.travel_category,
        fare_amount: Number(bookingForm.fare_amount) || 0,
        trip_description: bookingForm.trip_description.trim() || undefined,
      });
      setIsNewBookingOpen(false);
      onShowToast(t.accountBookingCreatedToast);
    } catch (err) {
      setBookingFormError(
        formatFirebaseErrorMessage(err, 'Unable to confirm booking.')
      );
    } finally {
      setSavingBooking(false);
    }
  };

  const handleCancelBooking = async (booking: BookingItem) => {
    setCancellingId(booking.booking_id);
    try {
      await cancelBookingWithHistorySync(booking);
      if (viewingBooking?.booking_id === booking.booking_id) {
        setViewingBooking({
          ...booking,
          booking_status: 'Cancelled',
          payment_status:
            booking.payment_status === 'Paid' ? 'Refunded' : booking.payment_status,
        });
      }
      onShowToast(t.accountBookingCancelledToast);
    } catch (err) {
      onShowToast(
        formatFirebaseErrorMessage(err, 'Unable to cancel booking.')
      );
    } finally {
      setCancellingId(null);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMessage(null);
    if (newPassword.length < 6) {
      setPasswordMessage({
        type: 'error',
        text: 'New password must be at least 6 characters.',
      });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordMessage({
        type: 'error',
        text: 'New passwords do not match.',
      });
      return;
    }
    setSavingPassword(true);
    try {
      await changeFirebasePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordMessage({
        type: 'success',
        text: 'Password updated successfully.',
      });
      onShowToast('Password updated.');
    } catch (err) {
      setPasswordMessage({
        type: 'error',
        text: formatFirebaseErrorMessage(err, 'Unable to change password.'),
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSyncPreferences = async (
    nextLang: Language,
    nextTheme: 'standard' | 'bw'
  ) => {
    onChangeLanguage(nextLang);
    onChangeTheme(nextTheme);
    try {
      const updated = await syncUserPreferencesToFirestore(
        firebaseUser,
        nextLang,
        nextTheme === 'bw'
      );
      onUserUpdated(updated);
      onShowToast('Preferences synced to Cloud Firestore.');
    } catch (err) {
      onShowToast(
        formatFirebaseErrorMessage(err, 'Preferences updated locally.')
      );
    }
  };

  const sidebarTabs: Array<{
    id: AccountTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'profile', label: t.accountTabProfile, icon: User },
    { id: 'contact', label: t.accountTabContact, icon: MapPin },
    { id: 'history', label: t.accountTabHistory, icon: Compass },
    { id: 'bookings', label: t.accountTabBookings, icon: Ticket },
    { id: 'settings', label: t.accountTabSettings, icon: Settings },
  ];

  const formatStatusTone = (status: string) => {
    if (status === 'Cancelled') return 'text-red-700 bw:text-white';
    if (status === 'Completed' || status === 'Confirmed' || status === 'Paid') {
      return 'text-emerald-700 bw:text-white';
    }
    return 'text-blue-800 bw:text-white';
  };

  return (
    <div id="my-account" className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 bw:border-neutral-800">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 bw:text-white">
            {t.myAccountTitle}
          </h1>
          <p className="text-sm text-slate-600 bw:text-neutral-300 mt-1">
            {t.myAccountSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onPlanJourney}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs font-semibold text-slate-800 bw:text-white hover:bg-slate-50"
          >
            {t.navPlan}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white bw:bg-white bw:text-black text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </div>

      {/* Email Verification Prompt when unverified */}
      {!user.emailVerified && (
        <div
          role="status"
          className="p-4 rounded-2xl border border-blue-200 bg-blue-50 text-blue-950 bw:bg-black bw:border-white bw:text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-start gap-2.5">
            <MailCheck className="w-4 h-4 shrink-0 mt-0.5 text-blue-800 bw:text-white" />
            <div>
              <p className="font-bold">Verify your email address</p>
              <p className="text-blue-900 bw:text-neutral-300 mt-0.5">
                Check <span className="font-mono">{user.email}</span> for your Firebase verification link to secure your account.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={sendingVerification}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-blue-900 text-white bw:bg-white bw:text-black font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {sendingVerification && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Resend Email</span>
            </button>
            <button
              type="button"
              onClick={handleRefreshVerification}
              disabled={checkingVerification}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-blue-300 bw:border-white bg-white bw:bg-black text-blue-900 bw:text-white font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${checkingVerification ? 'animate-spin' : ''}`}
              />
              <span>Refresh Status</span>
            </button>
          </div>
        </div>
      )}

      {dataError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl border border-red-200 bg-red-50 text-red-900 bw:bg-black bw:border-white bw:text-white text-xs font-medium flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{dataError}</span>
        </div>
      )}

      {/* Responsive Left Sidebar (Desktop) + Horizontal Scrollable Tabs (Mobile) */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <aside className="w-full lg:w-64 shrink-0">
          <nav
            aria-label="My Account navigation"
            className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0 bg-white bw:bg-black border border-slate-200 bw:border-white rounded-2xl p-2"
          >
            {sidebarTabs.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 transition-colors text-left ${
                    active
                      ? 'bg-blue-900 text-white bw:bg-white bw:text-black'
                      : 'text-slate-700 hover:bg-slate-100 bw:text-white bw:hover:bg-neutral-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="flex-1 w-full min-w-0">
          {/* TAB 1: MY PROFILE */}
          {activeTab === 'profile' && (
            <div className="bg-white bw:bg-black border border-slate-200 bw:border-white rounded-2xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 bw:border-neutral-800">
                <div className="flex items-center gap-4">
                  {avatarSrc ? (
                    <img
                      src={avatarSrc}
                      alt={user.full_name}
                      className="w-16 h-16 rounded-full object-cover border border-slate-300 bw:border-white shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-blue-900 text-white bw:bg-white bw:text-black flex items-center justify-center font-bold text-2xl shrink-0">
                      {user.full_name.charAt(0).toUpperCase() || 'U'}
                    </div>
                  )}
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-bold text-slate-900 bw:text-white truncate">
                        {user.full_name}
                      </h2>
                      {user.emailVerified && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bw:text-white">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Verified</span>
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-600 bw:text-neutral-300 truncate">
                      {user.email}
                    </p>
                    <p className="text-xs text-slate-500 bw:text-neutral-400">
                      {t.authMemberSince}:{' '}
                      <span className="font-mono tabular-nums">
                        {user.created_at.slice(0, 10)}
                      </span>
                      {user.city ? ` · ${user.city}` : ''}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('contact');
                    setIsEditingContact(true);
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white bw:bg-white bw:text-black text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{t.accountEditProfileBtn}</span>
                </button>
              </div>

              {/* Quick Stats */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className="p-4 rounded-xl border border-slate-200 bw:border-neutral-800 text-left hover:bg-slate-50 bw:hover:bg-neutral-950 transition-colors"
                >
                  <p className="text-xs text-slate-500 bw:text-neutral-300">
                    {t.accountStatTotalTrips}
                  </p>
                  <p className="text-2xl font-bold text-slate-900 bw:text-white font-mono tabular-nums mt-1">
                    {loadingData ? '—' : trips.length}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('bookings')}
                  className="p-4 rounded-xl border border-slate-200 bw:border-neutral-800 text-left hover:bg-slate-50 bw:hover:bg-neutral-950 transition-colors"
                >
                  <p className="text-xs text-slate-500 bw:text-neutral-300">
                    {t.accountStatUpcomingBookings}
                  </p>
                  <p className="text-2xl font-bold text-slate-900 bw:text-white font-mono tabular-nums mt-1">
                    {loadingData ? '—' : upcomingBookingsCount}
                  </p>
                </button>

                <div className="p-4 rounded-xl border border-slate-200 bw:border-neutral-800">
                  <p className="text-xs text-slate-500 bw:text-neutral-300">
                    {t.authSavedRoutesLabel}
                  </p>
                  <p className="text-2xl font-bold text-slate-900 bw:text-white font-mono tabular-nums mt-1">
                    {savedRoutesCount}
                  </p>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('history');
                    openAddTripModal();
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white bw:bg-white bw:text-black text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t.accountAddTripBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('bookings')}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bw:border-white text-xs font-semibold text-slate-800 bw:text-white hover:bg-slate-50 inline-flex items-center gap-1.5"
                >
                  <Ticket className="w-4 h-4" />
                  <span>{t.accountTabBookings}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: CONTACT DETAILS */}
          {activeTab === 'contact' && (
            <div className="bg-white bw:bg-black border border-slate-200 bw:border-white rounded-2xl p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 bw:border-neutral-800">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 bw:text-white">
                    {t.accountTabContact}
                  </h2>
                  <p className="text-xs text-slate-600 bw:text-neutral-300 mt-0.5">
                    Keep your profile photo, mobile number, and residential address synced in Cloud Firestore.
                  </p>
                </div>

                {!isEditingContact && (
                  <button
                    type="button"
                    onClick={() => setIsEditingContact(true)}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white bw:bg-white bw:text-black text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{t.accountEditProfileBtn}</span>
                  </button>
                )}
              </div>

              {/* Profile Photo Upload Block */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl border border-slate-200 bw:border-neutral-800">
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={user.full_name}
                    className="w-16 h-16 rounded-full object-cover border border-slate-300 bw:border-white shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-blue-900 text-white bw:bg-white bw:text-black flex items-center justify-center font-bold text-2xl shrink-0">
                    {user.full_name.charAt(0).toUpperCase() || 'U'}
                  </div>
                )}
                <div className="space-y-2 flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-800 bw:text-white">
                    Profile Photo
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-300 bw:border-white text-xs font-semibold text-slate-800 bw:text-white hover:bg-slate-50 cursor-pointer inline-flex items-center gap-1.5">
                      {uploadingPhoto ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Camera className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {uploadingPhoto ? 'Uploading...' : 'Upload Photo (PNG/JPG/WEBP)'}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handlePhotoFileChange}
                        className="sr-only"
                        disabled={uploadingPhoto}
                      />
                    </label>
                    {user.profile_photo_url && (
                      <span className="text-[11px] text-slate-500 bw:text-neutral-300 font-mono truncate max-w-xs">
                        {user.profile_photo_url}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {contactError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl border border-red-200 bg-red-50 text-red-800 bw:bg-black bw:border-white bw:text-white text-xs font-medium flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{contactError}</span>
                </div>
              )}

              <form onSubmit={handleSaveContact} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 bw:text-white mb-1">
                      {t.authNameLabel}
                    </label>
                    <input
                      type="text"
                      required
                      disabled={!isEditingContact}
                      value={contactForm.full_name}
                      onChange={(e) =>
                        setContactForm({ ...contactForm, full_name: e.target.value })
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-sm disabled:bg-slate-50 disabled:text-slate-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 bw:text-white mb-1">
                      {t.authEmailLabel}
                    </label>
                    <input
                      type="email"
                      disabled
                      value={user.email}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 bw:border-neutral-700 bg-slate-50 bw:bg-neutral-950 text-sm text-slate-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 bw:text-white mb-1">
                      {t.contactPhoneLabel}
                    </label>
                    <input
                      type="tel"
                      disabled={!isEditingContact}
                      value={contactForm.phone_number}
                      onChange={(e) =>
                        setContactForm({
                          ...contactForm,
                          phone_number: e.target.value,
                        })
                      }
                      placeholder="+91 98765 43210"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-sm disabled:bg-slate-50 disabled:text-slate-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 bw:text-white mb-1">
                      Date of Birth ({t.optionalLabel})
                    </label>
                    <input
                      type="date"
                      disabled={!isEditingContact}
                      value={contactForm.date_of_birth}
                      onChange={(e) =>
                        setContactForm({
                          ...contactForm,
                          date_of_birth: e.target.value,
                        })
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-sm disabled:bg-slate-50 disabled:text-slate-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 bw:text-white mb-1">
                      Country
                    </label>
                    <input
                      type="text"
                      disabled={!isEditingContact}
                      value={contactForm.country}
                      onChange={(e) =>
                        setContactForm({ ...contactForm, country: e.target.value })
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-sm disabled:bg-slate-50 disabled:text-slate-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 bw:text-white mb-1">
                      State
                    </label>
                    <input
                      type="text"
                      disabled={!isEditingContact}
                      value={contactForm.state}
                      onChange={(e) =>
                        setContactForm({ ...contactForm, state: e.target.value })
                      }
                      placeholder="e.g. Delhi, Karnataka, Maharashtra"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-sm disabled:bg-slate-50 disabled:text-slate-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 bw:text-white mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      disabled={!isEditingContact}
                      value={contactForm.city}
                      onChange={(e) =>
                        setContactForm({ ...contactForm, city: e.target.value })
                      }
                      placeholder="e.g. New Delhi"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-sm disabled:bg-slate-50 disabled:text-slate-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 bw:text-white mb-1">
                      Postal Code
                    </label>
                    <input
                      type="text"
                      disabled={!isEditingContact}
                      value={contactForm.postal_code}
                      onChange={(e) =>
                        setContactForm({
                          ...contactForm,
                          postal_code: e.target.value,
                        })
                      }
                      placeholder="e.g. 110006"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-sm disabled:bg-slate-50 disabled:text-slate-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 bw:text-white mb-1">
                    Complete Address
                  </label>
                  <input
                    type="text"
                    disabled={!isEditingContact}
                    value={contactForm.address}
                    onChange={(e) =>
                      setContactForm({ ...contactForm, address: e.target.value })
                    }
                    placeholder="House / Hostel / Street / Locality"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-sm disabled:bg-slate-50 disabled:text-slate-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 bw:text-white mb-1">
                    Profile Photo URL ({t.optionalLabel})
                  </label>
                  <input
                    type="text"
                    disabled={!isEditingContact}
                    value={contactForm.profile_photo_url}
                    onChange={(e) =>
                      setContactForm({
                        ...contactForm,
                        profile_photo_url: e.target.value,
                      })
                    }
                    placeholder="https://..."
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs font-mono disabled:bg-slate-50 disabled:text-slate-600"
                  />
                </div>

                {isEditingContact && (
                  <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={handleCancelContactEdit}
                      className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bw:border-white text-xs font-semibold text-slate-700 bw:text-white hover:bg-slate-50"
                    >
                      {t.cancel}
                    </button>
                    <button
                      type="submit"
                      disabled={savingContact}
                      className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white bw:bg-white bw:text-black text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-60"
                    >
                      {savingContact && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      )}
                      <span>{t.accountSaveChangesBtn}</span>
                    </button>
                  </div>
                )}
              </form>
            </div>
          )}

          {/* TAB 3: TRAVEL HISTORY */}
          {activeTab === 'history' && (
            <div className="bg-white bw:bg-black border border-slate-200 bw:border-white rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 bw:text-white">
                    {t.accountTabHistory}
                  </h2>
                  <p className="text-xs text-slate-600 bw:text-neutral-300 mt-0.5">
                    Real-time Cloud Firestore log of manually recorded trips and future confirmed bookings.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={openAddTripModal}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white bw:bg-white bw:text-black text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t.accountAddTripBtn}</span>
                </button>
              </div>

              {/* Quick Filter Tabs */}
              <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-100 bw:bg-black border border-slate-200 bw:border-white text-xs font-semibold">
                {(
                  [
                    { id: 'all', label: 'All Trips' },
                    { id: 'Upcoming', label: 'Upcoming Trips' },
                    { id: 'Completed', label: 'Completed Trips' },
                    { id: 'Cancelled', label: 'Cancelled Trips' },
                    { id: 'Manual', label: 'Manually Added Trips' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setQuickFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg transition-colors ${
                      quickFilter === tab.id
                        ? 'bg-blue-900 text-white bw:bg-white bw:text-black'
                        : 'text-slate-700 hover:text-slate-950 bw:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Search & Multi-Field Filter Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-4 relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchKeyword}
                    onChange={(e) => setSearchKeyword(e.target.value)}
                    placeholder="Search trips..."
                    className="w-full min-h-[38px] pl-8 pr-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                  />
                </div>
                <input
                  type="text"
                  value={destFilter}
                  onChange={(e) => setDestFilter(e.target.value)}
                  placeholder="Filter destination..."
                  className="sm:col-span-3 min-h-[38px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                />
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  aria-label="Filter by departure date"
                  className="sm:col-span-3 min-h-[38px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                />
                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(
                      e.target.value as 'all' | BookingLifecycleStatus
                    )
                  }
                  className="sm:col-span-2 min-h-[38px] px-2.5 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                >
                  <option value="all">All Status</option>
                  <option value="Upcoming">Upcoming</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>

              {/* Trip Cards or Empty State */}
              {loadingTrips ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading travel history from Firestore...</span>
                </div>
              ) : filteredTrips.length === 0 ? (
                <div className="py-12 px-4 text-center border border-dashed border-slate-300 bw:border-neutral-700 rounded-2xl space-y-3">
                  <svg
                    viewBox="0 0 120 72"
                    className="w-28 h-16 mx-auto text-slate-300 bw:text-neutral-600"
                    fill="none"
                    aria-hidden="true"
                  >
                    <rect
                      x="8"
                      y="18"
                      width="104"
                      height="38"
                      rx="8"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                    <path
                      d="M22 37h76M22 45h42"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <circle cx="32" cy="56" r="5" fill="currentColor" />
                    <circle cx="88" cy="56" r="5" fill="currentColor" />
                  </svg>
                  <p className="text-sm font-semibold text-slate-700 bw:text-white">
                    No matching trips found
                  </p>
                  <p className="text-xs text-slate-500 bw:text-neutral-300 max-w-sm mx-auto">
                    Add a manual journey record above to store your travel history in Firestore.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredTrips.map((trip) => {
                    const thumbUrl = sanitizeDisplayImageUrl(trip.images[0]);
                    return (
                      <article
                        key={trip.trip_id}
                        className="border border-slate-200 bw:border-white rounded-2xl overflow-hidden flex flex-col justify-between bg-white bw:bg-black"
                      >
                        {thumbUrl && (
                          <img
                            src={thumbUrl}
                            alt={trip.destination}
                            className="w-full h-32 object-cover border-b border-slate-200 bw:border-neutral-800"
                          />
                        )}
                        <div className="p-4 space-y-2.5 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-base font-bold text-slate-900 bw:text-white">
                              {trip.starting_location} → {trip.destination}
                            </h3>
                            <span
                              className={`text-xs font-bold shrink-0 ${formatStatusTone(
                                trip.booking_status
                              )}`}
                            >
                              {trip.booking_status}
                            </span>
                          </div>

                          <div className="text-xs text-slate-600 bw:text-neutral-300 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono tabular-nums">
                            <span>{trip.departure_date}</span>
                            {trip.return_date && (
                              <>
                                <span aria-hidden="true">→</span>
                                <span>{trip.return_date}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>
                              {trip.number_of_travellers}{' '}
                              {trip.number_of_travellers === 1
                                ? 'traveller'
                                : 'travellers'}
                            </span>
                          </div>

                          <div className="text-xs text-slate-500 bw:text-neutral-300 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="font-semibold text-slate-700 bw:text-white">
                              {trip.travel_category}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>Source: {trip.trip_source}</span>
                            {trip.trip_source === 'Booking' && trip.booking_id && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-blue-800 bw:text-white">
                                  {trip.booking_id}
                                </span>
                              </>
                            )}
                          </div>

                          {trip.trip_description && (
                            <p className="text-xs text-slate-600 bw:text-neutral-300 line-clamp-2">
                              {trip.trip_description}
                            </p>
                          )}
                        </div>

                        <div className="px-4 py-3 border-t border-slate-100 bw:border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => setViewingTrip(trip)}
                            className="font-semibold text-blue-800 hover:underline bw:text-white inline-flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Details</span>
                          </button>

                          {trip.trip_source === 'Manual' && (
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => openEditTripModal(trip)}
                                className="font-semibold text-slate-700 hover:text-slate-950 bw:text-white inline-flex items-center gap-1"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                disabled={deletingTripId === trip.trip_id}
                                onClick={() => handleDeleteManualTrip(trip)}
                                className="font-semibold text-red-600 hover:text-red-800 bw:text-white inline-flex items-center gap-1 disabled:opacity-60"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>
                                  {deletingTripId === trip.trip_id
                                    ? 'Deleting...'
                                    : 'Delete'}
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: MY BOOKINGS */}
          {activeTab === 'bookings' && (
            <div className="bg-white bw:bg-black border border-slate-200 bw:border-white rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 bw:text-white">
                    {t.accountTabBookings}
                  </h2>
                  <p className="text-xs text-slate-600 bw:text-neutral-300 mt-0.5">
                    Connected to the Firestore <span className="font-mono">bookings</span> collection. Confirmed bookings automatically sync into Travel History.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setBookingFormError(null);
                    setIsNewBookingOpen(true);
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white bw:bg-white bw:text-black text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t.accountNewBookingBtn}</span>
                </button>
              </div>

              {loadingBookings ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading bookings from Firestore...</span>
                </div>
              ) : bookings.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-slate-300 bw:border-neutral-700 rounded-2xl space-y-2">
                  <p className="text-sm font-semibold text-slate-700 bw:text-white">
                    No transit bookings recorded yet
                  </p>
                  <p className="text-xs text-slate-500 bw:text-neutral-300 max-w-md mx-auto">
                    Your Firestore bookings collection is ready. Any confirmed transit booking will appear here and sync to Travel History automatically.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 bw:divide-neutral-800 border border-slate-200 bw:border-neutral-800 rounded-2xl">
                  {bookings.map((b) => (
                    <div
                      key={b.booking_id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                          <span className="font-bold text-blue-900 bw:text-white">
                            {b.booking_id}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-bold ${formatStatusTone(b.booking_status)}`}>
                            {b.booking_status}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className={formatStatusTone(b.payment_status)}>
                            Payment: {b.payment_status}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-slate-900 bw:text-white">
                          {b.starting_location} → {b.destination}
                        </p>
                        <p className="text-xs text-slate-500 bw:text-neutral-300 font-mono tabular-nums">
                          Travel: {b.travel_date} · Booked: {b.created_at.slice(0, 10)} ·{' '}
                          {b.number_of_travellers} pax · ₹{b.fare_amount}
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setViewingBooking(b)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bw:border-white text-xs font-semibold text-slate-800 bw:text-white hover:bg-slate-50"
                        >
                          View Details
                        </button>
                        {b.booking_status !== 'Cancelled' && (
                          <button
                            type="button"
                            disabled={cancellingId === b.booking_id}
                            onClick={() => handleCancelBooking(b)}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white bw:bg-white bw:text-black text-xs font-semibold disabled:opacity-60"
                          >
                            {cancellingId === b.booking_id
                              ? 'Cancelling...'
                              : 'Cancel Booking'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: ACCOUNT SETTINGS */}
          {activeTab === 'settings' && (
            <div className="bg-white bw:bg-black border border-slate-200 bw:border-white rounded-2xl p-6 space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900 bw:text-white">
                  {t.accountTabSettings}
                </h2>
                <p className="text-xs text-slate-600 bw:text-neutral-300 mt-0.5">
                  Manage password security, theme accessibility, and language preferences synced with Firebase.
                </p>
              </div>

              {/* Language & Theme Sync */}
              <div className="p-4 rounded-xl border border-slate-200 bw:border-neutral-800 space-y-4">
                <p className="text-xs font-bold text-slate-800 bw:text-white">
                  Display &amp; Language Sync
                </p>
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-600 bw:text-neutral-300">
                      Language:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSyncPreferences('en', themeMode)}
                      className={`px-3 py-1.5 rounded-lg border font-semibold ${
                        language === 'en'
                          ? 'bg-blue-900 text-white border-blue-900 bw:bg-white bw:text-black'
                          : 'border-slate-300 text-slate-700 bw:text-white'
                      }`}
                    >
                      English (EN)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSyncPreferences('hi', themeMode)}
                      className={`px-3 py-1.5 rounded-lg border font-semibold ${
                        language === 'hi'
                          ? 'bg-blue-900 text-white border-blue-900 bw:bg-white bw:text-black'
                          : 'border-slate-300 text-slate-700 bw:text-white'
                      }`}
                    >
                      हिंदी (HI)
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-600 bw:text-neutral-300">
                      Contrast:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSyncPreferences(language, 'standard')}
                      className={`px-3 py-1.5 rounded-lg border font-semibold ${
                        themeMode === 'standard'
                          ? 'bg-blue-900 text-white border-blue-900 bw:bg-white bw:text-black'
                          : 'border-slate-300 text-slate-700 bw:text-white'
                      }`}
                    >
                      {t.themeStandard}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSyncPreferences(language, 'bw')}
                      className={`px-3 py-1.5 rounded-lg border font-semibold ${
                        themeMode === 'bw'
                          ? 'bg-blue-900 text-white border-blue-900 bw:bg-white bw:text-black'
                          : 'border-slate-300 text-slate-700 bw:text-white'
                      }`}
                    >
                      {t.themeBw}
                    </button>
                  </div>
                </div>
              </div>

              {/* Password Update Form */}
              <form
                onSubmit={handleChangePassword}
                className="p-4 rounded-xl border border-slate-200 bw:border-neutral-800 space-y-3 max-w-md"
              >
                <p className="text-xs font-bold text-slate-800 bw:text-white flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Change Account Password</span>
                </p>

                {passwordMessage && (
                  <div
                    className={`p-2.5 rounded-lg text-xs font-medium flex items-center gap-2 ${
                      passwordMessage.type === 'success'
                        ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                        : 'bg-red-50 text-red-800 border border-red-200'
                    }`}
                  >
                    {passwordMessage.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{passwordMessage.text}</span>
                  </div>
                )}

                <input
                  type="password"
                  required
                  minLength={6}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current Password"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New Password (min 6 chars)"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Confirm New Password"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                />
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white bw:bg-white bw:text-black text-xs font-semibold disabled:opacity-60"
                >
                  {savingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </form>

              <div className="pt-2 border-t border-slate-200 bw:border-neutral-800">
                <button
                  type="button"
                  onClick={onSignOut}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white bw:bg-white bw:text-black text-xs font-semibold inline-flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t.signOut}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal: Add / Edit Manual Trip */}
      {tripModalMode !== 'closed' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 bw:bg-black/85 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-white bw:bg-black border border-slate-200 bw:border-2 bw:border-white rounded-2xl overflow-hidden shadow-2xl">
            <div className="px-5 py-4 bg-blue-900 bw:bg-black text-white border-b border-slate-200 bw:border-white flex items-center justify-between">
              <h3 className="font-bold text-base">
                {tripModalMode === 'add' ? 'Add Manual Trip' : 'Edit Manual Trip'}
              </h3>
              <button
                type="button"
                onClick={() => setTripModalMode('closed')}
                className="p-1.5 rounded-lg hover:bg-blue-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={handleSaveTrip}
              className="p-5 space-y-3 max-h-[80vh] overflow-y-auto text-xs"
            >
              {tripFormError && (
                <p className="p-2.5 rounded-lg bg-red-50 text-red-800 font-semibold">
                  {tripFormError}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Starting Location</label>
                  <input
                    type="text"
                    required
                    value={tripForm.starting_location}
                    onChange={(e) =>
                      setTripForm({ ...tripForm, starting_location: e.target.value })
                    }
                    placeholder="e.g. Kashmere Gate"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Destination</label>
                  <input
                    type="text"
                    required
                    value={tripForm.destination}
                    onChange={(e) =>
                      setTripForm({ ...tripForm, destination: e.target.value })
                    }
                    placeholder="e.g. Rajiv Chowk"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Departure Date</label>
                  <input
                    type="date"
                    required
                    value={tripForm.departure_date}
                    onChange={(e) =>
                      setTripForm({ ...tripForm, departure_date: e.target.value })
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Return Date (Optional)</label>
                  <input
                    type="date"
                    value={tripForm.return_date}
                    onChange={(e) =>
                      setTripForm({ ...tripForm, return_date: e.target.value })
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Travellers</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={tripForm.number_of_travellers}
                    onChange={(e) =>
                      setTripForm({
                        ...tripForm,
                        number_of_travellers: Number(e.target.value),
                      })
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Category</label>
                  <select
                    value={tripForm.travel_category}
                    onChange={(e) =>
                      setTripForm({ ...tripForm, travel_category: e.target.value })
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black"
                  >
                    {TRAVEL_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Status</label>
                <select
                  value={tripForm.booking_status}
                  onChange={(e) =>
                    setTripForm({
                      ...tripForm,
                      booking_status: e.target.value as BookingLifecycleStatus,
                    })
                  }
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black"
                >
                  <option value="Upcoming">Upcoming</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  Optional Travel Image URL (https://)
                </label>
                <input
                  type="url"
                  value={tripForm.image_url}
                  onChange={(e) =>
                    setTripForm({ ...tripForm, image_url: e.target.value })
                  }
                  placeholder="https://images.example.com/trip.jpg"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Trip Description</label>
                <textarea
                  rows={3}
                  value={tripForm.trip_description}
                  onChange={(e) =>
                    setTripForm({ ...tripForm, trip_description: e.target.value })
                  }
                  placeholder="Notes about routes, stops, or companions..."
                  className="w-full p-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTripModalMode('closed')}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-300 bw:border-white font-semibold"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingTrip}
                  className="min-h-[40px] px-5 rounded-xl bg-emerald-700 text-white bw:bg-white bw:text-black font-semibold disabled:opacity-60"
                >
                  {savingTrip ? 'Saving...' : 'Save Trip'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: View Trip Details */}
      {viewingTrip && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 bw:bg-black/85 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white bw:bg-black border border-slate-200 bw:border-2 bw:border-white rounded-2xl overflow-hidden shadow-2xl">
            <div className="px-5 py-4 bg-blue-900 bw:bg-black text-white border-b border-slate-200 bw:border-white flex items-center justify-between">
              <h3 className="font-bold text-base">Trip Details</h3>
              <button
                type="button"
                onClick={() => setViewingTrip(null)}
                className="p-1.5 rounded-lg hover:bg-blue-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <p className="text-base font-bold">
                {viewingTrip.starting_location} → {viewingTrip.destination}
              </p>
              <div className="grid grid-cols-2 gap-2 text-slate-600 bw:text-neutral-300">
                <div>
                  <span className="font-semibold block text-slate-800 bw:text-white">
                    Departure Date
                  </span>
                  <span className="font-mono">{viewingTrip.departure_date}</span>
                </div>
                <div>
                  <span className="font-semibold block text-slate-800 bw:text-white">
                    Return Date
                  </span>
                  <span className="font-mono">
                    {viewingTrip.return_date || 'One-way'}
                  </span>
                </div>
                <div>
                  <span className="font-semibold block text-slate-800 bw:text-white">
                    Travellers
                  </span>
                  <span>{viewingTrip.number_of_travellers}</span>
                </div>
                <div>
                  <span className="font-semibold block text-slate-800 bw:text-white">
                    Category &amp; Source
                  </span>
                  <span>
                    {viewingTrip.travel_category} ({viewingTrip.trip_source})
                  </span>
                </div>
                <div>
                  <span className="font-semibold block text-slate-800 bw:text-white">
                    Status
                  </span>
                  <span className="font-bold">{viewingTrip.booking_status}</span>
                </div>
                {viewingTrip.trip_source === 'Booking' && viewingTrip.booking_id && (
                  <div>
                    <span className="font-semibold block text-slate-800 bw:text-white">
                      Booking ID
                    </span>
                    <span className="font-mono">{viewingTrip.booking_id}</span>
                  </div>
                )}
              </div>
              {viewingTrip.trip_description && (
                <p className="pt-2 border-t border-slate-200 bw:border-neutral-800">
                  {viewingTrip.trip_description}
                </p>
              )}
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setViewingTrip(null)}
                  className="min-h-[38px] px-4 rounded-xl bg-blue-900 text-white bw:bg-white bw:text-black font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: New Booking */}
      {isNewBookingOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 bw:bg-black/85 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-white bw:bg-black border border-slate-200 bw:border-2 bw:border-white rounded-2xl overflow-hidden shadow-2xl">
            <div className="px-5 py-4 bg-blue-900 bw:bg-black text-white border-b border-slate-200 bw:border-white flex items-center justify-between">
              <h3 className="font-bold text-base">Confirm Transit Booking</h3>
              <button
                type="button"
                onClick={() => setIsNewBookingOpen(false)}
                className="p-1.5 rounded-lg hover:bg-blue-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={handleCreateBooking}
              className="p-5 space-y-3 text-xs max-h-[80vh] overflow-y-auto"
            >
              {bookingFormError && (
                <p className="p-2.5 rounded-lg bg-red-50 text-red-800 font-semibold">
                  {bookingFormError}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Starting Location</label>
                  <input
                    type="text"
                    required
                    value={bookingForm.starting_location}
                    onChange={(e) =>
                      setBookingForm({
                        ...bookingForm,
                        starting_location: e.target.value,
                      })
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Destination</label>
                  <input
                    type="text"
                    required
                    value={bookingForm.destination}
                    onChange={(e) =>
                      setBookingForm({
                        ...bookingForm,
                        destination: e.target.value,
                      })
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Travel Date</label>
                  <input
                    type="date"
                    required
                    value={bookingForm.travel_date}
                    onChange={(e) =>
                      setBookingForm({
                        ...bookingForm,
                        travel_date: e.target.value,
                      })
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Return Date (Optional)</label>
                  <input
                    type="date"
                    value={bookingForm.return_date}
                    onChange={(e) =>
                      setBookingForm({
                        ...bookingForm,
                        return_date: e.target.value,
                      })
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Travellers</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={bookingForm.number_of_travellers}
                    onChange={(e) =>
                      setBookingForm({
                        ...bookingForm,
                        number_of_travellers: Number(e.target.value),
                      })
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Estimated Fare (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={bookingForm.fare_amount}
                    onChange={(e) =>
                      setBookingForm({
                        ...bookingForm,
                        fare_amount: Number(e.target.value),
                      })
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Transit Category</label>
                <select
                  value={bookingForm.travel_category}
                  onChange={(e) =>
                    setBookingForm({
                      ...bookingForm,
                      travel_category: e.target.value,
                    })
                  }
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black"
                >
                  {TRAVEL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewBookingOpen(false)}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-300 bw:border-white font-semibold"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingBooking}
                  className="min-h-[40px] px-5 rounded-xl bg-blue-900 text-white bw:bg-white bw:text-black font-semibold disabled:opacity-60"
                >
                  {savingBooking ? 'Confirming...' : 'Confirm Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: View Booking Details */}
      {viewingBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 bw:bg-black/85 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white bw:bg-black border border-slate-200 bw:border-2 bw:border-white rounded-2xl overflow-hidden shadow-2xl">
            <div className="px-5 py-4 bg-blue-900 bw:bg-black text-white border-b border-slate-200 bw:border-white flex items-center justify-between">
              <h3 className="font-bold text-base font-mono">
                {viewingBooking.booking_id}
              </h3>
              <button
                type="button"
                onClick={() => setViewingBooking(null)}
                className="p-1.5 rounded-lg hover:bg-blue-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <p className="text-base font-bold">
                {viewingBooking.starting_location} → {viewingBooking.destination}
              </p>
              <div className="grid grid-cols-2 gap-3 text-slate-600 bw:text-neutral-300">
                <div>
                  <span className="font-semibold block text-slate-800 bw:text-white">
                    Booking Status
                  </span>
                  <span className="font-bold">{viewingBooking.booking_status}</span>
                </div>
                <div>
                  <span className="font-semibold block text-slate-800 bw:text-white">
                    Payment Status
                  </span>
                  <span className="font-bold">{viewingBooking.payment_status}</span>
                </div>
                <div>
                  <span className="font-semibold block text-slate-800 bw:text-white">
                    Travel Date
                  </span>
                  <span className="font-mono flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {viewingBooking.travel_date}
                  </span>
                </div>
                <div>
                  <span className="font-semibold block text-slate-800 bw:text-white">
                    Travellers &amp; Fare
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    {viewingBooking.number_of_travellers} · ₹{viewingBooking.fare_amount}
                  </span>
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 bw:border-neutral-800 flex items-center justify-between">
                {viewingBooking.booking_status !== 'Cancelled' ? (
                  <button
                    type="button"
                    disabled={cancellingId === viewingBooking.booking_id}
                    onClick={() => handleCancelBooking(viewingBooking)}
                    className="min-h-[38px] px-4 rounded-xl bg-red-600 text-white bw:bg-white bw:text-black font-semibold"
                  >
                    Cancel Booking
                  </button>
                ) : (
                  <span className="text-red-600 bw:text-white font-semibold">
                    Cancelled (Historical Record Preserved)
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setViewingBooking(null)}
                  className="min-h-[38px] px-4 rounded-xl border border-slate-300 bw:border-white font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
