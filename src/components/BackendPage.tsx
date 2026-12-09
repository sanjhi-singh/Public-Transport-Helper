import { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Database,
  ExternalLink,
  History,
  KeyRound,
  Loader2,
  Phone,
  RefreshCw,
  Server,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { TranslationDict } from '../data/translations';

interface HealthCheckItem {
  name: string;
  status: string;
  detail: string;
}

interface FullHealthResponse {
  overall_status: string;
  checks: HealthCheckItem[];
}

interface BackendUser {
  id: number;
  name: string;
  email: string;
  preferred_language: string;
  high_contrast_mode: boolean;
  phone_number?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
}

interface TravelHistoryRecord {
  id: number;
  origin_name: string;
  destination_name: string;
  mode_filter: string;
  travel_date: string;
  day_of_week: string;
  day_type: string;
  is_weekend: boolean;
  notes?: string | null;
}

interface BackendStop {
  id: number;
  name: string;
  landmark: string;
}

interface BackendPageProps {
  t: TranslationDict;
  onBackToApp: () => void;
  onShowToast: (msg: string) => void;
}

const API_URL_STORAGE_KEY = 'pth_backend_url_v1';
const DEFAULT_API_URL = 'http://127.0.0.1:8000';

function sanitizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function BackendPage({ t, onBackToApp, onShowToast }: BackendPageProps) {
  const [apiBaseInput, setApiBaseInput] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(API_URL_STORAGE_KEY);
      if (saved && sanitizeHttpUrl(saved)) return saved;
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_API_URL;
  });

  const safeApiBase = sanitizeHttpUrl(apiBaseInput);

  const [healthLoading, setHealthLoading] = useState(false);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [healthResult, setHealthResult] = useState<FullHealthResponse | null>(null);
  const [bootstrapCounts, setBootstrapCounts] = useState<{
    stops: number;
    routes: number;
    departures: number;
  } | null>(null);
  const [backendStops, setBackendStops] = useState<BackendStop[]>([]);

  // Auth token kept strictly in JS memory
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [backendUser, setBackendUser] = useState<BackendUser | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authEmgName, setAuthEmgName] = useState('');
  const [authEmgPhone, setAuthEmgPhone] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Contact form for signed-in user
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmgName, setContactEmgName] = useState('');
  const [contactEmgPhone, setContactEmgPhone] = useState('');
  const [contactSaving, setContactSaving] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);

  // Travel History & Weekend Filter
  const [historyFilter, setHistoryFilter] = useState<'all' | 'weekend'>('all');
  const [historyItems, setHistoryItems] = useState<TravelHistoryRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [tripOriginId, setTripOriginId] = useState<number>(1);
  const [tripDestId, setTripDestId] = useState<number>(5);
  const [tripMode, setTripMode] = useState<'all' | 'bus' | 'train'>('bus');
  const [tripDate, setTripDate] = useState<string>('2026-12-12');
  const [tripNotes, setTripNotes] = useState<string>('');
  const [tripSaving, setTripSaving] = useState(false);
  const [tripError, setTripError] = useState<string | null>(null);

  const apiRequest = async <T,>(
    path: string,
    options: RequestInit = {},
    tokenOverride?: string | null
  ): Promise<T> => {
    if (!safeApiBase) {
      throw new Error('Please enter a valid http:// or https:// backend URL.');
    }
    const token = tokenOverride !== undefined ? tokenOverride : authToken;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((options.headers as Record<string, string>) || {}),
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(`${safeApiBase}${path}`, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        typeof data?.detail === 'string' ? data.detail : `HTTP ${res.status}`
      );
    }
    return data as T;
  };

  const handleSaveApiUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeHttpUrl(apiBaseInput);
    if (!cleaned) {
      setHealthError('Backend URL must start with http:// or https://.');
      return;
    }
    setApiBaseInput(cleaned);
    try {
      localStorage.setItem(API_URL_STORAGE_KEY, cleaned);
    } catch {
      // Ignore storage errors
    }
    onShowToast('Backend URL saved.');
    void runHealthCheck();
  };

  const runHealthCheck = async () => {
    setHealthLoading(true);
    setHealthError(null);
    try {
      const [health, boot] = await Promise.all([
        apiRequest<FullHealthResponse>('/api/health/full'),
        apiRequest<{
          stops: BackendStop[];
          routes: unknown[];
          departures: unknown[];
        }>('/api/bootstrap'),
      ]);
      setHealthResult(health);
      setBackendStops(boot.stops || []);
      if (boot.stops && boot.stops.length >= 2) {
        setTripOriginId(boot.stops[0].id);
        setTripDestId(boot.stops[Math.min(4, boot.stops.length - 1)].id);
      }
      setBootstrapCounts({
        stops: boot.stops?.length || 0,
        routes: boot.routes?.length || 0,
        departures: boot.departures?.length || 0,
      });
    } catch (err) {
      setHealthResult(null);
      setHealthError(
        err instanceof Error
          ? `${err.message}. Start the FastAPI server locally with: uvicorn main:app --reload`
          : 'Unable to reach backend server.'
      );
    } finally {
      setHealthLoading(false);
    }
  };

  const loadHistory = async (
    filterMode: 'all' | 'weekend' = historyFilter,
    tokenOverride?: string | null
  ) => {
    const activeToken = tokenOverride !== undefined ? tokenOverride : authToken;
    if (!activeToken) return;
    setHistoryLoading(true);
    try {
      if (filterMode === 'weekend') {
        const res = await apiRequest<{ trips: TravelHistoryRecord[] }>(
          '/api/history/weekend',
          {},
          activeToken
        );
        setHistoryItems(res.trips || []);
      } else {
        const res = await apiRequest<TravelHistoryRecord[]>(
          '/api/history',
          {},
          activeToken
        );
        setHistoryItems(res || []);
      }
    } catch (err) {
      setTripError(err instanceof Error ? err.message : 'Failed to load history.');
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const payload: Record<string, unknown> =
        authMode === 'signup'
          ? {
              name: authName.trim(),
              email: authEmail.trim(),
              password: authPassword,
            }
          : {
              email: authEmail.trim(),
              password: authPassword,
            };

      if (authMode === 'signup') {
        if (authPhone.trim()) payload.phone_number = authPhone.trim();
        if (authEmgName.trim()) {
          payload.emergency_contact_name = authEmgName.trim();
        }
        if (authEmgPhone.trim()) {
          payload.emergency_contact_phone = authEmgPhone.trim();
        }
      }

      const endpoint =
        authMode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
      const data = await apiRequest<{
        access_token: string;
        user: BackendUser;
      }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setAuthToken(data.access_token);
      setBackendUser(data.user);
      setContactPhone(data.user.phone_number || '');
      setContactEmgName(data.user.emergency_contact_name || '');
      setContactEmgPhone(data.user.emergency_contact_phone || '');
      setAuthPassword('');
      onShowToast(
        authMode === 'signup'
          ? 'Backend account created and signed in.'
          : 'Signed in to FastAPI backend.'
      );
      await loadHistory(historyFilter, data.access_token);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Authentication failed.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    setContactSaving(true);
    try {
      const payload: Record<string, string> = {};
      if (contactPhone.trim()) payload.phone_number = contactPhone.trim();
      if (contactEmgName.trim()) {
        payload.emergency_contact_name = contactEmgName.trim();
      }
      if (contactEmgPhone.trim()) {
        payload.emergency_contact_phone = contactEmgPhone.trim();
      }
      const updated = await apiRequest<BackendUser>('/api/user/contact', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setBackendUser(updated);
      onShowToast('User contact details saved to SQLite.');
    } catch (err) {
      setContactError(
        err instanceof Error ? err.message : 'Could not update contact details.'
      );
    } finally {
      setContactSaving(false);
    }
  };

  const handleLogTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    setTripError(null);
    if (tripOriginId === tripDestId) {
      setTripError('Origin and destination stops must be different.');
      return;
    }
    setTripSaving(true);
    try {
      await apiRequest<TravelHistoryRecord>('/api/history', {
        method: 'POST',
        body: JSON.stringify({
          origin_stop_id: tripOriginId,
          destination_stop_id: tripDestId,
          mode_filter: tripMode,
          travel_date: tripDate,
          notes: tripNotes.trim() || undefined,
        }),
      });
      setTripNotes('');
      onShowToast('Travel history recorded.');
      await loadHistory(historyFilter);
    } catch (err) {
      setTripError(
        err instanceof Error ? err.message : 'Failed to log travel history.'
      );
    } finally {
      setTripSaving(false);
    }
  };

  const handleClearHistory = async () => {
    try {
      await apiRequest('/api/history', { method: 'DELETE' });
      setHistoryItems([]);
      onShowToast('Backend travel history cleared.');
    } catch (err) {
      setTripError(
        err instanceof Error ? err.message : 'Failed to clear history.'
      );
    }
  };

  const endpointRows = [
    { method: 'GET', path: '/api/health/full', desc: 'Database, auth, user, history, and notification checks' },
    { method: 'POST', path: '/api/auth/signup', desc: 'Register user with optional phone & emergency contact' },
    { method: 'POST', path: '/api/auth/login', desc: 'Authenticate user and issue JWT bearer token' },
    { method: 'GET / PUT', path: '/api/user/contact', desc: 'Read or update commuter and emergency contact details' },
    { method: 'GET / POST', path: '/api/history', desc: 'List or log journeys with weekday/weekend classification' },
    { method: 'GET', path: '/api/history/weekend', desc: 'Fetch Saturday & Sunday weekend travel history' },
    { method: 'GET', path: '/api/journey/plan', desc: 'Direct & 1-transfer routes with optional travel_date logging' },
    { method: 'GET', path: '/api/bootstrap', desc: 'Stops, routes, schedules, safety, and emergency records' },
  ];

  return (
    <div className="space-y-8">
      {/* Page Title & Return Control */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200 bw:border-neutral-800">
        <div className="space-y-1.5 max-w-2xl">
          <button
            type="button"
            onClick={onBackToApp}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800 hover:underline bw:text-white mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t.backToCommuterApp}</span>
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 bw:text-white">
            {t.backendPageTitle}
          </h1>
          <p className="text-sm text-slate-600 bw:text-neutral-300 leading-relaxed">
            {t.backendPageSubtitle}
          </p>
        </div>

        {safeApiBase && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={`${safeApiBase}/docs`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs font-semibold text-slate-800 bw:text-white hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              <span>Swagger Docs</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href={`${safeApiBase}/redoc`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs font-semibold text-slate-800 bw:text-white hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              <span>ReDoc</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </section>

      {/* Section 1: FastAPI Connection & Health Check */}
      <section className="bg-white bw:bg-black border border-slate-200 bw:border-white rounded-2xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Server className="w-5 h-5 text-blue-900 bw:text-white mt-0.5 shrink-0" />
            <div>
              <h2 className="text-lg font-bold text-slate-900 bw:text-white">
                01. FastAPI Server &amp; SQLite Health Check
              </h2>
              <p className="text-xs text-slate-600 bw:text-neutral-300 mt-0.5">
                Connect to your running Python FastAPI backend (`uvicorn main:app --reload`) to verify database and auth checks.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSaveApiUrl}
            className="flex flex-wrap items-center gap-2 w-full lg:w-auto"
          >
            <label htmlFor="backend-url-input" className="sr-only">
              FastAPI Base URL
            </label>
            <input
              id="backend-url-input"
              type="url"
              value={apiBaseInput}
              onChange={(e) => setApiBaseInput(e.target.value)}
              placeholder="http://127.0.0.1:8000"
              className="flex-1 lg:w-72 min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs font-mono text-slate-900 bw:text-white"
            />
            <button
              type="submit"
              disabled={healthLoading}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white bw:bg-white bw:text-black text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {healthLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>Run Health Check</span>
            </button>
          </form>
        </div>

        {healthError && (
          <div className="p-3.5 rounded-xl border border-red-200 bg-red-50 text-red-900 bw:bg-black bw:border-white bw:text-white text-xs font-medium flex items-start gap-2.5">
            <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 bw:text-white" />
            <span>{healthError}</span>
          </div>
        )}

        {healthResult && (
          <div className="space-y-4 pt-2 border-t border-slate-200 bw:border-neutral-800">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 bw:text-neutral-300">
              <span className="font-semibold text-slate-900 bw:text-white">
                Overall Status: {healthResult.overall_status}
              </span>
              {bootstrapCounts && (
                <span className="font-mono tabular-nums">
                  {bootstrapCounts.stops} stops · {bootstrapCounts.routes} routes · {bootstrapCounts.departures} departures
                </span>
              )}
            </div>

            <div className="divide-y divide-slate-200 bw:divide-neutral-800 border border-slate-200 bw:border-neutral-800 rounded-xl overflow-hidden">
              {healthResult.checks.map((item) => (
                <div
                  key={item.name}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                >
                  <div className="flex items-center gap-2 font-semibold text-slate-900 bw:text-white">
                    {item.status === 'pass' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 bw:text-white shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-600 bw:text-white shrink-0" />
                    )}
                    <span className="font-mono">{item.name}</span>
                  </div>
                  <span className="text-slate-600 bw:text-neutral-300">
                    {item.detail}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Auth & User Contact Details + Weekend Travel History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: User Authentication & Contact Details */}
        <section className="lg:col-span-5 bg-white bw:bg-black border border-slate-200 bw:border-white rounded-2xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <KeyRound className="w-5 h-5 text-blue-900 bw:text-white mt-0.5 shrink-0" />
            <div>
              <h2 className="text-lg font-bold text-slate-900 bw:text-white">
                02. Account &amp; Contact Details
              </h2>
              <p className="text-xs text-slate-600 bw:text-neutral-300 mt-0.5">
                Authenticate with SQLite JWT and update commuter &amp; emergency contact numbers.
              </p>
            </div>
          </div>

          {!backendUser ? (
            <div className="space-y-4 pt-2 border-t border-slate-200 bw:border-neutral-800">
              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 bw:bg-black border border-slate-200 bw:border-white text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError(null);
                  }}
                  className={`py-2 rounded-lg transition-colors ${
                    authMode === 'login'
                      ? 'bg-blue-900 text-white bw:bg-white bw:text-black'
                      : 'text-slate-700 bw:text-white'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setAuthError(null);
                  }}
                  className={`py-2 rounded-lg transition-colors ${
                    authMode === 'signup'
                      ? 'bg-blue-900 text-white bw:bg-white bw:text-black'
                      : 'text-slate-700 bw:text-white'
                  }`}
                >
                  Sign Up
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-3">
                {authMode === 'signup' && (
                  <input
                    type="text"
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="Full Name"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                  />
                )}
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="Email Address"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="Password (min 6 chars)"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                />

                {authMode === 'signup' && (
                  <>
                    <input
                      type="tel"
                      value={authPhone}
                      onChange={(e) => setAuthPhone(e.target.value)}
                      placeholder="Phone Number (Optional, e.g. +91-9876543210)"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                    />
                    <input
                      type="text"
                      value={authEmgName}
                      onChange={(e) => setAuthEmgName(e.target.value)}
                      placeholder="Emergency Contact Name (Optional)"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                    />
                    <input
                      type="tel"
                      value={authEmgPhone}
                      onChange={(e) => setAuthEmgPhone(e.target.value)}
                      placeholder="Emergency Contact Phone (Optional)"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                    />
                  </>
                )}

                {authError && (
                  <p className="text-xs font-semibold text-red-600 bw:text-white">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white bw:bg-white bw:text-black text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {authLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {authMode === 'login'
                      ? 'Sign In to Backend'
                      : 'Create Backend Account'}
                  </span>
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-4 pt-2 border-t border-slate-200 bw:border-neutral-800">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold text-sm text-slate-900 bw:text-white">
                    {backendUser.name}
                  </p>
                  <p className="text-slate-600 bw:text-neutral-300">
                    {backendUser.email} · User #{backendUser.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAuthToken(null);
                    setBackendUser(null);
                    setHistoryItems([]);
                    onShowToast('Signed out from backend.');
                  }}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-red-600 text-white bw:bg-white bw:text-black text-xs font-semibold"
                >
                  Sign Out
                </button>
              </div>

              <form
                onSubmit={handleSaveContact}
                className="space-y-3 pt-3 border-t border-slate-200 bw:border-neutral-800"
              >
                <p className="text-xs font-bold text-slate-800 bw:text-white flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5" />
                  <span>Contact Details (`PUT /api/user/contact`)</span>
                </p>
                <input
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="Phone Number (e.g. +91-9876543210)"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                />
                <input
                  type="text"
                  value={contactEmgName}
                  onChange={(e) => setContactEmgName(e.target.value)}
                  placeholder="Emergency Contact Name"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                />
                <input
                  type="tel"
                  value={contactEmgPhone}
                  onChange={(e) => setContactEmgPhone(e.target.value)}
                  placeholder="Emergency Contact Phone"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                />
                {contactError && (
                  <p className="text-xs font-semibold text-red-600 bw:text-white">
                    {contactError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={contactSaving}
                  className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white bw:bg-white bw:text-black text-xs font-semibold disabled:opacity-60"
                >
                  {contactSaving ? 'Saving...' : 'Save Contact Details'}
                </button>
              </form>
            </div>
          )}
        </section>

        {/* Right: Weekend & Weekday Travel History */}
        <section className="lg:col-span-7 bg-white bw:bg-black border border-slate-200 bw:border-white rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <History className="w-5 h-5 text-blue-900 bw:text-white mt-0.5 shrink-0" />
              <div>
                <h2 className="text-lg font-bold text-slate-900 bw:text-white">
                  03. Weekend &amp; Weekday Travel History
                </h2>
                <p className="text-xs text-slate-600 bw:text-neutral-300 mt-0.5">
                  Log journeys by date (`YYYY-MM-DD`) and filter Saturday/Sunday weekend trips.
                </p>
              </div>
            </div>

            {backendUser && (
              <div className="flex items-center gap-2">
                <div className="inline-flex p-0.5 rounded-lg bg-slate-100 bw:bg-black border border-slate-200 bw:border-white text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setHistoryFilter('all');
                      void loadHistory('all');
                    }}
                    className={`px-3 py-1 rounded-md ${
                      historyFilter === 'all'
                        ? 'bg-blue-900 text-white bw:bg-white bw:text-black'
                        : 'text-slate-700 bw:text-white'
                    }`}
                  >
                    All Trips
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHistoryFilter('weekend');
                      void loadHistory('weekend');
                    }}
                    className={`px-3 py-1 rounded-md ${
                      historyFilter === 'weekend'
                        ? 'bg-blue-900 text-white bw:bg-white bw:text-black'
                        : 'text-slate-700 bw:text-white'
                    }`}
                  >
                    Weekend Only
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleClearHistory}
                  aria-label="Clear travel history"
                  className="min-h-[34px] px-2.5 py-1 rounded-lg border border-red-200 text-red-600 bw:border-white bw:text-white text-xs font-semibold inline-flex items-center gap-1 hover:bg-red-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              </div>
            )}
          </div>

          {!backendUser ? (
            <div className="py-8 text-center text-xs text-slate-500 bw:text-neutral-300 border-t border-slate-200 bw:border-neutral-800">
              Sign in on the left panel to log trips, update user contacts, and inspect weekend travel history from SQLite.
            </div>
          ) : (
            <div className="space-y-5 pt-2 border-t border-slate-200 bw:border-neutral-800">
              <form
                onSubmit={handleLogTrip}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
              >
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-600 bw:text-neutral-300 mb-1">
                    Origin Stop
                  </label>
                  <select
                    value={tripOriginId}
                    onChange={(e) => setTripOriginId(Number(e.target.value))}
                    className="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                  >
                    {(backendStops.length > 0
                      ? backendStops
                      : [
                          { id: 1, name: 'Main Campus Gate 1', landmark: '' },
                          { id: 2, name: 'Engineering Block', landmark: '' },
                          { id: 4, name: 'City Railway Station', landmark: '' },
                          { id: 5, name: 'ISBT Bus Terminal', landmark: '' },
                        ]
                    ).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-600 bw:text-neutral-300 mb-1">
                    Destination Stop
                  </label>
                  <select
                    value={tripDestId}
                    onChange={(e) => setTripDestId(Number(e.target.value))}
                    className="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                  >
                    {(backendStops.length > 0
                      ? backendStops
                      : [
                          { id: 1, name: 'Main Campus Gate 1', landmark: '' },
                          { id: 2, name: 'Engineering Block', landmark: '' },
                          { id: 4, name: 'City Railway Station', landmark: '' },
                          { id: 5, name: 'ISBT Bus Terminal', landmark: '' },
                        ]
                    ).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-600 bw:text-neutral-300 mb-1">
                    Travel Date
                  </label>
                  <input
                    type="date"
                    required
                    value={tripDate}
                    onChange={(e) => setTripDate(e.target.value)}
                    className="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                  />
                </div>

                <div className="sm:col-span-3">
                  <select
                    value={tripMode}
                    onChange={(e) =>
                      setTripMode(e.target.value as 'all' | 'bus' | 'train')
                    }
                    className="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                  >
                    <option value="all">All Modes</option>
                    <option value="bus">Bus</option>
                    <option value="train">Train</option>
                  </select>
                </div>

                <div className="sm:col-span-6">
                  <input
                    type="text"
                    value={tripNotes}
                    onChange={(e) => setTripNotes(e.target.value)}
                    placeholder="Optional note (e.g. Saturday campus shuttle)"
                    className="w-full min-h-[38px] px-3 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs"
                  />
                </div>

                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    disabled={tripSaving}
                    className="w-full min-h-[38px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white bw:bg-white bw:text-black text-xs font-semibold disabled:opacity-60"
                  >
                    {tripSaving ? 'Saving...' : 'Log Trip'}
                  </button>
                </div>
              </form>

              {tripError && (
                <p className="text-xs font-semibold text-red-600 bw:text-white">
                  {tripError}
                </p>
              )}

              <div className="divide-y divide-slate-200 bw:divide-neutral-800 border border-slate-200 bw:border-neutral-800 rounded-xl">
                {historyLoading ? (
                  <div className="p-4 text-xs text-slate-500 flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Loading travel history...</span>
                  </div>
                ) : historyItems.length === 0 ? (
                  <div className="p-4 text-xs text-slate-500 bw:text-neutral-300">
                    {historyFilter === 'weekend'
                      ? 'No weekend trips recorded yet. Log a Saturday or Sunday date above.'
                      : 'No travel history recorded yet.'}
                  </div>
                ) : (
                  historyItems.map((h) => (
                    <div
                      key={h.id}
                      className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <p className="font-semibold text-slate-900 bw:text-white">
                          {h.origin_name} → {h.destination_name}
                        </p>
                        <p className="text-slate-500 bw:text-neutral-300 flex flex-wrap items-center gap-1.5 font-mono tabular-nums">
                          <Calendar className="w-3 h-3" />
                          <span>{h.travel_date}</span>
                          <span aria-hidden="true">·</span>
                          <span>{h.day_of_week}</span>
                          <span aria-hidden="true">·</span>
                          <span>{h.is_weekend ? 'Weekend' : 'Weekday'}</span>
                          {h.notes ? `· ${h.notes}` : ''}
                        </p>
                      </div>
                      <span className="font-mono uppercase text-[11px] font-semibold text-slate-600 bw:text-neutral-300">
                        {h.mode_filter}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Section 3: REST API Endpoint Directory */}
      <section className="bg-white bw:bg-black border border-slate-200 bw:border-white rounded-2xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <Database className="w-5 h-5 text-blue-900 bw:text-white mt-0.5 shrink-0" />
          <div>
            <h2 className="text-lg font-bold text-slate-900 bw:text-white">
              04. Backend REST API Reference
            </h2>
            <p className="text-xs text-slate-600 bw:text-neutral-300 mt-0.5">
              FastAPI + SQLite (`transit_helper.db`) endpoints separated from the commuter frontend UI.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 bw:border-neutral-800 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 bw:bg-neutral-950 border-b border-slate-200 bw:border-neutral-800 text-slate-700 bw:text-white">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Method</th>
                <th className="px-4 py-2.5 font-semibold">Endpoint</th>
                <th className="px-4 py-2.5 font-semibold">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bw:divide-neutral-800">
              {endpointRows.map((row) => (
                <tr key={row.path}>
                  <td className="px-4 py-2.5 font-mono font-semibold text-blue-900 bw:text-white whitespace-nowrap">
                    {row.method}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-900 bw:text-white whitespace-nowrap">
                    {row.path}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 bw:text-neutral-300">
                    {row.desc}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
