import { useMemo, useState } from 'react';
import {
  Accessibility,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Bus,
  Clock,
  Info,
  MapPin,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  TrainFront,
} from 'lucide-react';
import {
  CITIES,
  type DayType,
  type StopRecord,
  type TransitDatabase,
  addMinutesToTime24,
  findDirectRoutes,
  formatTime12h,
  getOrderedRouteStops,
  getRouteTerminals,
  timeToMinutes,
} from '../data/transitData';
import type { Language, TranslationDict } from '../data/translations';
import { CityTransitMap } from './CityTransitMap';
import { CrowdBadge } from './CrowdBadge';
import { RateStopModal, type StopRatingSubmission } from './RateStopModal';

interface RouteDetailsViewProps {
  data: TransitDatabase;
  lang: Language;
  t: TranslationDict;
  selectedRouteId: string;
  savedRouteIds: string[];
  onSelectRoute: (routeId: string) => void;
  onToggleSaveRoute: (routeId: string) => void;
  onRateStop: (submission: StopRatingSubmission) => void;
  onPlanThisRoute: (originStopId: string, destinationStopId: string) => void;
  onShareJourney: (summaryText: string) => void;
}

export function RouteDetailsView({
  data,
  lang,
  t,
  selectedRouteId,
  savedRouteIds,
  onSelectRoute,
  onToggleSaveRoute,
  onRateStop,
  onPlanThisRoute,
  onShareJourney,
}: RouteDetailsViewProps) {
  const [dayType, setDayType] = useState<DayType>('weekday');
  const [ratingStop, setRatingStop] = useState<StopRecord | null>(null);
  const [missedDepartureId, setMissedDepartureId] = useState<string | null>(null);

  const route =
    data.routes.find((r) => r.id === selectedRouteId) ?? data.routes[0];

  const cityMeta = CITIES.find((c) => c.id === route.city_id);
  const cityRoutes = useMemo(
    () => data.routes.filter((r) => r.city_id === route.city_id),
    [data.routes, route.city_id]
  );
  const cityStops = useMemo(
    () => data.stops.filter((s) => s.city_id === route.city_id),
    [data.stops, route.city_id]
  );

  const orderedStops = useMemo(
    () => getOrderedRouteStops(data, route.id),
    [data, route.id]
  );
  const terminals = useMemo(
    () => getRouteTerminals(data, route.id),
    [data, route.id]
  );

  const departures = useMemo(() => {
    const isWeekday = dayType === 'weekday';
    return data.departures
      .filter((d) => d.route_id === route.id && d.weekday === isWeekday)
      .sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
  }, [data.departures, route.id, dayType]);

  const isSaved = savedRouteIds.includes(route.id);

  const missedBusInfo = useMemo(() => {
    if (!missedDepartureId) return null;
    const idx = departures.findIndex((d) => d.id === missedDepartureId);
    if (idx === -1) return null;

    const missedDep = departures[idx];
    const nextOnThisRoute =
      idx + 1 < departures.length ? departures[idx + 1] : null;
    const missedMinutes = timeToMinutes(missedDep.time);

    const altMap = new Map<
      string,
      {
        routeId: string;
        routeCode: string;
        routeName: string;
        fromStopName: string;
        toStopName: string;
        nextDepTime24: string;
      }
    >();

    for (let i = 0; i < orderedStops.length; i++) {
      for (let j = i + 1; j < orderedStops.length; j++) {
        const matches = findDirectRoutes(
          data,
          orderedStops[i].stop_id,
          orderedStops[j].stop_id,
          dayType
        );
        for (const m of matches) {
          if (m.route.id === route.id || altMap.has(m.route.id)) continue;
          const nextAltDep = m.departures.find(
            (d) => timeToMinutes(d.stopDepartureTime24) >= missedMinutes
          );
          if (nextAltDep) {
            altMap.set(m.route.id, {
              routeId: m.route.id,
              routeCode: m.route.code,
              routeName: m.route.name,
              fromStopName: orderedStops[i].stop.name,
              toStopName: orderedStops[j].stop.name,
              nextDepTime24: nextAltDep.stopDepartureTime24,
            });
          }
        }
      }
    }

    return {
      missedDep,
      nextOnThisRoute,
      alternatives: Array.from(altMap.values()).sort(
        (a, b) => timeToMinutes(a.nextDepTime24) - timeToMinutes(b.nextDepTime24)
      ),
    };
  }, [missedDepartureId, departures, orderedStops, data, dayType, route.id]);

  const handleShareRoute = () => {
    const startName = terminals.startStop?.name ?? 'Origin';
    const endName = terminals.endStop?.name ?? 'Destination';
    const nextDep = departures[0] ? formatTime12h(departures[0].time) : 'Check timetable';
    const avgSafety =
      orderedStops.length > 0
        ? (
            orderedStops.reduce((sum, item) => sum + item.stop.safety_rating, 0) /
            orderedStops.length
          ).toFixed(1)
        : '4.5';
    const summary = `Public Transport Helper | ${route.label} | ${startName} → ${endName} | Next (${dayType}): ${nextDep} | Avg Stop Safety: ${avgSafety}★ | ${route.fare_note}`;
    onShareJourney(summary);
  };

  return (
    <div className="space-y-6">
      {/* Route Switcher Strip */}
      <div className="bg-white/90 bw:bg-black backdrop-blur-md border border-slate-200 bw:border-2 bw:border-white rounded-2xl p-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {cityMeta && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-900 bw:bg-white bw:text-black text-xs font-bold whitespace-nowrap shrink-0 mr-1">
              <MapPin className="w-3 h-3 shrink-0" />
              <span>{lang === 'hi' ? cityMeta.name_hi : cityMeta.name}</span>
            </span>
          )}
          <span className="text-xs font-semibold text-slate-500 bw:text-neutral-300 whitespace-nowrap shrink-0 mr-1">
            {t.switchRouteLabel}
          </span>
          {cityRoutes.map((r) => {
            const active = r.id === route.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  onSelectRoute(r.id);
                  setMissedDepartureId(null);
                }}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-900 text-white bw:bg-white bw:text-black'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 bw:bg-black bw:text-white bw:border bw:border-neutral-700 bw:hover:border-white'
                }`}
              >
                <span className="font-mono mr-1">{r.code}</span>
                <span className="hidden md:inline">{r.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Route Overview Header */}
      <section className="bg-white/90 bw:bg-black backdrop-blur-md border border-slate-200 bw:border-2 bw:border-white rounded-2xl shadow-sm bw:shadow-none p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`inline-flex items-center justify-center gap-1.5 min-w-[72px] h-9 px-3 rounded-lg text-white bw:bg-white bw:text-black font-mono text-sm font-bold tabular-nums ${
                  route.mode === 'Train' ? 'bg-emerald-800' : 'bg-blue-900'
                }`}
              >
                {route.mode === 'Train' ? (
                  <TrainFront className="w-4 h-4 shrink-0" />
                ) : (
                  <Bus className="w-4 h-4 shrink-0" />
                )}
                <span>{route.code}</span>
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 bw:text-white">
                {route.name}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-slate-700 bw:text-white">
              <span>{terminals.startStop?.name}</span>
              <ArrowRight className="w-4 h-4 text-emerald-700 bw:text-white shrink-0" />
              <span>{terminals.endStop?.name}</span>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 bw:text-neutral-300 tabular-nums">
              <span>{route.category}</span>
              <span aria-hidden="true">·</span>
              <span>{route.operator}</span>
              <span aria-hidden="true">·</span>
              <span>
                {terminals.stopCount} {t.stopsCountLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {terminals.durationMinutes} {t.minRideLabel}
              </span>
            </div>

            {/* Verified Accessibility Badges */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold ${
                  route.accessible
                    ? 'bg-blue-50 text-blue-900 border-blue-200 bw:bg-white bw:text-black bw:border-white'
                    : 'bg-slate-100 text-slate-700 border-slate-200 bw:bg-black bw:text-white bw:border-white bw:border-dashed'
                }`}
              >
                <Accessibility className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {route.accessible
                    ? t.wheelchairAccessible
                    : t.limitedAccessibility}
                </span>
              </span>
              <span className="text-xs text-slate-600 bw:text-neutral-300">
                {route.accessibility_features.join(' · ')}
              </span>
            </div>

            <p className="text-sm text-slate-600 bw:text-neutral-300 leading-relaxed pt-1">
              {route.summary}
            </p>

            <div className="pt-1 text-xs font-semibold text-emerald-800 bw:text-white">
              {route.fare_note}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleShareRoute}
              className="min-h-[44px] px-4 py-2 inline-flex items-center gap-2 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black hover:bg-slate-50 bw:hover:bg-white bw:hover:text-black text-xs font-semibold text-slate-800 bw:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Share2 className="w-4 h-4" />
              <span>{t.shareMyJourney}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSaveRoute(route.id)}
              className={`min-h-[44px] px-4 py-2 inline-flex items-center gap-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isSaved
                  ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100 bw:bg-white bw:text-black bw:border-white'
                  : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50 bw:bg-black bw:text-white bw:border-white'
              }`}
            >
              {isSaved ? (
                <BookmarkCheck className="w-4 h-4 text-amber-600 bw:text-black" />
              ) : (
                <Bookmark className="w-4 h-4 text-slate-500 bw:text-white" />
              )}
              <span>{isSaved ? t.saved : t.saveRoute}</span>
            </button>

            {terminals.startStop && terminals.endStop && (
              <button
                type="button"
                onClick={() =>
                  onPlanThisRoute(terminals.startStop!.id, terminals.endStop!.id)
                }
                className="min-h-[44px] px-4 py-2 inline-flex items-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white bw:bg-white bw:text-black bw:hover:bg-neutral-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <span>{t.planFullCorridor}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Interactive City Map Highlighting This Route */}
      <CityTransitMap
        cityId={route.city_id}
        stops={cityStops}
        routes={cityRoutes}
        routeStops={data.route_stops}
        t={t}
        originStopId={terminals.startStop?.id}
        destinationStopId={terminals.endStop?.id}
        highlightedRouteIds={[route.id]}
        compact
        onSelectRoute={(rid) => {
          onSelectRoute(rid);
          setMissedDepartureId(null);
        }}
      />

      {/* Main 2-Column Content: Vertical Metro-Style Stop Timeline + Static Timetable */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Vertical Metro-Style Stop Timeline */}
        <section
          aria-labelledby="stop-sequence-heading"
          className="lg:col-span-7 bg-white/90 bw:bg-black backdrop-blur-md border border-slate-200 bw:border-2 bw:border-white rounded-2xl shadow-sm bw:shadow-none p-5 sm:p-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-200 bw:border-white">
            <div>
              <h2
                id="stop-sequence-heading"
                className="text-lg font-bold text-slate-900 bw:text-white"
              >
                {t.timelineHeading}
              </h2>
              <p className="text-xs text-slate-500 bw:text-neutral-300 mt-0.5">
                {t.timelineSubheading}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bw:text-white shrink-0">
              <ShieldCheck className="w-4 h-4" />
              <span>{t.communitySafetyVerified}</span>
            </span>
          </div>

          <ol className="mt-5">
            {orderedStops.map((item, index) => {
              const isFirst = index === 0;
              const isLast = index === orderedStops.length - 1;
              const primaryTag = item.stop.safety_tags[0] ?? 'Well-Lit';

              return (
                <li
                  key={item.stop.id}
                  className="relative flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-6 last:pb-0"
                >
                  {/* Vertical Metro Line Connector */}
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className="absolute left-[15px] top-8 bottom-0 w-0.5 bg-blue-200 bw:bg-white"
                    />
                  )}

                  <div className="flex items-start gap-4 min-w-0">
                    <div className="relative z-10 flex flex-col items-center shrink-0 pt-0.5">
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center font-mono text-xs font-bold tabular-nums ring-4 ring-white bw:ring-black ${
                          isFirst
                            ? 'bg-emerald-700 text-white bw:bg-white bw:text-black'
                            : isLast
                            ? 'bg-blue-900 text-white bw:bg-white bw:text-black'
                            : 'bg-white text-slate-900 border-2 border-blue-600 bw:bg-black bw:text-white bw:border-white'
                        }`}
                      >
                        {item.sequence}
                      </span>
                    </div>

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 bw:text-white">
                          {item.stop.name}
                        </h3>
                        <span className="font-mono text-xs font-semibold text-slate-500 bw:text-neutral-300 tabular-nums">
                          {item.offset_minutes === 0
                            ? t.originBadge
                            : `+${item.offset_minutes} min`}
                        </span>
                        <span className="text-xs text-slate-500 bw:text-neutral-300">
                          · {item.stop.stop_type}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 bw:text-neutral-300 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 bw:text-white shrink-0" />
                        <span>
                          {t.nearPrefix} {item.stop.landmark}
                        </span>
                      </p>

                      {/* Safe Stop Rating Badge + Accessibility Info */}
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 bw:bg-white bw:text-black bw:border-white tabular-nums">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500 bw:fill-black bw:text-black shrink-0" />
                          <span>{item.stop.safety_rating.toFixed(1)}</span>
                          <span aria-hidden="true">•</span>
                          <span>{primaryTag}</span>
                        </span>

                        <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-800 bw:text-white">
                          <Accessibility className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {item.stop.accessible
                              ? item.stop.accessibility_features[0]
                              : t.limitedAccessibility}
                          </span>
                        </span>
                      </div>

                      <p className="text-xs text-slate-500 bw:text-neutral-300 tabular-nums">
                        {item.stop.safety_tags.slice(1).join(' · ')}
                        {item.stop.safety_tags.length > 1 ? ' · ' : ''}
                        {item.stop.rating_count} {t.ratingsCountLabel}
                      </p>
                    </div>
                  </div>

                  <div className="pl-12 sm:pl-0 shrink-0">
                    <button
                      type="button"
                      onClick={() => setRatingStop(item.stop)}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bw:border-white bg-white bw:bg-black hover:bg-slate-50 bw:hover:bg-white bw:hover:text-black text-xs font-semibold text-slate-800 bw:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Star className="w-3.5 h-3.5 text-amber-500 bw:text-current" />
                      <span>{t.rateStop}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Static Timetable + Missed Bus Helper */}
        <section
          aria-labelledby="timetable-heading"
          className="lg:col-span-5 bg-white/90 bw:bg-black backdrop-blur-md border border-slate-200 bw:border-2 bw:border-white rounded-2xl shadow-sm bw:shadow-none p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-col gap-3 pb-4 border-b border-slate-200 bw:border-white">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="timetable-heading"
                className="text-lg font-bold text-slate-900 bw:text-white"
              >
                {t.timetableHeading}
              </h2>
              <Clock className="w-4 h-4 text-slate-400 bw:text-white shrink-0" />
            </div>

            <div
              role="group"
              aria-label="Timetable day selector"
              className="grid grid-cols-2 p-1 bg-slate-100 bw:bg-black bw:border bw:border-white rounded-xl"
            >
              <button
                type="button"
                onClick={() => {
                  setDayType('weekday');
                  setMissedDepartureId(null);
                }}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  dayType === 'weekday'
                    ? 'bg-slate-900 text-white bw:bg-white bw:text-black'
                    : 'text-slate-600 hover:text-slate-900 bw:text-white'
                }`}
              >
                {t.weekday}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDayType('weekend');
                  setMissedDepartureId(null);
                }}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  dayType === 'weekend'
                    ? 'bg-slate-900 text-white bw:bg-white bw:text-black'
                    : 'text-slate-600 hover:text-slate-900 bw:text-white'
                }`}
              >
                {t.weekend}
              </button>
            </div>

            <p className="text-xs text-slate-500 bw:text-neutral-300 flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{t.crowdDisclaimer}</span>
            </p>
          </div>

          {missedBusInfo && (
            <div
              role="status"
              className="p-4 rounded-xl bg-amber-50 bw:bg-black border border-amber-200 bw:border-2 bw:border-white space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-amber-700 bw:text-white shrink-0 mt-0.5" />
                  <p className="text-xs sm:text-sm text-slate-900 bw:text-white">
                    <span className="font-bold">{t.missedHelperTitle}</span>{' '}
                    {missedBusInfo.nextOnThisRoute ? (
                      <>
                        {route.label} →{' '}
                        <span className="font-mono font-bold tabular-nums text-emerald-800 bw:text-white underline">
                          {formatTime12h(missedBusInfo.nextOnThisRoute.time)}
                        </span>{' '}
                        ({missedBusInfo.nextOnThisRoute.crowd_level})
                      </>
                    ) : (
                      <span>{t.noLaterDepartures}</span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMissedDepartureId(null)}
                  className="text-xs font-semibold text-slate-600 bw:text-white hover:text-slate-900 underline shrink-0"
                >
                  {t.clear}
                </button>
              </div>

              {missedBusInfo.alternatives.length > 0 && (
                <div className="space-y-1.5 pt-1 border-t border-amber-200/80 bw:border-neutral-700">
                  <p className="text-xs font-semibold text-slate-700 bw:text-neutral-200">
                    {t.overlappingAlts}
                  </p>
                  <div className="space-y-1.5">
                    {missedBusInfo.alternatives.map((alt) => (
                      <button
                        key={alt.routeId}
                        type="button"
                        onClick={() => {
                          onSelectRoute(alt.routeId);
                          setMissedDepartureId(null);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg bg-white bw:bg-black border border-amber-300 bw:border-white hover:border-slate-500 text-xs flex items-center justify-between gap-2 transition-colors"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-bold text-slate-900 bw:text-white mr-1.5">
                            {alt.routeCode}
                          </span>
                          <span className="font-semibold text-slate-800 bw:text-white">
                            {alt.routeName}
                          </span>
                          <div className="text-[11px] text-slate-500 bw:text-neutral-300 truncate">
                            {alt.fromStopName} → {alt.toStopName}
                          </div>
                        </div>
                        <span className="font-mono font-bold tabular-nums text-emerald-800 bw:text-white shrink-0">
                          {formatTime12h(alt.nextDepTime24)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="divide-y divide-slate-100 bw:divide-neutral-800 border border-slate-200 bw:border-white rounded-xl overflow-hidden">
            {departures.map((dep) => {
              const isMissed = missedBusInfo?.missedDep.id === dep.id;
              const isNextUp = missedBusInfo?.nextOnThisRoute?.id === dep.id;
              const endArrival24 = addMinutesToTime24(
                dep.time,
                terminals.durationMinutes
              );

              return (
                <div
                  key={dep.id}
                  className={`px-3.5 py-3 flex flex-col gap-2 transition-colors ${
                    isNextUp
                      ? 'bg-emerald-50/90 bw:bg-neutral-900'
                      : isMissed
                      ? 'bg-slate-100/80 bw:bg-neutral-950 opacity-65'
                      : 'bg-white bw:bg-black'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-sm font-bold tabular-nums text-slate-900 bw:text-white">
                        {formatTime12h(dep.time)}
                      </span>
                      <span className="text-xs text-slate-400 mx-1.5">→</span>
                      <span className="font-mono text-xs text-slate-600 bw:text-neutral-300 tabular-nums">
                        {formatTime12h(endArrival24)}
                      </span>
                    </div>

                    <CrowdBadge level={dep.crowd_level} t={t} compact />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    {isNextUp ? (
                      <span className="text-xs font-bold text-emerald-800 bw:text-white">
                        {t.nextAvailable}
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-500 bw:text-neutral-400 truncate">
                        {t.departsPrefix} {terminals.startStop?.name}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => setMissedDepartureId(dep.id)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        isMissed
                          ? 'bg-amber-100 border-amber-300 text-amber-900 bw:bg-white bw:text-black bw:border-white'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-amber-400 hover:bg-amber-50 bw:bg-black bw:text-white bw:border-white bw:hover:bg-white bw:hover:text-black'
                      }`}
                    >
                      {isMissed
                        ? t.markedMissed
                        : route.mode === 'Train'
                        ? t.missedThisTrain
                        : t.missedThisBus}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {ratingStop && (
        <RateStopModal
          stops={cityStops}
          initialStopId={ratingStop.id}
          lockStopSelection
          t={t}
          onClose={() => setRatingStop(null)}
          onSubmit={onRateStop}
        />
      )}
    </div>
  );
}
