import { useEffect, useMemo, useState } from 'react';
import {
  Accessibility,
  AlertTriangle,
  ArrowRight,
  Bus,
  Check,
  CheckCircle2,
  Edit3,
  GraduationCap,
  HeartHandshake,
  Lightbulb,
  MapPin,
  Moon,
  PhoneCall,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  TrainFront,
  UserCheck,
} from 'lucide-react';
import {
  CITIES,
  type CityId,
  type EmergencyContactRecord,
  type TransitDatabase,
  formatTime12h,
  getOrderedRouteStops,
  timeToMinutes,
} from '../data/transitData';
import type { Language, TranslationDict } from '../data/translations';
import { RateStopModal, type StopRatingSubmission } from './RateStopModal';
import { type DialTarget, SosConfirmModal } from './SosConfirmModal';

interface EmergencySafetyViewProps {
  data: TransitDatabase;
  cityId: CityId;
  lang: Language;
  t: TranslationDict;
  activeRouteId: string;
  activeOriginStopId: string;
  activeDestinationStopId: string;
  onChangeCity: (cityId: CityId) => void;
  onRateStop: (submission: StopRatingSubmission) => void;
  onShareJourney: (summaryText: string) => void;
  onSaveEmergencyContacts: (contacts: EmergencyContactRecord[]) => void;
  onViewRouteDetails: (routeId: string) => void;
}

export function EmergencySafetyView({
  data,
  cityId,
  lang,
  t,
  activeRouteId,
  activeOriginStopId,
  activeDestinationStopId,
  onChangeCity,
  onRateStop,
  onShareJourney,
  onSaveEmergencyContacts,
  onViewRouteDetails,
}: EmergencySafetyViewProps) {
  const [dialTarget, setDialTarget] = useState<DialTarget | null>(null);
  const [tipsTab, setTipsTab] = useState<'day' | 'night'>('day');
  const [isRatingModalOpen, setIsRatingModalOpen] = useState(false);

  const cityStops = useMemo(
    () => data.stops.filter((s) => s.city_id === cityId),
    [data.stops, cityId]
  );
  const cityRoutes = useMemo(
    () => data.routes.filter((r) => r.city_id === cityId),
    [data.routes, cityId]
  );

  // Share My Journey state (defaults to active route/stops in selected city)
  const [shareRouteId, setShareRouteId] = useState<string>(() => {
    const valid = cityRoutes.some((r) => r.id === activeRouteId);
    return valid ? activeRouteId : cityRoutes[0]?.id ?? activeRouteId;
  });

  useEffect(() => {
    if (!cityRoutes.some((r) => r.id === shareRouteId)) {
      const validActive = cityRoutes.some((r) => r.id === activeRouteId);
      setShareRouteId(
        validActive ? activeRouteId : cityRoutes[0]?.id ?? activeRouteId
      );
    }
  }, [cityId, cityRoutes, activeRouteId, shareRouteId]);

  const orderedShareStops = useMemo(
    () => getOrderedRouteStops(data, shareRouteId),
    [data, shareRouteId]
  );

  const [shareOriginId, setShareOriginId] = useState<string>(activeOriginStopId);
  const [shareDestId, setShareDestId] = useState<string>(activeDestinationStopId);

  useEffect(() => {
    const hasOrigin = orderedShareStops.some((s) => s.stop_id === shareOriginId);
    const hasDest = orderedShareStops.some((s) => s.stop_id === shareDestId);
    if (!hasOrigin && orderedShareStops.length >= 1) {
      setShareOriginId(orderedShareStops[0].stop_id);
    }
    if (!hasDest && orderedShareStops.length >= 2) {
      setShareDestId(orderedShareStops[orderedShareStops.length - 1].stop_id);
    }
  }, [orderedShareStops, shareOriginId, shareDestId]);

  const [showAccessibleOnly, setShowAccessibleOnly] = useState(true);
  const [isEditingNumbers, setIsEditingNumbers] = useState(false);
  const [draftNumbers, setDraftNumbers] = useState<Record<string, string>>({});

  useEffect(() => {
    const map: Record<string, string> = {};
    for (const c of data.emergency_contacts) {
      map[c.id] = c.number;
    }
    setDraftNumbers(map);
  }, [data.emergency_contacts]);

  const shareRoute =
    cityRoutes.find((r) => r.id === shareRouteId) ??
    cityRoutes[0] ??
    data.routes[0];
  const shareOriginStop =
    cityStops.find((s) => s.id === shareOriginId) ??
    orderedShareStops[0]?.stop;
  const shareDestStop =
    cityStops.find((s) => s.id === shareDestId) ??
    orderedShareStops[orderedShareStops.length - 1]?.stop;

  const nextShareDeparture = useMemo(() => {
    const deps = data.departures
      .filter((d) => d.route_id === shareRoute.id && d.weekday)
      .sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
    return deps[0] ? formatTime12h(deps[0].time) : 'Check timetable';
  }, [data.departures, shareRoute.id]);

  const handleCopyShareCard = () => {
    const msg = `Safe Journey Update (Public Transport Helper): Taking ${shareRoute.label} from ${shareOriginStop?.name ?? 'Origin'} to ${shareDestStop?.name ?? 'Destination'}. Next Departure: ${nextShareDeparture}. Boarding stop safety score: ${shareOriginStop?.safety_rating.toFixed(1) ?? '4.5'}★.`;
    onShareJourney(msg);
  };

  const handleSaveNumbers = () => {
    const updated = data.emergency_contacts.map((c) => ({
      ...c,
      number: draftNumbers[c.id]?.trim() || c.number,
    }));
    onSaveEmergencyContacts(updated);
    setIsEditingNumbers(false);
  };

  const accessibleRoutesList = useMemo(
    () =>
      showAccessibleOnly
        ? cityRoutes.filter((r) => r.accessible)
        : cityRoutes,
    [cityRoutes, showAccessibleOnly]
  );

  const primarySosContacts = data.emergency_contacts.filter(
    (c) => c.is_primary_sos
  );

  return (
    <div className="space-y-8">
      {/* Page Header + City Filter */}
      <section className="bg-white bw:bg-black border border-blue-100 bw:border-2 bw:border-white rounded-2xl shadow-sm bw:shadow-none p-5 sm:p-7 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-50 bw:bg-white border border-red-200 bw:border-white flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5 text-red-600 bw:text-black" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-blue-950 bw:text-white text-balance">
              {t.emgPageTitle}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 bw:text-neutral-300 mt-1">
              {t.emgPageSubtitle}
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 bw:border-neutral-800 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-900 bw:text-white mr-1">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span>{t.cityLabel}</span>
          </span>
          <div
            role="group"
            aria-label={t.cityLabel}
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 bw:bg-black bw:border bw:border-white rounded-xl"
          >
            {CITIES.map((city) => {
              const active = city.id === cityId;
              return (
                <button
                  key={city.id}
                  type="button"
                  onClick={() => onChangeCity(city.id)}
                  aria-pressed={active}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-blue-900 text-white shadow-xs bw:bg-white bw:text-black'
                      : 'text-slate-700 hover:text-slate-950 bw:text-white'
                  }`}
                >
                  {lang === 'hi' ? city.name_hi : city.name}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 1: Emergency SOS */}
      <section
        aria-labelledby="sos-section-title"
        className="bg-white bw:bg-black border-2 border-red-200 bw:border-white rounded-2xl shadow-sm bw:shadow-none overflow-hidden"
      >
        <div className="p-5 sm:p-7 bg-gradient-to-r from-red-50 via-white to-white bw:bg-none bw:bg-black border-b border-red-100 bw:border-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div
              id="sos-section-title"
              className="inline-flex items-center gap-2 text-xs font-bold text-red-700 bw:text-white"
            >
              <AlertTriangle className="w-4 h-4" />
              <span>{t.sosBannerTitle}</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-700 bw:text-neutral-200 leading-relaxed">
              {t.sosDisclaimer}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              setDialTarget({
                serviceName:
                  lang === 'hi'
                    ? primarySosContacts[0]?.service_name_hi ?? 'Police Emergency'
                    : primarySosContacts[0]?.service_name ?? 'Police Emergency',
                number: primarySosContacts[0]?.number ?? '112',
              })
            }
            className="min-h-[54px] px-7 py-3.5 rounded-xl bg-red-600 hover:bg-red-700 active:scale-[0.99] text-white bw:bg-white bw:text-black bw:hover:bg-neutral-200 text-base font-extrabold shadow-md bw:shadow-none inline-flex items-center justify-center gap-2.5 transition-all whitespace-nowrap shrink-0"
          >
            <PhoneCall className="w-5 h-5" />
            <span>{t.sosButtonLabel}</span>
          </button>
        </div>

        <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {primarySosContacts.map((contact) => {
            const name =
              lang === 'hi' ? contact.service_name_hi : contact.service_name;
            const desc =
              lang === 'hi' ? contact.description_hi : contact.description;
            return (
              <button
                key={contact.id}
                type="button"
                onClick={() =>
                  setDialTarget({ serviceName: name, number: contact.number })
                }
                className="text-left p-4 rounded-xl border border-slate-200 bw:border-white bg-slate-50/70 bw:bg-black hover:border-red-400 hover:bg-red-50/40 bw:hover:bg-white bw:hover:text-black transition-colors flex flex-col justify-between gap-2 min-h-[96px]"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800 bw:text-current">
                    {name}
                  </span>
                  <PhoneCall className="w-4 h-4 text-red-600 bw:text-current shrink-0" />
                </div>
                <div className="font-mono text-xl font-extrabold tabular-nums text-red-700 bw:text-current">
                  {contact.number}
                </div>
                <div className="text-[11px] text-slate-500 bw:text-current opacity-85 line-clamp-2">
                  {desc}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 2: Safety Tips (Daytime vs Nighttime + Women, Seniors, Students) */}
      <section
        aria-labelledby="safety-tips-title"
        className="bg-white bw:bg-black border border-slate-200 bw:border-2 bw:border-white rounded-2xl shadow-sm bw:shadow-none p-5 sm:p-7 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2
            id="safety-tips-title"
            className="text-xl font-bold text-blue-950 bw:text-white"
          >
            {t.safetyTipsTitle}
          </h2>

          <div
            role="tablist"
            aria-label={t.safetyTipsTitle}
            className="inline-flex p-1 bg-slate-100 bw:bg-black bw:border bw:border-white rounded-xl self-start sm:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tipsTab === 'day'}
              onClick={() => setTipsTab('day')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                tipsTab === 'day'
                  ? 'bg-blue-900 text-white bw:bg-white bw:text-black'
                  : 'text-slate-700 hover:text-slate-900 bw:text-white'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>{t.daytimeTipsTab}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tipsTab === 'night'}
              onClick={() => setTipsTab('night')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                tipsTab === 'night'
                  ? 'bg-blue-900 text-white bw:bg-white bw:text-black'
                  : 'text-slate-700 hover:text-slate-900 bw:text-white'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>{t.nighttimeTipsTab}</span>
            </button>
          </div>
        </div>

        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(tipsTab === 'day' ? t.dayTipsList : t.nightTipsList).map((tip) => (
            <li
              key={tip}
              className="p-4 rounded-xl bg-blue-50/50 bw:bg-black border border-blue-100 bw:border-white flex items-start gap-3 text-sm text-slate-800 bw:text-white leading-relaxed"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-700 bw:text-white shrink-0 mt-1" />
              <span>{tip}</span>
            </li>
          ))}
        </ul>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div className="p-4 rounded-xl border border-slate-200 bw:border-white bg-white bw:bg-black space-y-2">
            <div className="flex items-center gap-2 text-blue-900 bw:text-white font-bold text-sm">
              <HeartHandshake className="w-4 h-4 shrink-0" />
              <h3>{t.guidanceWomenTitle}</h3>
            </div>
            <p className="text-xs text-slate-600 bw:text-neutral-300 leading-relaxed">
              {t.guidanceWomenBody}
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bw:border-white bg-white bw:bg-black space-y-2">
            <div className="flex items-center gap-2 text-blue-900 bw:text-white font-bold text-sm">
              <UserCheck className="w-4 h-4 shrink-0" />
              <h3>{t.guidanceSeniorTitle}</h3>
            </div>
            <p className="text-xs text-slate-600 bw:text-neutral-300 leading-relaxed">
              {t.guidanceSeniorBody}
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bw:border-white bg-white bw:bg-black space-y-2">
            <div className="flex items-center gap-2 text-blue-900 bw:text-white font-bold text-sm">
              <GraduationCap className="w-4 h-4 shrink-0" />
              <h3>{t.guidanceStudentTitle}</h3>
            </div>
            <p className="text-xs text-slate-600 bw:text-neutral-300 leading-relaxed">
              {t.guidanceStudentBody}
            </p>
          </div>
        </div>
      </section>

      {/* SECTION 3: Safe Bus Stop & Station Ratings */}
      <section
        aria-labelledby="safe-stops-title"
        className="bg-white bw:bg-black border border-slate-200 bw:border-2 bw:border-white rounded-2xl shadow-sm bw:shadow-none p-5 sm:p-7 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2
              id="safe-stops-title"
              className="text-xl font-bold text-blue-950 bw:text-white"
            >
              {t.safeStopsTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 bw:text-neutral-300 mt-1">
              {t.safeStopsSubtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsRatingModalOpen(true)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white bw:bg-white bw:text-black bw:hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Star className="w-4 h-4 fill-amber-400 text-amber-400 bw:fill-black bw:text-black" />
            <span>{t.submitSampleRatingBtn}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {cityStops.slice(0, 6).map((stop) => (
            <div
              key={stop.id}
              className="p-4 rounded-xl border border-slate-200 bw:border-white bg-slate-50/60 bw:bg-black space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 bw:text-white truncate">
                    {stop.name}
                  </h3>
                  <p className="text-xs text-slate-500 bw:text-neutral-300 truncate">
                    {stop.stop_type} · {stop.landmark}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 bw:bg-white bw:text-black bw:border-white tabular-nums shrink-0">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500 bw:fill-black bw:text-black" />
                  <span>{stop.safety_rating.toFixed(1)}</span>
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-slate-600 bw:text-neutral-300">
                    <Lightbulb className="w-3.5 h-3.5 text-amber-500 bw:text-white" />
                    <span>{t.lightingLabel}</span>
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 bw:text-white">
                    {stop.lighting_score.toFixed(1)} / 5
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-slate-600 bw:text-neutral-300">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600 bw:text-white" />
                    <span>{t.cleanlinessLabel}</span>
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 bw:text-white">
                    {stop.cleanliness_score.toFixed(1)} / 5
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-slate-600 bw:text-neutral-300">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 bw:text-white" />
                    <span>{t.safetyLabel}</span>
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 bw:text-white">
                    {stop.safety_score.toFixed(1)} / 5
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 4 & SECTION 5 Side-by-Side on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* SECTION 4: Share My Journey */}
        <section
          aria-labelledby="share-journey-title"
          className="lg:col-span-5 bg-white bw:bg-black border border-slate-200 bw:border-2 bw:border-white rounded-2xl shadow-sm bw:shadow-none p-5 sm:p-6 space-y-4"
        >
          <div>
            <h2
              id="share-journey-title"
              className="text-xl font-bold text-blue-950 bw:text-white"
            >
              {t.shareSectionTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 bw:text-neutral-300 mt-1">
              {t.shareSectionSubtitle}
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="share-route-select"
                className="block text-xs font-semibold text-slate-700 bw:text-white mb-1"
              >
                {t.shareRouteSelectLabel}
              </label>
              <select
                id="share-route-select"
                value={shareRoute.id}
                onChange={(e) => setShareRouteId(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs sm:text-sm font-medium text-slate-900 bw:text-white"
              >
                {cityRoutes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="share-origin-select"
                  className="block text-xs font-semibold text-slate-700 bw:text-white mb-1"
                >
                  {t.shareOriginLabel}
                </label>
                <select
                  id="share-origin-select"
                  value={shareOriginStop?.id ?? ''}
                  onChange={(e) => setShareOriginId(e.target.value)}
                  className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs font-medium text-slate-900 bw:text-white"
                >
                  {orderedShareStops.map((s) => (
                    <option key={s.stop_id} value={s.stop_id}>
                      {s.stop.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="share-dest-select"
                  className="block text-xs font-semibold text-slate-700 bw:text-white mb-1"
                >
                  {t.shareDestLabel}
                </label>
                <select
                  id="share-dest-select"
                  value={shareDestStop?.id ?? ''}
                  onChange={(e) => setShareDestId(e.target.value)}
                  className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-xs font-medium text-slate-900 bw:text-white"
                >
                  {orderedShareStops.map((s) => (
                    <option key={s.stop_id} value={s.stop_id}>
                      {s.stop.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-blue-50/70 bw:bg-black border border-blue-200 bw:border-white space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-slate-600 bw:text-neutral-300">
                {t.shareRouteSelectLabel}
              </span>
              <span className="font-bold text-blue-950 bw:text-white text-right">
                {shareRoute.label}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-600 bw:text-neutral-300">
                {t.shareOriginLabel}
              </span>
              <span className="font-semibold text-slate-900 bw:text-white">
                {shareOriginStop?.name}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-600 bw:text-neutral-300">
                {t.shareDestLabel}
              </span>
              <span className="font-semibold text-slate-900 bw:text-white">
                {shareDestStop?.name}
              </span>
            </div>
            <div className="flex justify-between gap-2 pt-1 border-t border-blue-200/70 bw:border-neutral-800">
              <span className="text-slate-600 bw:text-neutral-300">
                {t.shareNextDepLabel}
              </span>
              <span className="font-mono font-bold tabular-nums text-emerald-800 bw:text-white">
                {nextShareDeparture}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyShareCard}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white bw:bg-white bw:text-black bw:hover:bg-neutral-200 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Share2 className="w-4 h-4 shrink-0" />
            <span>{t.copyJourneyBtn}</span>
          </button>
        </section>

        {/* SECTION 5: Accessibility Assistance */}
        <section
          aria-labelledby="acc-assistance-title"
          className="lg:col-span-7 bg-white bw:bg-black border border-slate-200 bw:border-2 bw:border-white rounded-2xl shadow-sm bw:shadow-none p-5 sm:p-6 space-y-5"
        >
          <div>
            <h2
              id="acc-assistance-title"
              className="text-xl font-bold text-blue-950 bw:text-white"
            >
              {t.accSectionTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 bw:text-neutral-300 mt-1">
              {t.accSectionSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {[
              { title: t.accCard1Title, body: t.accCard1Body },
              { title: t.accCard2Title, body: t.accCard2Body },
              { title: t.accCard3Title, body: t.accCard3Body },
              { title: t.accCard4Title, body: t.accCard4Body },
            ].map((card) => (
              <div
                key={card.title}
                className="p-3.5 rounded-xl border border-slate-200 bw:border-white bg-slate-50/70 bw:bg-black space-y-1.5"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-blue-900 bw:text-white">
                  <Accessibility className="w-4 h-4 shrink-0" />
                  <h3>{card.title}</h3>
                </div>
                <p className="text-xs text-slate-600 bw:text-neutral-300 leading-relaxed">
                  {card.body}
                </p>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-100 bw:border-neutral-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 bw:text-white">
                {t.accVerifiedRoutesTitle}
              </h3>
              <button
                type="button"
                onClick={() => setShowAccessibleOnly((v) => !v)}
                aria-pressed={showAccessibleOnly}
                className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-semibold transition-colors ${
                  showAccessibleOnly
                    ? 'bg-blue-900 text-white border-blue-900 bw:bg-white bw:text-black bw:border-white'
                    : 'bg-white text-slate-700 border-slate-300 bw:bg-black bw:text-white bw:border-white'
                }`}
              >
                {t.accShowOnlyToggle}
              </button>
            </div>

            <div className="divide-y divide-slate-100 bw:divide-neutral-800 border border-slate-200 bw:border-white rounded-xl overflow-hidden">
              {accessibleRoutesList.map((r) => (
                <div
                  key={r.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white bw:bg-black"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 font-mono text-xs font-bold px-2 py-0.5 rounded text-white bw:bg-white bw:text-black ${
                          r.mode === 'Train' ? 'bg-emerald-800' : 'bg-blue-900'
                        }`}
                      >
                        {r.mode === 'Train' ? (
                          <TrainFront className="w-3 h-3 shrink-0" />
                        ) : (
                          <Bus className="w-3 h-3 shrink-0" />
                        )}
                        <span>{r.code}</span>
                      </span>
                      <span className="text-xs sm:text-sm font-semibold text-slate-900 bw:text-white truncate">
                        {r.name}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 bw:text-neutral-300 truncate mt-0.5">
                      {r.accessibility_features.join(' · ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onViewRouteDetails(r.id)}
                    className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-300 bw:border-white text-xs font-semibold text-blue-900 bw:text-white hover:bg-blue-50 bw:hover:bg-white bw:hover:text-black inline-flex items-center gap-1 shrink-0"
                  >
                    <span>{t.viewDetails}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* SECTION 6: Emergency Help Cards (Editable & Saved to localStorage) */}
      <section
        aria-labelledby="help-cards-title"
        className="bg-white bw:bg-black border border-slate-200 bw:border-2 bw:border-white rounded-2xl shadow-sm bw:shadow-none p-5 sm:p-7 space-y-5"
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                id="help-cards-title"
                className="text-xl font-bold text-blue-950 bw:text-white"
              >
                {t.helpCardsTitle}
              </h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-900 bw:bg-white bw:text-black bw:border-white">
                {t.verifyBadge}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 bw:text-neutral-300">
              {t.helpCardsSubtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              isEditingNumbers ? handleSaveNumbers() : setIsEditingNumbers(true)
            }
            className={`min-h-[42px] px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 self-start md:self-auto ${
              isEditingNumbers
                ? 'bg-emerald-700 border-emerald-700 text-white bw:bg-white bw:text-black bw:border-white'
                : 'bg-white border-blue-300 text-blue-900 hover:bg-blue-50 bw:bg-black bw:text-white bw:border-white bw:hover:bg-white bw:hover:text-black'
            }`}
          >
            {isEditingNumbers ? (
              <>
                <Check className="w-4 h-4" />
                <span>{t.saveNumbersBtn}</span>
              </>
            ) : (
              <>
                <Edit3 className="w-4 h-4" />
                <span>{t.editNumbersBtn}</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.emergency_contacts.map((contact) => {
            const name =
              lang === 'hi' ? contact.service_name_hi : contact.service_name;
            const desc =
              lang === 'hi' ? contact.description_hi : contact.description;

            return (
              <div
                key={contact.id}
                className="p-4 rounded-xl border border-blue-200 bw:border-white bg-blue-50/40 bw:bg-black flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-blue-950 bw:text-white">
                    {name}
                  </h3>
                  <p className="text-xs text-slate-600 bw:text-neutral-300 leading-relaxed">
                    {desc}
                  </p>
                </div>

                {isEditingNumbers ? (
                  <div>
                    <label
                      htmlFor={`edit-contact-${contact.id}`}
                      className="sr-only"
                    >
                      {name}
                    </label>
                    <input
                      id={`edit-contact-${contact.id}`}
                      type="text"
                      value={draftNumbers[contact.id] ?? contact.number}
                      onChange={(e) =>
                        setDraftNumbers((prev) => ({
                          ...prev,
                          [contact.id]: e.target.value,
                        }))
                      }
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-blue-400 bw:border-white bg-white bw:bg-black font-mono text-sm font-bold text-slate-900 bw:text-white"
                    />
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-blue-100 bw:border-neutral-800">
                    <span className="font-mono text-lg font-extrabold tabular-nums text-blue-900 bw:text-white">
                      {contact.number}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDialTarget({
                          serviceName: name,
                          number: contact.number,
                        })
                      }
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white bw:bg-white bw:text-black text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>{t.sosTapToCall}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {dialTarget && (
        <SosConfirmModal
          target={dialTarget}
          t={t}
          onClose={() => setDialTarget(null)}
        />
      )}

      {isRatingModalOpen && (
        <RateStopModal
          stops={cityStops}
          t={t}
          onClose={() => setIsRatingModalOpen(false)}
          onSubmit={onRateStop}
        />
      )}
    </div>
  );
}
