import { useEffect, useMemo, useState } from 'react';
import {
  Bus,
  Eye,
  EyeOff,
  MapPin,
  Navigation,
  Star,
  TrainFront,
} from 'lucide-react';
import {
  type CityId,
  type RouteRecord,
  type RouteStopRecord,
  type StopRecord,
  type TransitMode,
} from '../data/transitData';
import type { TranslationDict } from '../data/translations';

interface CityTransitMapProps {
  cityId: CityId;
  stops: StopRecord[];
  routes: RouteRecord[];
  routeStops: RouteStopRecord[];
  t: TranslationDict;
  originStopId?: string;
  destinationStopId?: string;
  highlightedRouteIds?: string[];
  modeFilter?: 'All' | TransitMode;
  compact?: boolean;
  onSelectOrigin?: (stopId: string) => void;
  onSelectDestination?: (stopId: string) => void;
  onSelectRoute?: (routeId: string) => void;
}

function buildOffsetPolyline(
  points: Array<{ x: number; y: number }>,
  offsetPx: number
): string {
  if (points.length === 0) return '';
  if (offsetPx === 0 || points.length === 1) {
    return points.map((p) => `${p.x},${p.y}`).join(' ');
  }
  return points
    .map((p, idx) => {
      const prev = points[Math.max(0, idx - 1)];
      const next = points[Math.min(points.length - 1, idx + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      return `${(p.x + nx * offsetPx).toFixed(1)},${(p.y + ny * offsetPx).toFixed(1)}`;
    })
    .join(' ');
}

export function CityTransitMap({
  cityId,
  stops,
  routes,
  routeStops,
  t,
  originStopId,
  destinationStopId,
  highlightedRouteIds = [],
  modeFilter = 'All',
  compact = false,
  onSelectOrigin,
  onSelectDestination,
  onSelectRoute,
}: CityTransitMapProps) {
  const [selectedStopId, setSelectedStopId] = useState<string>(() => {
    if (originStopId && stops.some((s) => s.id === originStopId)) {
      return originStopId;
    }
    return stops[0]?.id ?? '';
  });
  const [showAllLabels, setShowAllLabels] = useState<boolean>(true);
  const [localModeFilter, setLocalModeFilter] = useState<'All' | TransitMode>(
    modeFilter
  );

  useEffect(() => {
    setLocalModeFilter(modeFilter);
  }, [modeFilter]);

  useEffect(() => {
    if (originStopId && stops.some((s) => s.id === originStopId)) {
      setSelectedStopId(originStopId);
    } else if (stops[0]) {
      setSelectedStopId(stops[0].id);
    }
  }, [cityId, originStopId, stops]);

  const stopMap = useMemo(() => {
    const map = new Map<string, StopRecord>();
    for (const s of stops) map.set(s.id, s);
    return map;
  }, [stops]);

  const visibleRoutes = useMemo(() => {
    return routes.filter((r) => {
      if (r.city_id !== cityId) return false;
      if (localModeFilter !== 'All' && r.mode !== localModeFilter) return false;
      return true;
    });
  }, [routes, cityId, localModeFilter]);

  const routePaths = useMemo(() => {
    const hasHighlight = highlightedRouteIds.length > 0;
    return visibleRoutes
      .map((route, idx) => {
        const ordered = routeStops
          .filter((rs) => rs.route_id === route.id)
          .sort((a, b) => a.sequence - b.sequence)
          .map((rs) => stopMap.get(rs.stop_id))
          .filter((s): s is StopRecord => Boolean(s));

        const points = ordered.map((s) => ({ x: s.map_x, y: s.map_y }));
        const isHighlighted = highlightedRouteIds.includes(route.id);
        const offsetPx = ((idx % 3) - 1) * 3.5;
        return {
          route,
          points,
          polyline: buildOffsetPolyline(points, offsetPx),
          isHighlighted,
          dimmed: hasHighlight && !isHighlighted,
        };
      })
      .sort((a, b) => Number(a.isHighlighted) - Number(b.isHighlighted));
  }, [visibleRoutes, routeStops, stopMap, highlightedRouteIds]);

  const selectedStop = stopMap.get(selectedStopId) ?? stops[0];

  const connectingRoutes = useMemo(() => {
    if (!selectedStop) return [];
    const servingIds = new Set(
      routeStops
        .filter((rs) => rs.stop_id === selectedStop.id)
        .map((rs) => rs.route_id)
    );
    return routes.filter(
      (r) => r.city_id === cityId && servingIds.has(r.id)
    );
  }, [selectedStop, routeStops, routes, cityId]);

  const highlightedStopIds = useMemo(() => {
    const set = new Set<string>();
    for (const rp of routePaths) {
      if (rp.isHighlighted) {
        for (const rs of routeStops) {
          if (rs.route_id === rp.route.id) set.add(rs.stop_id);
        }
      }
    }
    return set;
  }, [routePaths, routeStops]);

  return (
    <section
      aria-label={t.mapHeading}
      className="bg-white/95 bw:bg-black border border-slate-200 bw:border-2 bw:border-white rounded-2xl shadow-sm bw:shadow-none overflow-hidden"
    >
      {/* Map Header Controls */}
      <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bw:border-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 bw:text-white flex items-center gap-2">
            <Navigation className="w-4 h-4 text-blue-700 bw:text-white shrink-0" />
            <span>{t.mapHeading}</span>
          </h2>
          <p className="text-xs text-slate-600 bw:text-neutral-300 mt-0.5">
            {t.mapSubheading}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Legend */}
          <div className="inline-flex items-center gap-3 px-3 py-1.5 rounded-xl bg-slate-50 bw:bg-black border border-slate-200 bw:border-white text-xs text-slate-700 bw:text-white">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-5 h-1 rounded-full bg-emerald-600 bw:bg-white inline-block" />
              <span>{t.mapLegendTrain}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-5 border-t-2 border-dashed border-blue-700 bw:border-white inline-block" />
              <span>{t.mapLegendBus}</span>
            </span>
          </div>

          {/* Layer Filter */}
          <div
            role="group"
            aria-label={t.modeFilterLabel}
            className="inline-flex items-center p-0.5 bg-slate-100 bw:bg-black bw:border bw:border-white rounded-xl"
          >
            {(
              [
                { id: 'All', label: t.modeAll },
                { id: 'Bus', label: t.modeLabelBus },
                { id: 'Train', label: t.modeLabelTrain },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setLocalModeFilter(m.id)}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  localModeFilter === m.id
                    ? 'bg-blue-900 text-white bw:bg-white bw:text-black'
                    : 'text-slate-600 hover:text-slate-900 bw:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Show All Labels Toggle */}
          <button
            type="button"
            onClick={() => setShowAllLabels((v) => !v)}
            aria-pressed={showAllLabels}
            className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              showAllLabels
                ? 'bg-slate-900 text-white border-slate-900 bw:bg-white bw:text-black bw:border-white'
                : 'bg-white text-slate-700 border-slate-300 bw:bg-black bw:text-white bw:border-white'
            }`}
          >
            {showAllLabels ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            <span>{t.mapShowAllLabels}</span>
          </button>
        </div>
      </div>

      {/* Interactive SVG City Transit Canvas */}
      <div className="bg-slate-50/70 bw:bg-black p-2 sm:p-4">
        <div
          className={`relative w-full overflow-hidden rounded-xl border border-slate-200 bw:border-white bg-white bw:bg-black ${
            compact ? 'max-h-[320px]' : ''
          }`}
        >
          <svg
            viewBox="0 0 840 460"
            role="img"
            aria-label={`${cityId} ${t.mapHeading}`}
            className="w-full h-auto block select-none"
          >
            {/* Subtle Transit Grid */}
            <g className="stroke-slate-100 bw:stroke-neutral-900" strokeWidth="1">
              {[120, 240, 360, 480, 600, 720].map((x) => (
                <line key={`gx-${x}`} x1={x} y1={0} x2={x} y2={460} />
              ))}
              {[92, 184, 276, 368].map((y) => (
                <line key={`gy-${y}`} x1={0} y1={y} x2={840} y2={y} />
              ))}
            </g>

            {/* City-specific Subtle Geography */}
            {cityId === 'delhi' && (
              <g aria-hidden="true">
                {/* Yamuna River ribbon */}
                <path
                  d="M 590,0 C 570,115 625,215 600,320 C 585,385 620,430 640,460"
                  fill="none"
                  strokeWidth="26"
                  strokeLinecap="round"
                  className="stroke-sky-100 bw:stroke-neutral-900"
                />
                <text
                  x="612"
                  y="145"
                  className="fill-sky-600/70 bw:fill-neutral-500 text-[10px] font-semibold"
                  transform="rotate(82 612 145)"
                >
                  Yamuna River
                </text>
                {/* Ring Road subtle arc */}
                <ellipse
                  cx="425"
                  cy="245"
                  rx="210"
                  ry="165"
                  fill="none"
                  strokeWidth="1.5"
                  strokeDasharray="4 6"
                  className="stroke-slate-200 bw:stroke-neutral-800"
                />
              </g>
            )}

            {cityId === 'bengaluru' && (
              <g aria-hidden="true">
                {/* Outer Ring Road Loop */}
                <ellipse
                  cx="440"
                  cy="255"
                  rx="240"
                  ry="165"
                  fill="none"
                  strokeWidth="2"
                  strokeDasharray="6 6"
                  className="stroke-slate-200 bw:stroke-neutral-800"
                />
                {/* Ulsoor & Bellandur Lakes */}
                <ellipse
                  cx="555"
                  cy="170"
                  rx="24"
                  ry="13"
                  className="fill-sky-100 bw:fill-neutral-900"
                />
                <ellipse
                  cx="635"
                  cy="315"
                  rx="36"
                  ry="16"
                  className="fill-sky-100 bw:fill-neutral-900"
                />
                <text
                  x="635"
                  y="319"
                  textAnchor="middle"
                  className="fill-sky-700/70 bw:fill-neutral-500 text-[9px] font-semibold"
                >
                  Bellandur Lake
                </text>
              </g>
            )}

            {cityId === 'mumbai' && (
              <g aria-hidden="true">
                {/* Arabian Sea Coastline along West & South */}
                <path
                  d="M 0,0 L 145,0 C 145,85 135,165 155,220 C 175,270 165,335 110,395 C 95,415 115,445 145,460 L 0,460 Z"
                  className="fill-sky-50 bw:fill-neutral-950 stroke-sky-200 bw:stroke-neutral-800"
                  strokeWidth="1.5"
                />
                <path
                  d="M 275,460 C 315,410 340,350 385,325 C 445,290 545,320 620,460 Z"
                  className="fill-sky-50 bw:fill-neutral-950 stroke-sky-200 bw:stroke-neutral-800"
                  strokeWidth="1.5"
                />
                <text
                  x="62"
                  y="245"
                  textAnchor="middle"
                  className="fill-sky-700/75 bw:fill-neutral-500 text-[11px] font-semibold"
                  transform="rotate(-90 62 245)"
                >
                  Arabian Sea
                </text>
              </g>
            )}

            {/* Route Corridors */}
            <g>
              {routePaths.map(({ route, polyline, isHighlighted, dimmed }) => {
                if (!polyline) return null;
                const isTrain = route.mode === 'Train';
                return (
                  <g key={route.id}>
                    {/* White halo for legibility */}
                    <polyline
                      points={polyline}
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={isHighlighted ? 9 : 6}
                      className="stroke-white/90 bw:stroke-black"
                    />
                    <polyline
                      points={polyline}
                      fill="none"
                      stroke={route.line_color}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={isHighlighted ? 5.5 : isTrain ? 4 : 3}
                      strokeDasharray={isTrain ? undefined : '8 6'}
                      opacity={dimmed ? 0.28 : 0.95}
                      className={`transition-opacity duration-150 cursor-pointer bw:stroke-white ${
                        dimmed ? 'bw:opacity-35' : 'bw:opacity-100'
                      }`}
                      onClick={() => onSelectRoute?.(route.id)}
                    />
                  </g>
                );
              })}
            </g>

            {/* Stop & Station Nodes */}
            <g>
              {stops.map((stop) => {
                const isOrigin = stop.id === originStopId;
                const isDest = stop.id === destinationStopId;
                const isSelected = stop.id === selectedStop?.id;
                const isOnHighlighted = highlightedStopIds.has(stop.id);
                const showLabel =
                  showAllLabels ||
                  isOrigin ||
                  isDest ||
                  isSelected ||
                  isOnHighlighted;

                const isHub = stop.stop_type === 'Bus & Train Hub';
                const isTrainOnly = stop.stop_type === 'Train Station';

                return (
                  <g
                    key={stop.id}
                    transform={`translate(${stop.map_x}, ${stop.map_y})`}
                    onClick={() => setSelectedStopId(stop.id)}
                    role="button"
                    tabIndex={0}
                    aria-label={`${stop.name} (${stop.stop_type})`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedStopId(stop.id);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    {/* Invisible generous hit target */}
                    <circle r="18" fill="transparent" />

                    {/* Active Origin / Destination / Selection Ring */}
                    {(isOrigin || isDest || isSelected) && (
                      <circle
                        r={isOrigin || isDest ? 14 : 13}
                        fill="none"
                        strokeWidth="2.5"
                        className={
                          isOrigin
                            ? 'stroke-emerald-600 bw:stroke-white'
                            : isDest
                            ? 'stroke-red-600 bw:stroke-white'
                            : 'stroke-blue-700 bw:stroke-white'
                        }
                      />
                    )}

                    {/* Node Geometry */}
                    {isTrainOnly ? (
                      <rect
                        x="-7"
                        y="-7"
                        width="14"
                        height="14"
                        rx="3.5"
                        strokeWidth="2.5"
                        className={
                          isOrigin
                            ? 'fill-emerald-600 stroke-white bw:fill-white bw:stroke-black'
                            : isDest
                            ? 'fill-red-600 stroke-white bw:fill-white bw:stroke-black'
                            : 'fill-white stroke-slate-900 bw:fill-black bw:stroke-white'
                        }
                      />
                    ) : isHub ? (
                      <>
                        <circle
                          r="8.5"
                          strokeWidth="2.5"
                          className={
                            isOrigin
                              ? 'fill-emerald-600 stroke-white bw:fill-white bw:stroke-black'
                              : isDest
                              ? 'fill-red-600 stroke-white bw:fill-white bw:stroke-black'
                              : 'fill-white stroke-blue-950 bw:fill-black bw:stroke-white'
                          }
                        />
                        <circle
                          r="3.2"
                          className={
                            isOrigin || isDest
                              ? 'fill-white bw:fill-black'
                              : 'fill-blue-700 bw:fill-white'
                          }
                        />
                      </>
                    ) : (
                      <circle
                        r="6.5"
                        strokeWidth="2.5"
                        className={
                          isOrigin
                            ? 'fill-emerald-600 stroke-white bw:fill-white bw:stroke-black'
                            : isDest
                            ? 'fill-red-600 stroke-white bw:fill-white bw:stroke-black'
                            : 'fill-white stroke-blue-800 bw:fill-black bw:stroke-white'
                        }
                      />
                    )}

                    {/* Origin / Destination Micro Pill */}
                    {(isOrigin || isDest) && (
                      <g transform="translate(0, -22)">
                        <rect
                          x="-22"
                          y="-9"
                          width="44"
                          height="16"
                          rx="4"
                          className={
                            isOrigin
                              ? 'fill-emerald-700 bw:fill-white'
                              : 'fill-red-600 bw:fill-white'
                          }
                        />
                        <text
                          x="0"
                          y="2"
                          textAnchor="middle"
                          className="fill-white bw:fill-black text-[9px] font-bold tracking-wide"
                        >
                          {isOrigin ? 'ORIGIN' : 'DEST'}
                        </text>
                      </g>
                    )}

                    {/* Station / Stop Name Label */}
                    {showLabel && (
                      <g transform="translate(0, 20)">
                        <rect
                          x={-(stop.name.length * 3.1 + 6)}
                          y="-9"
                          width={stop.name.length * 6.2 + 12}
                          height="16"
                          rx="4"
                          className="fill-white/92 bw:fill-black stroke-slate-200/80 bw:stroke-white"
                          strokeWidth="0.8"
                        />
                        <text
                          x="0"
                          y="2.5"
                          textAnchor="middle"
                          className={`text-[10px] font-semibold ${
                            isSelected || isOrigin || isDest
                              ? 'fill-slate-950 bw:fill-white font-bold'
                              : 'fill-slate-700 bw:fill-neutral-200'
                          }`}
                        >
                          {stop.name}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
        </div>
      </div>

      {/* Selected Stop Quick Inspector Bar */}
      {selectedStop && (
        <div className="px-4 sm:px-6 py-4 border-t border-slate-200 bw:border-white bg-white bw:bg-black flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <MapPin className="w-4 h-4 text-blue-700 bw:text-white shrink-0" />
              <span className="text-sm font-bold text-slate-900 bw:text-white">
                {selectedStop.name}
              </span>
              <span className="text-xs font-medium text-slate-500 bw:text-neutral-300">
                · {selectedStop.stop_type}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 bw:bg-white bw:text-black bw:border-white tabular-nums">
                <Star className="w-3 h-3 fill-amber-400 text-amber-500 bw:fill-black bw:text-black" />
                <span>{selectedStop.safety_rating.toFixed(1)}</span>
              </span>
            </div>

            <p className="text-xs text-slate-600 bw:text-neutral-300">
              {t.nearPrefix} {selectedStop.landmark}
            </p>

            {/* Serving Routes Chips */}
            {connectingRoutes.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {connectingRoutes.map((cr) => (
                  <button
                    key={cr.id}
                    type="button"
                    onClick={() => onSelectRoute?.(cr.id)}
                    className="min-h-[28px] px-2 py-0.5 rounded-md border border-slate-200 bw:border-white bg-slate-50 bw:bg-black hover:bg-slate-100 bw:hover:bg-white bw:hover:text-black text-[11px] font-semibold text-slate-800 bw:text-white inline-flex items-center gap-1 transition-colors"
                  >
                    {cr.mode === 'Train' ? (
                      <TrainFront className="w-3 h-3 text-emerald-700 bw:text-current" />
                    ) : (
                      <Bus className="w-3 h-3 text-blue-800 bw:text-current" />
                    )}
                    <span className="font-mono font-bold">{cr.code}</span>
                    <span>{cr.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {(onSelectOrigin || onSelectDestination) && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onSelectOrigin && (
                <button
                  type="button"
                  onClick={() => onSelectOrigin(selectedStop.id)}
                  disabled={selectedStop.id === destinationStopId}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-emerald-600 bw:border-white bg-emerald-50 bw:bg-black hover:bg-emerald-100 bw:hover:bg-white bw:hover:text-black disabled:opacity-45 text-xs font-semibold text-emerald-900 bw:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  {t.mapSetOrigin}
                </button>
              )}
              {onSelectDestination && (
                <button
                  type="button"
                  onClick={() => onSelectDestination(selectedStop.id)}
                  disabled={selectedStop.id === originStopId}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-blue-700 bw:border-white bg-blue-50 bw:bg-black hover:bg-blue-100 bw:hover:bg-white bw:hover:text-black disabled:opacity-45 text-xs font-semibold text-blue-900 bw:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  {t.mapSetDest}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
