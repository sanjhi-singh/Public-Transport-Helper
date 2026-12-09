import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  CheckCircle2,
  Contrast,
  Languages,
  Loader2,
  LogIn,
  Menu,
  PackageSearch,
  Server,
  ShieldAlert,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import {
  CITIES,
  type CityId,
  INITIAL_TRANSIT_DATA,
  type EmergencyContactRecord,
  type LostFoundItem,
  type StopRecord,
  type TransitDatabase,
  initialLostAndFound,
} from './data/transitData';
import { TRANSLATIONS, type Language } from './data/translations';
import { EmergencySafetyView } from './components/EmergencySafetyView';
import { FareGuideModal } from './components/FareGuideModal';
import { LostAndFoundModal } from './components/LostAndFoundModal';
import { PlanJourneyView } from './components/PlanJourneyView';
import type { StopRatingSubmission } from './components/RateStopModal';
import { RouteDetailsView } from './components/RouteDetailsView';
import { RouteDirectoryView } from './components/RouteDirectoryView';
import { SavedRoutesView } from './components/SavedRoutesView';
import { AuthModal } from './components/AuthModal';
import { BackendPage } from './components/BackendPage';
import { MyAccountView } from './components/MyAccountView';
import { auth, formatFirebaseErrorMessage } from './firebase';
import {
  fetchUserProfile,
  signOutFirebase,
  syncSavedRoutesToFirestore,
} from './services/firebaseAccountService';
import { sanitizeDisplayImageUrl, type AccountUserProfile } from './types/account';

type ActiveTab = 'plan' | 'directory' | 'details' | 'saved' | 'emergency' | 'account';
type ThemeMode = 'standard' | 'bw';

const CITY_STORAGE_KEY = 'pth_city_id_v1';
const SAVED_ROUTES_STORAGE_KEY = 'pth_saved_routes_v3';
const STOP_RATINGS_STORAGE_KEY = 'pth_stop_ratings_v3';
const EMERGENCY_CONTACTS_STORAGE_KEY = 'pth_emergency_contacts_v3';
const THEME_STORAGE_KEY = 'pth_theme_mode_v1';
const LANG_STORAGE_KEY = 'pth_language_v1';
const LOST_FOUND_STORAGE_KEY = 'pth_lost_found_v3';

interface StoredStopRatingOverride {
  lighting_score: number;
  cleanliness_score: number;
  safety_score: number;
  safety_rating: number;
  rating_count: number;
  safety_tags: string[];
}

export default function App() {
  const [isBackendPage, setIsBackendPage] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.location.pathname === '/backend';
    }
    return false;
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>('plan');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [cityId, setCityId] = useState<CityId>(() => {
    try {
      const saved = localStorage.getItem(CITY_STORAGE_KEY);
      if (saved === 'delhi' || saved === 'bengaluru' || saved === 'mumbai') {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return 'delhi';
  });

  const initialCityMeta = CITIES.find((c) => c.id === cityId) ?? CITIES[0];

  const [selectedRouteId, setSelectedRouteId] = useState<string>(
    initialCityMeta.default_route_id
  );
  const [originStopId, setOriginStopId] = useState<string>(
    initialCityMeta.default_origin_id
  );
  const [destinationStopId, setDestinationStopId] = useState<string>(
    initialCityMeta.default_dest_id
  );

  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'bw' || saved === 'standard') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'standard';
  });

  const [language, setLanguage] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'hi') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'en';
  });

  const [savedRouteIds, setSavedRouteIds] = useState<string[]>(() => {
    const validIds = new Set(INITIAL_TRANSIT_DATA.routes.map((r) => r.id));
    try {
      const raw = localStorage.getItem(SAVED_ROUTES_STORAGE_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((id) => typeof id === 'string' && validIds.has(id));
        }
      }
    } catch {
      // Ignore storage errors
    }
    return INITIAL_TRANSIT_DATA.favourites.map((f) => f.route_id);
  });

  const [stopRatingOverrides, setStopRatingOverrides] = useState<
    Record<string, StoredStopRatingOverride>
  >(() => {
    try {
      const raw = localStorage.getItem(STOP_RATINGS_STORAGE_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return {};
  });

  const [emergencyContacts, setEmergencyContacts] = useState<
    EmergencyContactRecord[]
  >(() => {
    try {
      const raw = localStorage.getItem(EMERGENCY_CONTACTS_STORAGE_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return INITIAL_TRANSIT_DATA.emergency_contacts;
  });

  const [lostFoundItems, setLostFoundItems] = useState<LostFoundItem[]>(() => {
    try {
      const raw = localStorage.getItem(LOST_FOUND_STORAGE_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return initialLostAndFound;
  });

  const [currentUser, setCurrentUser] = useState<AccountUserProfile | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [isLostFoundOpen, setIsLostFoundOpen] = useState(false);
  const [isFareGuideOpen, setIsFareGuideOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const t = TRANSLATIONS[language];

  // Persistent Firebase Authentication listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setFirebaseUser(null);
        setCurrentUser(null);
        setAuthReady(true);
        return;
      }
      setFirebaseUser(fbUser);
      try {
        const profile = await fetchUserProfile(fbUser);
        setCurrentUser(profile);
        if (profile.preferred_language === 'en' || profile.preferred_language === 'hi') {
          setLanguage(profile.preferred_language);
        }
        setThemeMode(profile.high_contrast_mode ? 'bw' : 'standard');
        if (profile.saved_route_ids.length > 0) {
          const validIds = new Set(INITIAL_TRANSIT_DATA.routes.map((r) => r.id));
          const validSaved = profile.saved_route_ids.filter((id) => validIds.has(id));
          if (validSaved.length > 0) {
            setSavedRouteIds(validSaved);
          }
        }
      } catch (err) {
        setToastMessage(
          formatFirebaseErrorMessage(err, 'Unable to load Firebase user profile.')
        );
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const handleRouteSync = () => {
      setIsBackendPage(window.location.pathname === '/backend');
      if (authReady && window.location.hash === '#my-account') {
        if (firebaseUser && currentUser) {
          setIsBackendPage(false);
          setActiveTab('account');
        } else {
          setIsAuthOpen(true);
        }
      }
    };
    handleRouteSync();
    window.addEventListener('popstate', handleRouteSync);
    window.addEventListener('hashchange', handleRouteSync);
    return () => {
      window.removeEventListener('popstate', handleRouteSync);
      window.removeEventListener('hashchange', handleRouteSync);
    };
  }, [authReady, firebaseUser, currentUser]);

  // Sync High-Contrast B&W class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (themeMode === 'bw') {
      root.classList.add('bw');
    } else {
      root.classList.remove('bw');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themeMode);
    } catch {
      // Ignore storage errors
    }
  }, [themeMode]);

  useEffect(() => {
    try {
      localStorage.setItem(CITY_STORAGE_KEY, cityId);
    } catch {
      // Ignore storage errors
    }
  }, [cityId]);

  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // Ignore storage errors
    }
  }, [language]);

  useEffect(() => {
    try {
      const storageKey = currentUser
        ? `${SAVED_ROUTES_STORAGE_KEY}_${currentUser.id}`
        : SAVED_ROUTES_STORAGE_KEY;
      localStorage.setItem(storageKey, JSON.stringify(savedRouteIds));
    } catch {
      // Ignore storage errors
    }
  }, [savedRouteIds, currentUser]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STOP_RATINGS_STORAGE_KEY,
        JSON.stringify(stopRatingOverrides)
      );
    } catch {
      // Ignore storage errors
    }
  }, [stopRatingOverrides]);

  useEffect(() => {
    try {
      localStorage.setItem(
        EMERGENCY_CONTACTS_STORAGE_KEY,
        JSON.stringify(emergencyContacts)
      );
    } catch {
      // Ignore storage errors
    }
  }, [emergencyContacts]);

  useEffect(() => {
    try {
      localStorage.setItem(
        LOST_FOUND_STORAGE_KEY,
        JSON.stringify(lostFoundItems)
      );
    } catch {
      // Ignore storage errors
    }
  }, [lostFoundItems]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  const transitData: TransitDatabase = useMemo(() => {
    const mergedStops: StopRecord[] = INITIAL_TRANSIT_DATA.stops.map((stop) => {
      const override = stopRatingOverrides[stop.id];
      if (!override) return stop;
      return {
        ...stop,
        lighting_score: override.lighting_score,
        cleanliness_score: override.cleanliness_score,
        safety_score: override.safety_score,
        safety_rating: override.safety_rating,
        rating_count: override.rating_count,
        safety_tags: override.safety_tags,
      };
    });

    return {
      ...INITIAL_TRANSIT_DATA,
      stops: mergedStops,
      favourites: savedRouteIds.map((routeId) => ({
        user_id: String(currentUser?.id ?? 'india_commuter_1'),
        route_id: routeId,
      })),
      emergency_contacts: emergencyContacts,
    };
  }, [stopRatingOverrides, savedRouteIds, emergencyContacts, currentUser]);

  const handleChangeCity = (nextCityId: CityId) => {
    const meta = CITIES.find((c) => c.id === nextCityId);
    if (!meta) return;
    setCityId(nextCityId);
    setOriginStopId(meta.default_origin_id);
    setDestinationStopId(meta.default_dest_id);
    setSelectedRouteId(meta.default_route_id);
  };

  const handleToggleSaveRoute = (routeId: string) => {
    setSavedRouteIds((prev) => {
      const next = prev.includes(routeId)
        ? prev.filter((id) => id !== routeId)
        : [...prev, routeId];
      if (firebaseUser) {
        void syncSavedRoutesToFirestore(firebaseUser.uid, next).catch(() => {});
      }
      return next;
    });
  };

  const handleOpenBackendPage = () => {
    setIsBackendPage(true);
    setIsMobileMenuOpen(false);
    if (typeof window !== 'undefined' && window.location.pathname !== '/backend') {
      window.history.pushState({}, '', '/backend');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToCommuterApp = () => {
    setIsBackendPage(false);
    setIsMobileMenuOpen(false);
    if (typeof window !== 'undefined' && window.location.pathname === '/backend') {
      window.history.pushState({}, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTab = (tab: ActiveTab) => {
    if (tab === 'account' && (!firebaseUser || !currentUser)) {
      setIsMobileMenuOpen(false);
      setIsAuthOpen(true);
      return;
    }
    setIsBackendPage(false);
    if (typeof window !== 'undefined') {
      if (tab === 'account') {
        window.history.pushState({}, '', '/#my-account');
      } else if (window.location.pathname === '/backend' || window.location.hash === '#my-account') {
        window.history.pushState({}, '', '/');
      }
    }
    setActiveTab(tab);
    setIsMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleViewRouteDetails = (routeId: string) => {
    const targetRoute = transitData.routes.find((r) => r.id === routeId);
    if (targetRoute && targetRoute.city_id !== cityId) {
      setCityId(targetRoute.city_id);
    }
    setSelectedRouteId(routeId);
    setActiveTab('details');
    setIsMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePlanRouteCorridor = (
    newOriginId: string,
    newDestinationId: string
  ) => {
    const originStop = transitData.stops.find((s) => s.id === newOriginId);
    if (originStop && originStop.city_id !== cityId) {
      setCityId(originStop.city_id);
    }
    setOriginStopId(newOriginId);
    setDestinationStopId(newDestinationId);
    setActiveTab('plan');
    setIsMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRateStop = (submission: StopRatingSubmission) => {
    const currentStop = transitData.stops.find(
      (s) => s.id === submission.stopId
    );
    if (!currentStop) return;

    const oldCount = currentStop.rating_count;
    const newCount = oldCount + 1;
    const round1 = (n: number) => Math.round(n * 10) / 10;

    const nextLighting = round1(
      (currentStop.lighting_score * oldCount + submission.lightingScore) / newCount
    );
    const nextCleanliness = round1(
      (currentStop.cleanliness_score * oldCount + submission.cleanlinessScore) /
        newCount
    );
    const nextSafety = round1(
      (currentStop.safety_score * oldCount + submission.safetyScore) / newCount
    );
    const nextOverall = round1(
      (nextLighting + nextCleanliness + nextSafety) / 3
    );

    const mergedTags = Array.from(
      new Set([...submission.tags, ...currentStop.safety_tags])
    ).slice(0, 4);

    setStopRatingOverrides((prev) => ({
      ...prev,
      [submission.stopId]: {
        lighting_score: nextLighting,
        cleanliness_score: nextCleanliness,
        safety_score: nextSafety,
        safety_rating: nextOverall,
        rating_count: newCount,
        safety_tags: mergedTags,
      },
    }));

    showToast(t.ratingSavedToast);
  };

  const handleShareJourney = async (summaryText: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(summaryText);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = summaryText;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      showToast(t.copiedToast);
    } catch {
      showToast(t.copiedToast);
    }
  };

  const handleSaveEmergencyContacts = (updated: EmergencyContactRecord[]) => {
    setEmergencyContacts(updated);
    showToast(t.numbersSavedToast);
  };

  const handleAddLostFoundItem = (newItem: Omit<LostFoundItem, 'id'>) => {
    const created: LostFoundItem = {
      ...newItem,
      id: `LF_${Date.now()}`,
    };
    setLostFoundItems((prev) => [created, ...prev]);
    showToast(t.lfPostedToast);
  };

  const handleAuthSuccess = (
    user: AccountUserProfile,
    isNewAccount: boolean,
    extraToast?: string
  ) => {
    setCurrentUser(user);
    setFirebaseUser(auth.currentUser);
    if (user.preferred_language === 'en' || user.preferred_language === 'hi') {
      setLanguage(user.preferred_language);
    }
    setThemeMode(user.high_contrast_mode ? 'bw' : 'standard');

    if (user.saved_route_ids && user.saved_route_ids.length > 0) {
      const validIds = new Set(INITIAL_TRANSIT_DATA.routes.map((r) => r.id));
      const validSaved = user.saved_route_ids.filter((id) => validIds.has(id));
      if (validSaved.length > 0) {
        setSavedRouteIds(validSaved);
      }
    }

    // Automatically transition to #my-account post-sign-in dashboard
    setIsBackendPage(false);
    setActiveTab('account');
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/#my-account');
    }
    showToast(
      extraToast || (isNewAccount ? t.authRegisteredToast : t.authSignedInToast)
    );
  };

  const handleSignOut = async () => {
    try {
      await signOutFirebase();
    } catch {
      // Proceed resetting client state cleanly
    }
    setFirebaseUser(null);
    setCurrentUser(null);
    if (activeTab === 'account') {
      setActiveTab('plan');
    }
    if (typeof window !== 'undefined' && window.location.hash === '#my-account') {
      window.history.pushState({}, '', '/');
    }
    const validIds = new Set(INITIAL_TRANSIT_DATA.routes.map((r) => r.id));
    try {
      const raw = localStorage.getItem(SAVED_ROUTES_STORAGE_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setSavedRouteIds(
            parsed.filter((id) => typeof id === 'string' && validIds.has(id))
          );
        }
      }
    } catch {
      // Ignore storage errors
    }
    showToast(t.authSignedOutToast);
  };

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    isEmergency?: boolean;
  }> = [
    { id: 'plan', label: t.navPlan },
    { id: 'directory', label: t.navDirectory },
    { id: 'details', label: t.navDetails },
    { id: 'saved', label: t.navSaved },
    { id: 'emergency', label: t.navEmergency, isEmergency: true },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 bw:bg-black text-slate-900 bw:text-white transition-colors duration-150">
      {/* Subtle White & Transit Blue Top Wash (hidden in B&W mode) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-gradient-to-b from-blue-50/70 via-white/30 to-transparent bw:hidden -z-10"
      />

      {/* Sticky Top Navbar with Mobile Hamburger Menu */}
      <header className="bg-blue-950 bw:bg-black text-white border-b border-blue-900 bw:border-b-2 bw:border-white sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="h-16 flex items-center justify-between gap-4 lg:gap-6">
            {/* Brand Title */}
            <button
              type="button"
              onClick={() => handleSelectTab('plan')}
              className="font-display text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-300"
            >
              {t.brand}
            </button>

            {/* Desktop 5-View Navigation */}
            <nav
              aria-label="Primary navigation"
              className="hidden xl:flex items-center gap-5"
            >
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-300 ${
                      item.isEmergency
                        ? isActive
                          ? 'text-white font-semibold'
                          : 'text-red-200 hover:text-white bw:text-white'
                        : isActive
                        ? 'text-white font-semibold'
                        : 'text-blue-100 hover:text-white bw:text-neutral-300 bw:hover:text-white'
                    }`}
                  >
                    {item.isEmergency && (
                      <ShieldAlert
                        className="w-4 h-4 text-red-400 bw:text-white shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span>{item.label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className={`absolute left-0 right-0 -bottom-[1px] h-0.5 rounded-full ${
                          item.isEmergency
                            ? 'bg-red-500 bw:bg-white'
                            : 'bg-emerald-400 bw:bg-white'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleOpenBackendPage}
                aria-current={isBackendPage ? 'page' : undefined}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-300 ${
                  isBackendPage
                    ? 'text-white font-semibold'
                    : 'text-blue-100 hover:text-white bw:text-neutral-300 bw:hover:text-white'
                }`}
              >
                <Server className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.navBackend}</span>
                {isBackendPage && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[1px] h-0.5 rounded-full bg-emerald-400 bw:bg-white"
                  />
                )}
              </button>
            </nav>

            {/* Right Global Controls + Mobile Hamburger */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Language Switcher EN | हिंदी */}
              <div
                role="group"
                aria-label="Language switcher"
                className="hidden sm:inline-flex items-center p-0.5 rounded-xl bg-blue-900 bw:bg-black border border-blue-800 bw:border-white shrink-0"
              >
                <Languages
                  className="w-3.5 h-3.5 text-blue-200 bw:text-white ml-2 mr-1"
                  aria-hidden="true"
                />
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  aria-pressed={language === 'en'}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    language === 'en'
                      ? 'bg-white text-blue-950 bw:bg-white bw:text-black'
                      : 'text-blue-100 hover:text-white bw:text-white'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('hi')}
                  aria-pressed={language === 'hi'}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    language === 'hi'
                      ? 'bg-white text-blue-950 bw:bg-white bw:text-black'
                      : 'text-blue-100 hover:text-white bw:text-white'
                  }`}
                >
                  हिंदी
                </button>
              </div>

              {/* Black & White High-Contrast Mode Toggle */}
              <button
                type="button"
                onClick={() =>
                  setThemeMode((m) => (m === 'standard' ? 'bw' : 'standard'))
                }
                aria-pressed={themeMode === 'bw'}
                title={themeMode === 'bw' ? t.switchToStandard : t.switchToBw}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  themeMode === 'bw'
                    ? 'bg-white text-black border-white'
                    : 'bg-blue-900 text-white border-blue-700 hover:bg-blue-800'
                }`}
              >
                {themeMode === 'bw' ? (
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Contrast className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="hidden md:inline">
                  {themeMode === 'bw' ? t.themeBw : t.themeStandard}
                </span>
              </button>

              {/* Lost & Found Modal Trigger */}
              <button
                type="button"
                onClick={() => setIsLostFoundOpen(true)}
                className="hidden sm:inline-flex min-h-[38px] px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white bw:bg-white bw:text-black bw:hover:bg-neutral-200 text-xs font-semibold items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <PackageSearch className="w-3.5 h-3.5 shrink-0" />
                <span>{t.lostAndFound}</span>
              </button>

              {/* Sign In / My Account Trigger */}
              <button
                type="button"
                onClick={() => {
                  if (currentUser && firebaseUser) {
                    handleSelectTab('account');
                  } else {
                    setIsAuthOpen(true);
                  }
                }}
                aria-label={currentUser ? t.myAccount : t.signIn}
                className={`hidden sm:inline-flex min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  currentUser
                    ? 'bg-emerald-700 hover:bg-emerald-600 border-emerald-500 text-white bw:bg-white bw:text-black bw:border-white'
                    : 'bg-white text-blue-950 border-white hover:bg-blue-50 bw:bg-black bw:text-white bw:border-white bw:hover:bg-white bw:hover:text-black'
                }`}
              >
                {!authReady ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : currentUser ? (
                  <>
                    {sanitizeDisplayImageUrl(currentUser.profile_photo_url) ? (
                      <img
                        src={sanitizeDisplayImageUrl(currentUser.profile_photo_url)}
                        alt={currentUser.full_name}
                        className="w-5 h-5 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <User className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="max-w-[110px] truncate">
                      {t.myAccount}
                    </span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.signIn}</span>
                  </>
                )}
              </button>

              {/* Hamburger Menu Button (< xl viewports) */}
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen((v) => !v)}
                aria-expanded={isMobileMenuOpen}
                aria-label={isMobileMenuOpen ? t.menuClose : t.menuOpen}
                className="xl:hidden min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-blue-800 bw:border-white bg-blue-900 bw:bg-black text-white hover:bg-blue-800 transition-colors shrink-0"
              >
                {isMobileMenuOpen ? (
                  <X className="w-5 h-5" />
                ) : (
                  <Menu className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile / Tablet Hamburger Drawer */}
          {isMobileMenuOpen && (
            <div className="xl:hidden pb-4 pt-2 border-t border-blue-900 bw:border-neutral-800 space-y-3">
              <nav
                aria-label="Mobile navigation"
                className="grid grid-cols-1 sm:grid-cols-2 gap-2"
              >
                {navItems.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectTab(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl text-left text-sm font-semibold flex items-center gap-2 transition-colors ${
                        item.isEmergency
                          ? isActive
                            ? 'bg-red-600 text-white bw:bg-white bw:text-black'
                            : 'bg-red-950/70 text-red-100 border border-red-700/70 bw:bg-black bw:text-white bw:border-white'
                          : isActive
                          ? 'bg-white text-blue-950 bw:bg-white bw:text-black'
                          : 'bg-blue-900/70 text-blue-50 hover:bg-blue-800 bw:bg-black bw:text-white bw:border bw:border-neutral-700'
                      }`}
                    >
                      {item.isEmergency && (
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                      )}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={handleOpenBackendPage}
                  aria-current={isBackendPage ? 'page' : undefined}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-left text-sm font-semibold flex items-center gap-2 transition-colors ${
                    isBackendPage
                      ? 'bg-white text-blue-950 bw:bg-white bw:text-black'
                      : 'bg-blue-900/70 text-blue-50 hover:bg-blue-800 bw:bg-black bw:text-white bw:border bw:border-neutral-700'
                  }`}
                >
                  <Server className="w-4 h-4 shrink-0" />
                  <span>{t.navBackend}</span>
                </button>
              </nav>

              {/* Mobile-only Language, Lost & Found, and Sign In quick row */}
              <div className="flex sm:hidden flex-wrap items-center justify-between gap-2 pt-2 border-t border-blue-900 bw:border-neutral-800">
                <div className="inline-flex p-0.5 rounded-xl bg-blue-900 bw:bg-black border border-blue-700 bw:border-white">
                  <button
                    type="button"
                    onClick={() => setLanguage('en')}
                    className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold ${
                      language === 'en'
                        ? 'bg-white text-blue-950 bw:bg-white bw:text-black'
                        : 'text-white'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setLanguage('hi')}
                    className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold ${
                      language === 'hi'
                        ? 'bg-white text-blue-950 bw:bg-white bw:text-black'
                        : 'text-white'
                    }`}
                  >
                    हिंदी
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setIsLostFoundOpen(true);
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-blue-600 text-white bw:bg-white bw:text-black text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <PackageSearch className="w-3.5 h-3.5" />
                    <span>{t.lostAndFound}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      if (currentUser && firebaseUser) {
                        handleSelectTab('account');
                      } else {
                        setIsAuthOpen(true);
                      }
                    }}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
                      currentUser
                        ? 'bg-emerald-700 border-emerald-500 text-white bw:bg-white bw:text-black bw:border-white'
                        : 'bg-white text-blue-950 border-white bw:bg-black bw:text-white bw:border-white'
                    }`}
                  >
                    {currentUser ? (
                      <>
                        <User className="w-3.5 h-3.5 shrink-0" />
                        <span className="max-w-[100px] truncate">
                          {t.myAccount}
                        </span>
                      </>
                    ) : (
                      <>
                        <LogIn className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.signIn}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {isBackendPage ? (
          <BackendPage
            t={t}
            onBackToApp={handleBackToCommuterApp}
            onShowToast={showToast}
          />
        ) : (
          <>
            {activeTab === 'plan' && (
              <PlanJourneyView
                data={transitData}
                cityId={cityId}
                lang={language}
                t={t}
                savedRouteIds={savedRouteIds}
                originStopId={originStopId}
                destinationStopId={destinationStopId}
                onChangeCity={handleChangeCity}
                onChangeOrigin={setOriginStopId}
                onChangeDestination={setDestinationStopId}
                onToggleSaveRoute={handleToggleSaveRoute}
                onViewRouteDetails={handleViewRouteDetails}
                onShareJourney={handleShareJourney}
              />
            )}

            {activeTab === 'directory' && (
              <RouteDirectoryView
                data={transitData}
                cityId={cityId}
                lang={language}
                t={t}
                savedRouteIds={savedRouteIds}
                onChangeCity={handleChangeCity}
                onToggleSaveRoute={handleToggleSaveRoute}
                onViewRouteDetails={handleViewRouteDetails}
              />
            )}

            {activeTab === 'details' && (
              <RouteDetailsView
                data={transitData}
                lang={language}
                t={t}
                selectedRouteId={selectedRouteId}
                savedRouteIds={savedRouteIds}
                onSelectRoute={setSelectedRouteId}
                onToggleSaveRoute={handleToggleSaveRoute}
                onRateStop={handleRateStop}
                onPlanThisRoute={handlePlanRouteCorridor}
                onShareJourney={handleShareJourney}
              />
            )}

            {activeTab === 'saved' && (
              <SavedRoutesView
                data={transitData}
                lang={language}
                t={t}
                savedRouteIds={savedRouteIds}
                onRemoveRoute={handleToggleSaveRoute}
                onViewRouteDetails={handleViewRouteDetails}
                onPlanThisRoute={handlePlanRouteCorridor}
                onBrowseDirectory={() => handleSelectTab('directory')}
              />
            )}

            {activeTab === 'emergency' && (
              <EmergencySafetyView
                data={transitData}
                cityId={cityId}
                lang={language}
                t={t}
                activeRouteId={selectedRouteId}
                activeOriginStopId={originStopId}
                activeDestinationStopId={destinationStopId}
                onChangeCity={handleChangeCity}
                onRateStop={handleRateStop}
                onShareJourney={handleShareJourney}
                onSaveEmergencyContacts={handleSaveEmergencyContacts}
                onViewRouteDetails={handleViewRouteDetails}
              />
            )}

            {activeTab === 'account' && currentUser && firebaseUser && (
              <MyAccountView
                user={currentUser}
                firebaseUser={firebaseUser}
                savedRoutesCount={savedRouteIds.length}
                language={language}
                themeMode={themeMode}
                t={t}
                onUserUpdated={(updated) => setCurrentUser(updated)}
                onChangeLanguage={setLanguage}
                onChangeTheme={setThemeMode}
                onSignOut={handleSignOut}
                onShowToast={showToast}
                onPlanJourney={() => handleSelectTab('plan')}
              />
            )}
          </>
        )}
      </main>

      {/* Footer with Emergency & Safety, Backend Page, Lost & Found, and Fare Guide Triggers */}
      <footer className="border-t border-slate-200 bw:border-t-2 bw:border-white bg-white bw:bg-black mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 text-xs text-slate-500 bw:text-neutral-300">
          <div className="space-y-1">
            <p className="font-medium text-slate-700 bw:text-white">
              {t.footerLeft}
            </p>
            <p>{t.footerRight}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleSelectTab('emergency')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-red-200 bw:border-white bg-red-50/70 bw:bg-black text-xs font-semibold text-red-700 bw:text-white hover:bg-red-100 bw:hover:bg-white bw:hover:text-black inline-flex items-center gap-1.5 transition-colors"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>{t.navEmergency}</span>
            </button>
            <button
              type="button"
              onClick={handleOpenBackendPage}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-300 bw:border-white text-xs font-semibold text-slate-800 bw:text-white hover:bg-slate-50 bw:hover:bg-white bw:hover:text-black inline-flex items-center gap-1.5 transition-colors"
            >
              <Server className="w-3.5 h-3.5" />
              <span>{t.navBackend}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsLostFoundOpen(true)}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-300 bw:border-white text-xs font-semibold text-slate-800 bw:text-white hover:bg-slate-50 bw:hover:bg-white bw:hover:text-black transition-colors"
            >
              {t.lostAndFound}
            </button>
            <button
              type="button"
              onClick={() => setIsFareGuideOpen(true)}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-300 bw:border-white text-xs font-semibold text-slate-800 bw:text-white hover:bg-slate-50 bw:hover:bg-white bw:hover:text-black transition-colors"
            >
              {t.fareGuide}
            </button>
          </div>
        </div>
      </footer>

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-blue-950 text-white bw:bg-white bw:text-black border border-blue-800 bw:border-2 bw:border-black shadow-xl text-xs sm:text-sm font-semibold"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 bw:text-black shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {isLostFoundOpen && (
        <LostAndFoundModal
          items={lostFoundItems}
          t={t}
          onClose={() => setIsLostFoundOpen(false)}
          onAddItem={handleAddLostFoundItem}
        />
      )}

      {isFareGuideOpen && (
        <FareGuideModal t={t} onClose={() => setIsFareGuideOpen(false)} />
      )}

      {isAuthOpen && (
        <AuthModal
          t={t}
          language={language}
          highContrast={themeMode === 'bw'}
          onClose={() => setIsAuthOpen(false)}
          onAuthSuccess={handleAuthSuccess}
        />
      )}
    </div>
  );
}
