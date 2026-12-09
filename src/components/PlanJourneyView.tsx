import { useEffect, useMemo, useState } from 'react';
import {
  Accessibility,
  ArrowLeftRight,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Bus,
  Clock,
  Info,
  MapPin,
  Route as RouteIcon,
  Search,
  Share2,
  Sparkles,
  Ticket,
  TrainFront,
} from 'lucide-react';
import {
  CITIES,
  type CityId,
  type DayType,
  type DirectRouteMatch,
  type RiderType,
  type TransitDatabase,
  type TransitMode,
  calculateFareForRider,
  findDirectRoutes,
  formatTime12h,
  timeToMinutes,
} from '../data/transitData';
import type { Language, TranslationDict } from '../data/translations';
import { CityTransitMap } from './CityTransitMap';
import { CrowdBadge } from './CrowdBadge';
import { StopCombobox } from './StopCombobox';

interface PlanJourneyViewProps {
  data: TransitDatabase;
  cityId: CityId;
  lang: Language;
  t: TranslationDict;
  savedRouteIds: string[];
  originStopId: string;
  destinationStopId: string;
  onChangeCity: (cityId: CityId) => void;
  onChangeOrigin: (id: string) => void;
  onChangeDestination: (id: string) => void;
  onToggleSaveRoute: (routeId: string) => void;
  onViewRouteDetails: (routeId: string) => void;
  onShareJourney: (summaryText: string) => void;
}

interface MissedBusState {
  routeId: string;
  missedDepartureId: string;
  missedTime24: string;
}

const POPULAR_TRIPS_BY_CITY: Record<
  CityId,
  Array<{ label: string; originId: string; destId: string }>
> = {
  delhi: [
    { label: 'Kashmere Gate → Rajiv Chowk', originId: 'D_S1', destId: 'D_S4' },
    { label: 'New Delhi Rly → IGI Airport T3', originId: 'D_S3', destId: 'D_S10' },
    { label: 'Rajiv Chowk → Noida Sec 18', originId: 'D_S4', destId: 'D_S9' },
    { label: 'Kashmere Gate → Hauz Khas', originId: 'D_S1', destId: 'D_S7' },
  ],
  bengaluru: [
    { label: 'Majestic → Whitefield', originId: 'B_S1', destId: 'B_S4' },
    { label: 'KIA Airport → Majestic', originId: 'B_S9', destId: 'B_S1' },
    { label: 'Yeshwantpur → Jayanagar', originId: 'B_S5', destId: 'B_S6' },
    { label: 'Indiranagar → Jayanagar', originId: 'B_S3', destId: 'B_S6' },
  ],
  mumbai: [
    { label: 'Churchgate → Andheri', originId: 'M_S2', destId: 'M_S6' },
    { label: 'CSMT → Thane', originId: 'M_S1', destId: 'M_S9' },
    { label: 'CSMT → CSMIA Airport T2', originId: 'M_S1', destId: 'M_S7' },
    { label: 'Andheri → Ghatkopar', originId: 'M_S6', destId: 'M_S8' },
  ],
};

export function PlanJourneyView({
  data,
  cityId,
  lang,
  t,
  savedRouteIds,
  originStopId,
  destinationStopId,
  onChangeCity,
  onChangeOrigin,
  onChangeDestination,
  onToggleSaveRoute,
  onViewRouteDetails,
  onShareJourney,
}: PlanJourneyViewProps) {
  const [dayType, setDayType] = useState<DayType>('weekday');
  const [modeFilter, setModeFilter] = useState<'All' | TransitMode>('All');
  const [riderType, setRiderType] = useState<RiderType>('standard');
  const [appliedQuery, setAppliedQuery] = useState({
    originId: originStopId,
    destId: destinationStopId,
  });
  const [missedBus, setMissedBus] = useState<MissedBusState | null>(null);
  const [validationMessage, setValidationMessage] = useState<string>('');

  const cityStops = useMemo(
    () => data.stops.filter((s) => s.city_id === cityId),
    [data.stops, cityId]
  );
  const cityRoutes = useMemo(
    () => data.routes.filter((r) => r.city_id === cityId),
    [data.routes, cityId]
  );

  // Sync appliedQuery when parent changes origin/dest (e.g. city switch or Plan Corridor)
  useEffect(() => {
    setAppliedQuery({ originId: originStopId, destId: destinationStopId });
    setMissedBus(null);
    setValidationMessage('');
  }, [cityId, originStopId, destinationStopId]);

  const handleSwapStops = () => {
    const prevOrigin = originStopId;
    const prevDest = destinationStopId;
    onChangeOrigin(prevDest);
    onChangeDestination(prevOrigin);
    if (prevOrigin && prevDest && prevOrigin !== prevDest) {
      setAppliedQuery({ originId: prevDest, destId: prevOrigin });
      setMissedBus(null);
      setValidationMessage('');
    }
  };

  const handleFindRoute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!originStopId || !destinationStopId) {
      setValidationMessage(t.selectBothError);
      return;
    }
    if (originStopId === destinationStopId) {
      setValidationMessage(t.sameStopError);
      return;
    }
    setValidationMessage('');
    setAppliedQuery({ originId: originStopId, destId: destinationStopId });
    setMissedBus(null);
  };

  const handlePresetClick = (originId: string, destId: string) => {
    onChangeOrigin(originId);
    onChangeDestination(destId);
    setAppliedQuery({ originId, destId });
    setMissedBus(null);
    setValidationMessage('');
  };

  const handleMapSelectOrigin = (stopId: string) => {
    onChangeOrigin(stopId);
    if (destinationStopId && stopId !== destinationStopId) {
      setAppliedQuery({ originId: stopId, destId: destinationStopId });
      setMissedBus(null);
      setValidationMessage('');
    }
  };

  const handleMapSelectDest = (stopId: string) => {
    onChangeDestination(stopId);
    if (originStopId && stopId !== originStopId) {
      setAppliedQuery({ originId: originStopId, destId: stopId });
      setMissedBus(null);
      setValidationMessage('');
    }
  };

  const allDirectMatches: DirectRouteMatch[] = useMemo(() => {
    return findDirectRoutes(
      data,
      appliedQuery.originId,
      appliedQuery.destId,
      dayType
    );
  }, [data, appliedQuery.originId, appliedQuery.destId, dayType]);

  const directMatches = useMemo(() => {
    if (modeFilter === 'All') return allDirectMatches;
    return allDirectMatches.filter((m) => m.route.mode === modeFilter);
  }, [allDirectMatches, modeFilter]);

  const appliedOriginStop = cityStops.find((s) => s.id === appliedQuery.originId);
  const appliedDestStop = cityStops.find((s) => s.id === appliedQuery.destId);
  const popularTrips = POPULAR_TRIPS_BY_CITY[cityId];

  const getMissedBusRecovery = (match: DirectRouteMatch) => {
    if (!missedBus || missedBus.routeId !== match.route.id) return null;

    const missedIndex = match.departures.findIndex(
      (d) => d.id === missedBus.missedDepartureId
    );
    const nextOnSameRoute =
      missedIndex >= 0 && missedIndex + 1 < match.departures.length
        ? match.departures[missedIndex + 1]
        : null;

    const missedMinutes = timeToMinutes(missedBus.missedTime24);

    const alternatives = allDirectMatches
      .filter((other) => other.route.id !== match.route.id)
      .map((other) => {
        const nextDepAfterMissed = other.departures.find(
          (d) => timeToMinutes(d.stopDepartureTime24) >= missedMinutes
        );
        return {
          route: other.route,
          travelMinutes: other.travelMinutes,
          nextDeparture: nextDepAfterMissed ?? null,
        };
      })
      .filter((alt) => alt.nextDeparture !== null)
      .sort(
        (a, b) =>
          timeToMinutes(a.nextDeparture!.stopDepartureTime24) -
          timeToMinutes(b.nextDeparture!.stopDepartureTime24)
      );

    return {
      nextOnSameRoute,
      alternatives,
    };
  };

  const handleShareMatch = (match: DirectRouteMatch) => {
    const firstDep = match.departures[0];
    const nextTime = firstDep
      ? formatTime12h(firstDep.stopDepartureTime24)
      : 'Check timetable';
    const safetySummary = `${match.originStop.name} (${match.originStop.safety_rating.toFixed(
      1
    )}★) → ${match.destinationStop.name} (${match.destinationStop.safety_rating.toFixed(1)}★)`;
    const summary = `Public Transport Helper | ${match.route.label} | ${safetySummary} | Next (${dayType}): ${nextTime} | Fare: ${match.route.fare_note}`;
    onShareJourney(summary);
  };

  return (
    <div className="space-y-8">
      {/* Hero Search Card */}
      <section
        aria-labelledby="plan-journey-heading"
        className="bg-white/95 bw:bg-black backdrop-blur-md border border-slate-200/90 bw:border-2 bw:border-white rounded-2xl shadow-sm bw:shadow-none p-5 sm:p-7 space-y-5"
      >
        {/* India City Switcher Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100 bw:border-neutral-800">
          <div className="flex flex-wrap items-center gap-2">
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

          <span className="text-xs font-medium text-slate-500 bw:text-neutral-300">
            {lang === 'hi'
              ? CITIES.find((c) => c.id === cityId)?.subtitle_hi
              : CITIES.find((c) => c.id === cityId)?.subtitle}
          </span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div className="max-w-2xl">
            <h1
              id="plan-journey-heading"
              className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 bw:text-white text-balance"
            >
              {t.planTitle}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 bw:text-neutral-300 mt-1.5">
              {t.planSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Transit Mode Filter: Bus & Train / Bus Only / Train Only */}
            <div
              role="group"
              aria-label={t.modeFilterLabel}
              className="inline-flex items-center p-1 bg-slate-100 bw:bg-black bw:border bw:border-white rounded-xl"
            >
              {(
                [
                  { id: 'All', label: t.modeAll },
                  { id: 'Bus', label: t.modeBus },
                  { id: 'Train', label: t.modeTrain },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setModeFilter(m.id);
                    setMissedBus(null);
                  }}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                    modeFilter === m.id
                      ? 'bg-blue-900 text-white shadow-xs bw:bg-white bw:text-black'
                      : 'text-slate-600 hover:text-slate-900 bw:text-white'
                  }`}
                >
                  {m.id === 'Bus' && <Bus className="w-3.5 h-3.5" />}
                  {m.id === 'Train' && <TrainFront className="w-3.5 h-3.5" />}
                  <span>{m.label}</span>
                </button>
              ))}
            </div>

            {/* Weekday / Weekend Toggle */}
            <div
              role="group"
              aria-label="Schedule day type"
              className="inline-flex items-center p-1 bg-slate-100 bw:bg-black bw:border bw:border-white rounded-xl"
            >
              <button
                type="button"
                onClick={() => {
                  setDayType('weekday');
                  setMissedBus(null);
                }}
                className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  dayType === 'weekday'
                    ? 'bg-slate-900 text-white shadow-xs bw:bg-white bw:text-black'
                    : 'text-slate-600 hover:text-slate-900 bw:text-white'
                }`}
              >
                {t.weekdaySchedule}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDayType('weekend');
                  setMissedBus(null);
                }}
                className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  dayType === 'weekend'
                    ? 'bg-slate-900 text-white shadow-xs bw:bg-white bw:text-black'
                    : 'text-slate-600 hover:text-slate-900 bw:text-white'
                }`}
              >
                {t.weekendSchedule}
              </button>
            </div>
          </div>
        </div>

        <form onSubmit={handleFindRoute} className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-start gap-3">
            <StopCombobox
              label={t.originLabel}
              placeholder={t.originPlaceholder}
              nearPrefix={t.nearPrefix}
              stops={cityStops}
              selectedStopId={originStopId}
              onSelect={onChangeOrigin}
              disabledStopId={destinationStopId}
            />

            <div className="flex items-center justify-center md:pt-6 shrink-0">
              <button
                type="button"
                onClick={handleSwapStops}
                aria-label={t.swapStops}
                className="min-h-[44px] px-3.5 py-2 inline-flex items-center gap-2 rounded-xl border border-slate-300 bw:border-white bg-slate-50 bw:bg-black hover:bg-slate-100 bw:hover:bg-white bw:hover:text-black text-xs font-semibold text-slate-800 bw:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeftRight className="w-4 h-4" />
                <span>{t.swapStops}</span>
              </button>
            </div>

            <StopCombobox
              label={t.destinationLabel}
              placeholder={t.destinationPlaceholder}
              nearPrefix={t.nearPrefix}
              stops={cityStops}
              selectedStopId={destinationStopId}
              onSelect={onChangeDestination}
              disabledStopId={originStopId}
            />

            <div className="md:pt-6 shrink-0">
              <button
                type="submit"
                className="w-full md:w-auto min-h-[44px] px-6 py-2.5 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white bw:bg-white bw:text-black bw:hover:bg-neutral-200 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <Search className="w-4 h-4" />
                <span>{t.findDirectRoute}</span>
              </button>
            </div>
          </div>

          {validationMessage && (
            <p className="text-xs font-medium text-red-700 bw:text-white bg-red-50 bw:bg-black border border-red-200 bw:border-white rounded-lg px-3 py-2">
              {validationMessage}
            </p>
          )}
        </form>

        {/* Fare Calculator Rider Type & Common City Trips */}
        <div className="pt-4 border-t border-slate-100 bw:border-neutral-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 bw:text-neutral-300 mr-1">
              {t.commonTrips}
            </span>
            {popularTrips.map((preset) => {
              const isCurrent =
                appliedQuery.originId === preset.originId &&
                appliedQuery.destId === preset.destId;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handlePresetClick(preset.originId, preset.destId)}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                    isCurrent
                      ? 'bg-slate-900 text-white border-slate-900 bw:bg-white bw:text-black bw:border-white'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 bw:bg-black bw:text-white bw:border-neutral-700 bw:hover:border-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bw:text-white">
              <Ticket className="w-3.5 h-3.5 text-blue-700 bw:text-white" />
              <span>{t.riderTypeLabel}</span>
            </span>
            <div
              role="group"
              aria-label={t.riderTypeLabel}
              className="inline-flex items-center p-1 bg-slate-100 bw:bg-black bw:border bw:border-white rounded-xl"
            >
              {(
                [
                  { id: 'standard', label: t.riderStandard },
                  { id: 'student', label: t.riderStudent },
                  { id: 'senior', label: t.riderSenior },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setRiderType(option.id)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    riderType === option.id
                      ? 'bg-white text-slate-900 shadow-xs bw:bg-white bw:text-black'
                      : 'text-slate-600 hover:text-slate-900 bw:text-white'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Indian City Bus & Metro Transit Map */}
      <CityTransitMap
        cityId={cityId}
        stops={cityStops}
        routes={cityRoutes}
        routeStops={data.route_stops}
        t={t}
        originStopId={originStopId}
        destinationStopId={destinationStopId}
        highlightedRouteIds={directMatches.map((m) => m.route.id)}
        modeFilter={modeFilter}
        onSelectOrigin={handleMapSelectOrigin}
        onSelectDestination={handleMapSelectDest}
        onSelectRoute={onViewRouteDetails}
      />

      {/* Results */}
      <section aria-label="Route search results" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900 bw:text-white">
              {appliedOriginStop && appliedDestStop ? (
                <>
                  {t.directRoutesHeading}: {appliedOriginStop.name}{' '}
                  <ArrowRight className="inline w-4 h-4 text-slate-400 bw:text-white mx-0.5" />{' '}
                  {appliedDestStop.name}
                </>
              ) : (
                t.directRoutesHeading
              )}
            </h2>
            <p className="text-xs text-slate-500 bw:text-neutral-300 mt-0.5">
              {directMatches.length} ·{' '}
              {dayType === 'weekday' ? t.weekdaySchedule : t.weekendSchedule} ·{' '}
              {t.crowdDisclaimer}
            </p>
          </div>
        </div>

        {directMatches.length === 0 ? (
          <div className="bg-white/95 bw:bg-black border border-slate-200 bw:border-2 bw:border-white rounded-2xl p-8 text-center">
            <RouteIcon className="w-8 h-8 text-slate-400 bw:text-white mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-900 bw:text-white">
              {t.noDirectTitle}
            </h3>
            <p className="text-sm text-slate-600 bw:text-neutral-300 mt-1 max-w-lg mx-auto">
              {t.noDirectBody}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {modeFilter !== 'All' && (
                <button
                  type="button"
                  onClick={() => setModeFilter('All')}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 bw:border-white text-xs font-semibold text-slate-800 bw:text-white hover:bg-slate-50"
                >
                  {t.transferLibraryBtn}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const defaultTrip = popularTrips[0];
                  setModeFilter('All');
                  handlePresetClick(defaultTrip.originId, defaultTrip.destId);
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 text-white bw:bg-white bw:text-black text-xs font-semibold hover:bg-slate-800 transition-colors"
              >
                {popularTrips[0].label}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {directMatches.map((match) => {
              const isSaved = savedRouteIds.includes(match.route.id);
              const recovery = getMissedBusRecovery(match);
              const calculatedFare = calculateFareForRider(match.route, riderType);
              const isTrain = match.route.mode === 'Train';

              return (
                <article
                  key={match.route.id}
                  className="bg-white/95 bw:bg-black backdrop-blur-md border border-slate-200 bw:border-2 bw:border-white rounded-2xl shadow-sm bw:shadow-none overflow-hidden"
                >
                  {/* Route Header */}
                  <div className="p-5 sm:p-6 border-b border-slate-200 bw:border-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={`inline-flex items-center justify-center gap-1.5 min-w-[68px] h-8 px-2.5 rounded-lg font-mono text-xs font-bold tabular-nums ${
                            isTrain
                              ? 'bg-emerald-800 text-white bw:bg-white bw:text-black'
                              : 'bg-blue-900 text-white bw:bg-white bw:text-black'
                          }`}
                        >
                          {isTrain ? (
                            <TrainFront className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Bus className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{match.route.code}</span>
                        </span>

                        <h3 className="text-lg font-bold text-slate-900 bw:text-white">
                          {match.route.name}
                        </h3>

                        {match.route.accessible && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 bw:text-white">
                            <Accessibility className="w-3.5 h-3.5" />
                            <span>{t.wheelchairAccessible}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 bw:text-neutral-300">
                        <span className="font-semibold text-slate-800 bw:text-white">
                          {isTrain ? t.modeLabelTrain : t.modeLabelBus}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{match.route.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{match.route.operator}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums font-medium text-slate-800 bw:text-white">
                          {match.intermediateStopCount} {t.stopsCountLabel} ({match.travelMinutes} {t.minRideLabel})
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{match.route.frequency_note}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs">
                        <span className="font-bold text-emerald-800 bw:text-white tabular-nums">
                          {t.fareLabel}:{' '}
                          {calculatedFare === 0 ? t.freeFare : `₹${calculatedFare}`}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600 bw:text-neutral-300">
                          {match.route.fare_note}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleShareMatch(match)}
                        className="min-h-[42px] px-3.5 py-2 inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black hover:bg-slate-50 bw:hover:bg-white bw:hover:text-black text-xs font-semibold text-slate-800 bw:text-white transition-colors whitespace-nowrap shrink-0"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>{t.shareMyJourney}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleSaveRoute(match.route.id)}
                        className={`min-h-[42px] px-3.5 py-2 inline-flex items-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          isSaved
                            ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100 bw:bg-white bw:text-black bw:border-white'
                            : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50 bw:bg-black bw:text-white bw:border-white bw:hover:bg-neutral-900'
                        }`}
                      >
                        {isSaved ? (
                          <BookmarkCheck className="w-4 h-4 text-amber-600 bw:text-black" />
                        ) : (
                          <Bookmark className="w-4 h-4 text-slate-500 bw:text-white" />
                        )}
                        <span>{isSaved ? t.saved : t.saveRoute}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onViewRouteDetails(match.route.id)}
                        className="min-h-[42px] px-4 py-2 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white bw:bg-white bw:text-black bw:hover:bg-neutral-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>{t.viewDetails}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Missed Bus / Train Helper Alert Banner */}
                  {recovery && (
                    <div
                      role="status"
                      className="px-5 sm:px-6 py-4 bg-amber-50 bw:bg-black border-b border-amber-200 bw:border-white space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <Sparkles className="w-4 h-4 text-amber-700 bw:text-white shrink-0 mt-0.5" />
                          <div className="text-sm text-slate-900 bw:text-white">
                            <span className="font-bold">{t.missedHelperTitle}</span>{' '}
                            {recovery.nextOnSameRoute ? (
                              <>
                                {match.route.label} →{' '}
                                <span className="font-mono font-bold tabular-nums text-emerald-800 bw:text-white underline">
                                  {formatTime12h(
                                    recovery.nextOnSameRoute.stopDepartureTime24
                                  )}
                                </span>{' '}
                                ({recovery.nextOnSameRoute.crowd_level})
                              </>
                            ) : (
                              <span>{t.noLaterDepartures}</span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setMissedBus(null)}
                          className="text-xs font-semibold text-slate-600 bw:text-white hover:text-slate-900 underline shrink-0"
                        >
                          {t.dismiss}
                        </button>
                      </div>

                      {recovery.alternatives.length > 0 && (
                        <div className="pl-6.5 space-y-1.5">
                          <p className="text-xs font-semibold text-slate-700 bw:text-neutral-200">
                            {t.alternativeRoutesServing}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {recovery.alternatives.map((alt) => (
                              <button
                                key={alt.route.id}
                                type="button"
                                onClick={() => onViewRouteDetails(alt.route.id)}
                                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white bw:bg-black border border-amber-300 bw:border-white hover:border-slate-500 text-xs text-slate-900 bw:text-white inline-flex items-center gap-2 transition-colors"
                              >
                                {alt.route.mode === 'Train' ? (
                                  <TrainFront className="w-3.5 h-3.5 text-emerald-700 bw:text-white" />
                                ) : (
                                  <Bus className="w-3.5 h-3.5 text-blue-800 bw:text-white" />
                                )}
                                <span className="font-mono font-bold">{alt.route.code}</span>
                                <span className="font-medium">{alt.route.name}</span>
                                <span className="text-slate-400">·</span>
                                <span className="font-mono font-semibold tabular-nums text-emerald-800 bw:text-white">
                                  {formatTime12h(alt.nextDeparture!.stopDepartureTime24)}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Static Departures List */}
                  <div className="p-5 sm:p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 bw:text-white">
                        <Clock className="w-4 h-4 text-slate-500 bw:text-white" />
                        <span>
                          {t.staticDeparturesFrom} {match.originStop.name}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 bw:text-neutral-300">
                        <Info className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.crowdDisclaimer}</span>
                      </span>
                    </div>

                    <div className="divide-y divide-slate-100 bw:divide-neutral-800 border border-slate-200 bw:border-white rounded-xl overflow-hidden">
                      {match.departures.map((dep) => {
                        const isMissed =
                          missedBus?.routeId === match.route.id &&
                          missedBus?.missedDepartureId === dep.id;
                        const isHighlightedNext =
                          recovery?.nextOnSameRoute?.id === dep.id;

                        return (
                          <div
                            key={dep.id}
                            className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 transition-colors ${
                              isHighlightedNext
                                ? 'bg-emerald-50/90 bw:bg-neutral-900'
                                : isMissed
                                ? 'bg-slate-100/80 bw:bg-neutral-950 opacity-65'
                                : 'bg-white bw:bg-black hover:bg-slate-50/70 bw:hover:bg-neutral-950'
                            }`}
                          >
                            <div className="flex flex-wrap items-center gap-3 sm:gap-5">
                              <div className="min-w-[175px]">
                                <span className="font-mono text-sm font-bold tabular-nums text-slate-900 bw:text-white">
                                  {formatTime12h(dep.stopDepartureTime24)}
                                </span>
                                <span className="text-xs text-slate-400 mx-1.5">→</span>
                                <span className="font-mono text-xs font-medium tabular-nums text-slate-600 bw:text-neutral-300">
                                  {t.arrives} {formatTime12h(dep.stopArrivalTime24)}
                                </span>
                              </div>

                              <CrowdBadge level={dep.crowd_level} t={t} />

                              {isHighlightedNext && (
                                <span className="text-xs font-bold text-emerald-800 bw:text-white">
                                  {t.nextUpcoming}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setMissedBus({
                                    routeId: match.route.id,
                                    missedDepartureId: dep.id,
                                    missedTime24: dep.stopDepartureTime24,
                                  })
                                }
                                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                                  isMissed
                                    ? 'bg-amber-100 border-amber-300 text-amber-900 bw:bg-white bw:text-black bw:border-white'
                                    : 'bg-white border-slate-200 text-slate-700 hover:border-amber-400 hover:bg-amber-50 hover:text-amber-950 bw:bg-black bw:text-white bw:border-white bw:hover:bg-white bw:hover:text-black'
                                }`}
                              >
                                {isMissed
                                  ? t.markedMissed
                                  : isTrain
                                  ? t.missedThisTrain
                                  : t.missedThisBus}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
