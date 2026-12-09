import { useMemo, useState } from 'react';
import {
  Accessibility,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Bus,
  MapPin,
  Search,
  TrainFront,
  X,
} from 'lucide-react';
import {
  CITIES,
  type CityId,
  type RouteCategory,
  type TransitDatabase,
  type TransitMode,
  getOrderedRouteStops,
  getRouteTerminals,
} from '../data/transitData';
import type { Language, TranslationDict } from '../data/translations';

interface RouteDirectoryViewProps {
  data: TransitDatabase;
  cityId: CityId;
  lang: Language;
  t: TranslationDict;
  savedRouteIds: string[];
  onChangeCity: (cityId: CityId) => void;
  onToggleSaveRoute: (routeId: string) => void;
  onViewRouteDetails: (routeId: string) => void;
}

const CATEGORY_OPTIONS: Array<'All' | RouteCategory> = [
  'All',
  'City Bus',
  'Express Bus',
  'Metro Rail',
  'Commuter Train',
  'Night Transit',
];

export function RouteDirectoryView({
  data,
  cityId,
  lang,
  t,
  savedRouteIds,
  onChangeCity,
  onToggleSaveRoute,
  onViewRouteDetails,
}: RouteDirectoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<'All' | TransitMode>('All');
  const [selectedCategory, setSelectedCategory] = useState<'All' | RouteCategory>('All');
  const [accessibleOnly, setAccessibleOnly] = useState(false);
  const [freeFareOnly, setFreeFareOnly] = useState(false);

  const cityRoutes = useMemo(
    () => data.routes.filter((r) => r.city_id === cityId),
    [data.routes, cityId]
  );

  const filteredRoutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return cityRoutes.filter((route) => {
      if (modeFilter !== 'All' && route.mode !== modeFilter) {
        return false;
      }
      if (selectedCategory !== 'All' && route.category !== selectedCategory) {
        return false;
      }
      if (accessibleOnly && !route.accessible) {
        return false;
      }
      if (freeFareOnly && route.standard_fare > 20) {
        return false;
      }
      if (!q) return true;

      const routeStops = getOrderedRouteStops(data, route.id);
      const matchesRouteFields =
        route.code.toLowerCase().includes(q) ||
        route.name.toLowerCase().includes(q) ||
        route.mode.toLowerCase().includes(q) ||
        route.operator.toLowerCase().includes(q) ||
        route.fare_note.toLowerCase().includes(q) ||
        route.accessibility_features.some((f) => f.toLowerCase().includes(q));

      const matchesStopOrLandmark = routeStops.some(
        (rs) =>
          rs.stop.name.toLowerCase().includes(q) ||
          rs.stop.landmark.toLowerCase().includes(q)
      );

      return matchesRouteFields || matchesStopOrLandmark;
    });
  }, [
    cityRoutes,
    data,
    searchQuery,
    modeFilter,
    selectedCategory,
    accessibleOnly,
    freeFareOnly,
  ]);

  const getCategoryLabel = (cat: 'All' | RouteCategory) => {
    if (cat === 'All') return t.catAll;
    if (cat === 'City Bus') return t.catCityBus;
    if (cat === 'Express Bus') return t.catExpressBus;
    if (cat === 'Metro Rail') return t.catMetroRail;
    if (cat === 'Commuter Train') return t.catCommuterTrain;
    return t.catNightTransit;
  };

  return (
    <div className="space-y-6">
      <section className="bg-white/95 bw:bg-black backdrop-blur-md border border-slate-200 bw:border-2 bw:border-white rounded-2xl shadow-sm bw:shadow-none p-5 sm:p-7 space-y-5">
        {/* City Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 bw:border-neutral-800">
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

          <p className="text-xs font-medium text-slate-500 bw:text-neutral-300 tabular-nums shrink-0">
            {t.showingRoutesPrefix} {filteredRoutes.length} {t.ofRoutesMiddle}{' '}
            {cityRoutes.length} {t.routesSuffix}
          </p>
        </div>

        <div className="max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 bw:text-white text-balance">
            {t.dirTitle}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 bw:text-neutral-300 mt-1.5">
            {t.dirSubtitle}
          </p>
        </div>

        {/* Search & Filters */}
        <div className="space-y-3">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 bw:text-white absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.dirSearchPlaceholder}
                aria-label={t.dirSearchPlaceholder}
                className="w-full min-h-[44px] pl-10 pr-10 py-2 bg-white bw:bg-black border border-slate-300 bw:border-white rounded-xl text-sm text-slate-900 bw:text-white placeholder:text-slate-400 bw:placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-600/25 focus:border-blue-700 bw:focus:ring-white/40"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label={t.clear}
                  onClick={() => setSearchQuery('')}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 bw:text-white hover:text-slate-700 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Bus vs Train Filter */}
            <div
              role="group"
              aria-label={t.modeFilterLabel}
              className="inline-flex items-center p-1 bg-slate-100 bw:bg-black bw:border bw:border-white rounded-xl self-start md:self-auto shrink-0"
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
                  onClick={() => setModeFilter(m.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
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
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Route categories"
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 bw:bg-black bw:border bw:border-white rounded-xl"
            >
              {CATEGORY_OPTIONS.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    selectedCategory === cat
                      ? 'bg-white text-slate-900 shadow-xs bw:bg-white bw:text-black'
                      : 'text-slate-600 hover:text-slate-900 bw:text-white'
                  }`}
                >
                  {getCategoryLabel(cat)}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setAccessibleOnly((v) => !v)}
              aria-pressed={accessibleOnly}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                accessibleOnly
                  ? 'bg-blue-900 text-white border-blue-900 bw:bg-white bw:text-black bw:border-white'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50 bw:bg-black bw:text-white bw:border-white'
              }`}
            >
              <Accessibility className="w-4 h-4" />
              <span>{t.accessibleOnly}</span>
            </button>

            <button
              type="button"
              onClick={() => setFreeFareOnly((v) => !v)}
              aria-pressed={freeFareOnly}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                freeFareOnly
                  ? 'bg-emerald-700 text-white border-emerald-700 bw:bg-white bw:text-black bw:border-white'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50 bw:bg-black bw:text-white bw:border-white'
              }`}
            >
              {t.freeFareOnly}
            </button>
          </div>
        </div>
      </section>

      {/* Routes Grid */}
      {filteredRoutes.length === 0 ? (
        <div className="bg-white/95 bw:bg-black border border-slate-200 bw:border-2 bw:border-white rounded-2xl p-8 text-center">
          <Bus className="w-8 h-8 text-slate-400 bw:text-white mx-auto mb-3" />
          <h2 className="text-base font-bold text-slate-900 bw:text-white">
            {t.noMatchRoutes}
          </h2>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setModeFilter('All');
              setSelectedCategory('All');
              setAccessibleOnly(false);
              setFreeFareOnly(false);
            }}
            className="mt-4 min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 text-white bw:bg-white bw:text-black text-xs font-semibold hover:bg-slate-800 transition-colors"
          >
            {t.resetFilters}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredRoutes.map((route) => {
            const terminals = getRouteTerminals(data, route.id);
            const isSaved = savedRouteIds.includes(route.id);
            const isTrain = route.mode === 'Train';

            return (
              <article
                key={route.id}
                className="bg-white/95 bw:bg-black backdrop-blur-md border border-slate-200 bw:border-2 bw:border-white rounded-2xl shadow-sm bw:shadow-none p-5 sm:p-6 flex flex-col justify-between gap-5 transition-transform duration-150 hover:-translate-y-0.5"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`inline-flex items-center justify-center gap-1.5 min-w-[68px] h-9 px-2.5 rounded-lg font-mono text-xs font-bold tabular-nums shrink-0 ${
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
                        <span>{route.code}</span>
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-base sm:text-lg font-bold text-slate-900 bw:text-white truncate">
                          {route.name}
                        </h2>
                        <p className="text-xs text-slate-500 bw:text-neutral-300">
                          {isTrain ? t.modeLabelTrain : t.modeLabelBus} · {route.category} · {route.operator}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleSaveRoute(route.id)}
                      aria-label={isSaved ? t.remove : t.saveRoute}
                      className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border transition-colors shrink-0 ${
                        isSaved
                          ? 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100 bw:bg-white bw:text-black bw:border-white'
                          : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50 bw:bg-black bw:text-white bw:border-white'
                      }`}
                    >
                      {isSaved ? (
                        <BookmarkCheck className="w-4 h-4" />
                      ) : (
                        <Bookmark className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  {/* Origin to Destination */}
                  <div className="py-2.5 border-y border-slate-100 bw:border-neutral-800">
                    <div className="text-sm font-semibold text-slate-900 bw:text-white flex flex-wrap items-center gap-1.5">
                      <span>{terminals.startStop?.name}</span>
                      <ArrowRight className="w-4 h-4 text-emerald-700 bw:text-white shrink-0" />
                      <span>{terminals.endStop?.name}</span>
                    </div>
                    <p className="text-xs text-slate-500 bw:text-neutral-300 mt-1 tabular-nums">
                      {terminals.stopCount} {t.stopsCountLabel} · {terminals.durationMinutes}{' '}
                      {t.minRideLabel} · {route.frequency_note}
                    </p>
                  </div>

                  {/* Verified Accessibility Tags */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-semibold ${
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
                    <span className="text-slate-500 bw:text-neutral-300">
                      {route.accessibility_features.slice(1).join(' · ')}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600 bw:text-neutral-300 leading-relaxed">
                    {route.summary}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
                  <span className="text-xs font-medium text-emerald-800 bw:text-white">
                    {route.fare_note}
                  </span>

                  <button
                    type="button"
                    onClick={() => onViewRouteDetails(route.id)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white bw:bg-white bw:text-black bw:hover:bg-neutral-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{t.viewDetails}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
