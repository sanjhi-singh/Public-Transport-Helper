import {
  Accessibility,
  ArrowRight,
  BookmarkX,
  Bus,
  Clock,
  Compass,
  MapPin,
  TrainFront,
  Trash2,
} from 'lucide-react';
import {
  CITIES,
  type TransitDatabase,
  formatTime12h,
  getRouteTerminals,
  timeToMinutes,
} from '../data/transitData';
import type { Language, TranslationDict } from '../data/translations';
import { CrowdBadge } from './CrowdBadge';

interface SavedRoutesViewProps {
  data: TransitDatabase;
  lang: Language;
  t: TranslationDict;
  savedRouteIds: string[];
  onRemoveRoute: (routeId: string) => void;
  onViewRouteDetails: (routeId: string) => void;
  onPlanThisRoute: (originStopId: string, destinationStopId: string) => void;
  onBrowseDirectory: () => void;
}

export function SavedRoutesView({
  data,
  lang,
  t,
  savedRouteIds,
  onRemoveRoute,
  onViewRouteDetails,
  onPlanThisRoute,
  onBrowseDirectory,
}: SavedRoutesViewProps) {
  const savedRoutes = data.routes.filter((r) => savedRouteIds.includes(r.id));

  return (
    <div className="space-y-6">
      <section className="bg-white/90 bw:bg-black backdrop-blur-md border border-slate-200 bw:border-2 bw:border-white rounded-2xl shadow-sm bw:shadow-none p-5 sm:p-7 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 bw:text-white">
            {t.savedTitle}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 bw:text-neutral-300 mt-1.5">
            {t.savedSubtitle}
          </p>
        </div>

        <span className="text-xs font-semibold text-slate-600 bw:text-white tabular-nums shrink-0">
          {savedRoutes.length}{' '}
          {savedRoutes.length === 1 ? t.savedCountSingular : t.savedCountPlural}
        </span>
      </section>

      {savedRoutes.length === 0 ? (
        <div className="bg-white/90 bw:bg-black border border-slate-200 bw:border-2 bw:border-white rounded-2xl p-10 text-center space-y-3">
          <BookmarkX className="w-9 h-9 text-slate-400 bw:text-white mx-auto" />
          <h2 className="text-lg font-bold text-slate-900 bw:text-white">
            {t.noSavedTitle}
          </h2>
          <p className="text-sm text-slate-600 bw:text-neutral-300 max-w-md mx-auto">
            {t.noSavedBody}
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onBrowseDirectory}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white bw:bg-white bw:text-black text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Compass className="w-4 h-4" />
              <span>{t.browseDirectory}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {savedRoutes.map((route) => {
            const cityMeta = CITIES.find((c) => c.id === route.city_id);
            const terminals = getRouteTerminals(data, route.id);
            const weekdayDeps = data.departures
              .filter((d) => d.route_id === route.id && d.weekday)
              .sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time))
              .slice(0, 3);
            const weekendDeps = data.departures
              .filter((d) => d.route_id === route.id && !d.weekday)
              .sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time))
              .slice(0, 2);

            return (
              <article
                key={route.id}
                className="bg-white/90 bw:bg-black backdrop-blur-md border border-slate-200 bw:border-2 bw:border-white rounded-2xl shadow-sm bw:shadow-none p-5 sm:p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`inline-flex items-center justify-center gap-1.5 min-w-[68px] h-9 px-2.5 rounded-lg text-white bw:bg-white bw:text-black font-mono text-xs font-bold tabular-nums shrink-0 ${
                          route.mode === 'Train' ? 'bg-emerald-800' : 'bg-blue-900'
                        }`}
                      >
                        {route.mode === 'Train' ? (
                          <TrainFront className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Bus className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{route.code}</span>
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h2 className="text-lg font-bold text-slate-900 bw:text-white truncate">
                            {route.name}
                          </h2>
                        </div>
                        <p className="text-xs text-slate-500 bw:text-neutral-300 flex flex-wrap items-center gap-1.5">
                          {cityMeta && (
                            <span className="inline-flex items-center gap-1 font-semibold text-blue-900 bw:text-white">
                              <MapPin className="w-3 h-3 shrink-0" />
                              <span>
                                {lang === 'hi' ? cityMeta.name_hi : cityMeta.name}
                              </span>
                            </span>
                          )}
                          <span>·</span>
                          <span>
                            {route.mode === 'Train' ? t.modeLabelTrain : t.modeLabelBus} · {route.category} · {route.frequency_note}
                          </span>
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveRoute(route.id)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bw:border-white hover:border-red-200 hover:bg-red-50 bw:hover:bg-white bw:hover:text-black text-xs font-semibold text-slate-600 bw:text-white hover:text-red-700 inline-flex items-center gap-1.5 transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.remove}</span>
                    </button>
                  </div>

                  <div className="py-2.5 border-y border-slate-100 bw:border-neutral-800 space-y-1.5">
                    <div className="text-sm font-semibold text-slate-900 bw:text-white flex flex-wrap items-center gap-1.5">
                      <span>{terminals.startStop?.name}</span>
                      <ArrowRight className="w-4 h-4 text-emerald-700 bw:text-white shrink-0" />
                      <span>{terminals.endStop?.name}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className="font-medium text-emerald-800 bw:text-white">
                        {route.fare_note}
                      </span>
                      {route.accessible && (
                        <span className="inline-flex items-center gap-1 text-blue-900 bw:text-white font-semibold">
                          <Accessibility className="w-3.5 h-3.5" />
                          <span>{t.wheelchairAccessible}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Quick Schedule Preview */}
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 bw:text-white">
                      <Clock className="w-3.5 h-3.5 text-slate-500 bw:text-white" />
                      <span>{t.quickSchedulePreview}</span>
                    </div>

                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-500 bw:text-neutral-300 w-16 shrink-0">
                          {t.weekday}
                        </span>
                        {weekdayDeps.map((dep) => (
                          <div
                            key={dep.id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 bw:bg-black border border-slate-200 bw:border-white"
                          >
                            <span className="font-mono text-xs font-semibold tabular-nums text-slate-900 bw:text-white">
                              {formatTime12h(dep.time)}
                            </span>
                            <CrowdBadge level={dep.crowd_level} t={t} compact />
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-500 bw:text-neutral-300 w-16 shrink-0">
                          {t.weekend}
                        </span>
                        {weekendDeps.map((dep) => (
                          <div
                            key={dep.id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 bw:bg-black border border-slate-200 bw:border-white"
                          >
                            <span className="font-mono text-xs font-semibold tabular-nums text-slate-900 bw:text-white">
                              {formatTime12h(dep.time)}
                            </span>
                            <CrowdBadge level={dep.crowd_level} t={t} compact />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100 bw:border-neutral-800">
                  {terminals.startStop && terminals.endStop && (
                    <button
                      type="button"
                      onClick={() =>
                        onPlanThisRoute(
                          terminals.startStop!.id,
                          terminals.endStop!.id
                        )
                      }
                      className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black hover:bg-slate-50 bw:hover:bg-white bw:hover:text-black text-xs font-semibold text-slate-800 bw:text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      {t.planTrip}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onViewRouteDetails(route.id)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white bw:bg-white bw:text-black bw:hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{t.viewFullTimetable}</span>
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
