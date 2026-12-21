import { useEffect, useMemo, useRef, useState } from 'react';
import { geoNaturalEarth1, geoPath, geoGraticule10 } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-110m.json';
import { Plus, Minus, RotateCcw } from 'lucide-react';
import type { AirportMeta, DestinationSummary } from '../types';
import { PARTNER_BY_CODE } from '../data/partners';
import { formatDistance, formatDuration } from '../utils/geo';

interface DiscoverMapProps {
  origins: AirportMeta[];
  destinations: DestinationSummary[];
  selectedCode: string | null;
  hoveredCode: string | null;
  onSelect: (code: string) => void;
  onHover: (code: string | null) => void;
  airports: Record<string, AirportMeta>;
  distanceUnit: 'mi' | 'km';
  showAllArcs?: boolean;
}

const WIDTH = 960;
const HEIGHT = 500;

export function DiscoverMap({
  origins,
  destinations,
  selectedCode,
  hoveredCode,
  onSelect,
  onHover,
  airports,
  distanceUnit,
  showAllArcs = true,
}: DiscoverMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  const landFeatures = useMemo(() => {
    const topo = worldAtlas as unknown as Topology<{ countries: GeometryCollection }>;
    return feature(topo, topo.objects.countries);
  }, []);

  const projection = useMemo(() => {
    return geoNaturalEarth1()
      .scale(175)
      .translate([WIDTH / 2, HEIGHT / 2 + 12]);
  }, []);

  const pathGen = useMemo(() => geoPath(projection), [projection]);
  const graticulePath = useMemo(() => pathGen(geoGraticule10()) ?? '', [pathGen]);

  const activeCode = hoveredCode ?? selectedCode;
  const activeDest = useMemo(
    () => (activeCode ? destinations.find((d) => d.code === activeCode) ?? null : null),
    [activeCode, destinations]
  );

  // Build arc GeoJSON lines for background routes (cap visual density for cleanliness)
  const backgroundArcs = useMemo(() => {
    if (!showAllArcs) return [];
    const nonstop = destinations.filter((d) => d.bestStops === 0).slice(0, 220);
    const layover = destinations.filter((d) => d.bestStops > 0).slice(0, 140);
    return [...layover, ...nonstop].map((d) => {
      const it = d.bestItinerary;
      const orig = airports[it.origin];
      if (!orig) return null;
      const coords: [number, number][] = [[orig.lon, orig.lat]];
      for (const h of it.via) {
        const hm = airports[h];
        if (hm) coords.push([hm.lon, hm.lat]);
      }
      coords.push([d.airport.lon, d.airport.lat]);

      const dStr = pathGen({
        type: 'LineString',
        coordinates: coords,
      });
      return {
        code: d.code,
        stops: d.bestStops,
        path: dStr ?? '',
      };
    }).filter((x): x is { code: string; stops: 0 | 1 | 2; path: string } => Boolean(x && x.path));
  }, [destinations, airports, pathGen, showAllArcs]);

  // Active highlighted arcs (all legs for selected/hovered destination)
  const activeArcSegments = useMemo(() => {
    if (!activeDest) return [];
    const it = activeDest.bestItinerary;
    return it.legs
      .map((leg, i) => {
        const a = airports[leg.from];
        const b = airports[leg.to];
        if (!a || !b) return null;
        const path = pathGen({
          type: 'LineString',
          coordinates: [
            [a.lon, a.lat],
            [b.lon, b.lat],
          ],
        });
        if (!path) return null;
        return {
          key: `${it.id}-${i}`,
          path,
          color: it.partner.color,
          stops: it.stops,
        };
      })
      .filter((x): x is { key: string; path: string; color: string; stops: 0 | 1 | 2 } => Boolean(x));
  }, [activeDest, airports, pathGen]);

  // Projected destination dots (render 2-stop, 1-stop, then nonstop on top)
  const projectedDests = useMemo(() => {
    const ordered = [...destinations].sort((a, b) => b.bestStops - a.bestStops);
    return ordered
      .map((d) => {
        const pt = projection([d.airport.lon, d.airport.lat]);
        if (!pt) return null;
        return { d, x: pt[0], y: pt[1] };
      })
      .filter((item): item is { d: DestinationSummary; x: number; y: number } => Boolean(item));
  }, [destinations, projection]);

  const projectedOrigins = useMemo(() => {
    return origins
      .map((o) => {
        const pt = projection([o.lon, o.lat]);
        if (!pt) return null;
        return { o, x: pt[0], y: pt[1] };
      })
      .filter((item): item is { o: AirportMeta; x: number; y: number } => Boolean(item));
  }, [origins, projection]);

  // Active via hub markers
  const activeViaMarkers = useMemo(() => {
    if (!activeDest) return [];
    return activeDest.bestItinerary.via
      .map((code) => {
        const ap = airports[code];
        if (!ap) return null;
        const pt = projection([ap.lon, ap.lat]);
        if (!pt) return null;
        return { ap, x: pt[0], y: pt[1] };
      })
      .filter((x): x is { ap: AirportMeta; x: number; y: number } => Boolean(x));
  }, [activeDest, airports, projection]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    setZoom((z) => Math.max(1, Math.min(7, z * factor)));
  };

  useEffect(() => {
    if (zoom === 1) setPan({ x: 0, y: 0 });
  }, [zoom]);

  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (rect) {
      setTooltipPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    }
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    const maxPanX = (WIDTH * (zoom - 1)) / 2;
    const maxPanY = (HEIGHT * (zoom - 1)) / 2;
    setPan({
      x: Math.max(-maxPanX, Math.min(maxPanX, dragStartRef.current.panX + dx)),
      y: Math.max(-maxPanY, Math.min(maxPanY, dragStartRef.current.panY + dy)),
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const dotRadius = (stops: number, active: boolean) => {
    const scale = 1 / Math.sqrt(zoom);
    const base = active ? 6.2 : stops === 0 ? 4.2 : stops === 1 ? 3.1 : 2.5;
    return base * scale;
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#DCE1E7] bg-[#E8EFF5] shadow-sm select-none">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className={`block h-full w-full ${isDragging ? 'cursor-grabbing' : zoom > 1 ? 'cursor-grab' : 'cursor-default'}`}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          handleMouseUp();
          onHover(null);
        }}
      >
        <defs>
          <radialGradient id="oceanGlow" cx="50%" cy="45%" r="65%">
            <stop offset="0%" stopColor="#EFF4F8" />
            <stop offset="100%" stopColor="#DCE6F0" />
          </radialGradient>
        </defs>

        <rect width={WIDTH} height={HEIGHT} fill="url(#oceanGlow)" />

        <g transform={`translate(${WIDTH / 2 + pan.x}, ${HEIGHT / 2 + pan.y}) scale(${zoom}) translate(${-WIDTH / 2}, ${-HEIGHT / 2})`}>
          {/* Graticule */}
          <path d={graticulePath} fill="none" stroke="#C6D4E1" strokeWidth={0.4 / zoom} strokeOpacity={0.65} />

          {/* Countries */}
          <g>
            {landFeatures.features.map((f, idx) => (
              <path
                key={String(f.id ?? idx)}
                d={pathGen(f) ?? ''}
                fill="#FAF9F5"
                stroke="#CFD8E1"
                strokeWidth={0.55 / zoom}
              />
            ))}
          </g>

          {/* Background great-circle arcs */}
          <g pointerEvents="none">
            {backgroundArcs.map((arc) => {
              const isDim = Boolean(activeCode && arc.code !== activeCode);
              return (
                <path
                  key={arc.code}
                  d={arc.path}
                  fill="none"
                  stroke={arc.stops === 0 ? '#0A7B5C' : arc.stops === 1 ? '#D97706' : '#64748B'}
                  strokeWidth={(arc.stops === 0 ? 1.1 : 0.7) / Math.sqrt(zoom)}
                  strokeOpacity={isDim ? 0.06 : arc.stops === 0 ? 0.28 : 0.16}
                  strokeDasharray={arc.stops === 0 ? undefined : `${3 / Math.sqrt(zoom)},${3 / Math.sqrt(zoom)}`}
                />
              );
            })}
          </g>

          {/* Highlighted route arc(s) */}
          <g pointerEvents="none">
            {activeArcSegments.map((seg) => (
              <path
                key={seg.key}
                d={seg.path}
                fill="none"
                stroke={seg.stops === 0 ? '#0A7B5C' : seg.color}
                strokeWidth={2.6 / Math.sqrt(zoom)}
                strokeLinecap="round"
                strokeOpacity={0.95}
              />
            ))}
          </g>

          {/* Destination dots */}
          <g>
            {projectedDests.map(({ d, x, y }) => {
              const active = activeCode === d.code;
              const isNonstop = d.bestStops === 0;
              const isOneStop = d.bestStops === 1;
              const fill = isNonstop ? '#0A7B5C' : isOneStop ? '#D97706' : '#64748B';
              const r = dotRadius(d.bestStops, active);
              return (
                <g
                  key={d.code}
                  className="cursor-pointer"
                  onMouseEnter={() => onHover(d.code)}
                  onMouseLeave={() => onHover(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(d.code);
                  }}
                >
                  {/* Generous hit target */}
                  <circle cx={x} cy={y} r={Math.max(r * 2.1, 6 / Math.sqrt(zoom))} fill="transparent" />
                  {active && (
                    <circle
                      cx={x}
                      cy={y}
                      r={r * 1.9}
                      fill={fill}
                      fillOpacity={0.2}
                      stroke={fill}
                      strokeWidth={1 / Math.sqrt(zoom)}
                    />
                  )}
                  <circle
                    cx={x}
                    cy={y}
                    r={r}
                    fill={fill}
                    stroke="#FFFFFF"
                    strokeWidth={(active ? 1.8 : 0.9) / Math.sqrt(zoom)}
                    fillOpacity={activeCode && !active ? 0.55 : 0.95}
                  />
                  {(active || (zoom >= 2.2 && isNonstop)) && (
                    <text
                      x={x}
                      y={y - r - 3 / Math.sqrt(zoom)}
                      textAnchor="middle"
                      fontSize={(active ? 10 : 8.5) / Math.sqrt(zoom)}
                      fontWeight={active ? 700 : 600}
                      fontFamily="JetBrains Mono, monospace"
                      fill="#141C24"
                      stroke="#FFFFFF"
                      strokeWidth={2.5 / Math.sqrt(zoom)}
                      paintOrder="stroke"
                    >
                      {d.code}
                    </text>
                  )}
                </g>
              );
            })}
          </g>

          {/* Via hub markers when inspecting a connecting itinerary */}
          <g pointerEvents="none">
            {activeViaMarkers.map(({ ap, x, y }) => (
              <g key={`via-${ap.code}`}>
                <circle
                  cx={x}
                  cy={y}
                  r={4.5 / Math.sqrt(zoom)}
                  fill="#FFFFFF"
                  stroke="#B45309"
                  strokeWidth={2 / Math.sqrt(zoom)}
                />
                <text
                  x={x}
                  y={y + 13 / Math.sqrt(zoom)}
                  textAnchor="middle"
                  fontSize={9 / Math.sqrt(zoom)}
                  fontWeight={700}
                  fontFamily="JetBrains Mono, monospace"
                  fill="#92400E"
                  stroke="#FFFFFF"
                  strokeWidth={2.5 / Math.sqrt(zoom)}
                  paintOrder="stroke"
                >
                  via {ap.code}
                </text>
              </g>
            ))}
          </g>

          {/* Origin marker(s) */}
          <g pointerEvents="none">
            {projectedOrigins.map(({ o, x, y }) => (
              <g key={`orig-${o.code}`}>
                <circle cx={x} cy={y} r={9.5 / Math.sqrt(zoom)} fill="#006FCF" fillOpacity={0.2} />
                <circle
                  cx={x}
                  cy={y}
                  r={5.2 / Math.sqrt(zoom)}
                  fill="#006FCF"
                  stroke="#FFFFFF"
                  strokeWidth={2 / Math.sqrt(zoom)}
                />
                <text
                  x={x}
                  y={y - 9 / Math.sqrt(zoom)}
                  textAnchor="middle"
                  fontSize={9.5 / Math.sqrt(zoom)}
                  fontWeight={700}
                  fontFamily="JetBrains Mono, monospace"
                  fill="#004A8F"
                  stroke="#FFFFFF"
                  strokeWidth={2.8 / Math.sqrt(zoom)}
                  paintOrder="stroke"
                >
                  {o.code}
                </text>
              </g>
            ))}
          </g>
        </g>
      </svg>

      {/* Legend (bottom-left) */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-[#DCE1E7] bg-white/92 px-3 py-1.5 text-[11px] font-medium text-[#334155] backdrop-blur-sm shadow-sm">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#006FCF] ring-2 ring-[#006FCF]/20" />
          Origin
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#0A7B5C]" />
          Nonstop
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
          1-stop (same airline)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#64748B]" />
          2-stop
        </span>
      </div>

      {/* Zoom Controls (bottom-right) */}
      <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-xl border border-[#DCE1E7] bg-white/92 p-1 backdrop-blur-sm shadow-sm">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(7, z * 1.4))}
          className="rounded-lg p-1.5 text-[#334155] hover:bg-[#F0F2F5] cursor-pointer"
          title="Zoom in"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(1, z / 1.4))}
          className="rounded-lg p-1.5 text-[#334155] hover:bg-[#F0F2F5] cursor-pointer"
          title="Zoom out"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        {zoom > 1 && (
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            className="rounded-lg p-1.5 text-[#334155] hover:bg-[#F0F2F5] cursor-pointer"
            title="Reset view"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Floating Tooltip */}
      {hoveredCode && activeDest && tooltipPos && (
        <div
          className="pointer-events-none absolute z-20 w-64 rounded-xl border border-[#DCE1E7] bg-white/98 p-3 shadow-lg shadow-[#141C24]/12 backdrop-blur-sm"
          style={{
            left: Math.min(tooltipPos.x + 14, (svgRef.current?.clientWidth ?? 600) - 270),
            top: Math.max(10, tooltipPos.y - 12),
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-[#141C24]">
                {activeDest.airport.city}
              </div>
              <div className="truncate text-[11px] text-[#64748B]">
                {activeDest.airport.country} · {activeDest.airport.region}
              </div>
            </div>
            <span className="shrink-0 rounded bg-[#F0F2F5] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#141C24]">
              {activeDest.code}
            </span>
          </div>

          <div className="mt-2 flex items-center gap-2 border-t border-[#EDF0F3] pt-2 text-[11px]">
            <span
              className={`rounded-full px-2 py-0.5 font-semibold ${
                activeDest.bestStops === 0
                  ? 'bg-[#0A7B5C]/12 text-[#0A7B5C]'
                  : activeDest.bestStops === 1
                    ? 'bg-[#D97706]/12 text-[#B45309]'
                    : 'bg-[#64748B]/12 text-[#475569]'
              }`}
            >
              {activeDest.bestStops === 0
                ? 'Nonstop'
                : `${activeDest.bestStops}-stop via ${activeDest.bestItinerary.via.join(', ')}`}
            </span>
            <span className="font-mono text-[#334155] tabular-nums">
              ~{formatDuration(activeDest.bestEstTotalMinutes)}
            </span>
            <span className="text-[#94A3B8]">·</span>
            <span className="font-mono text-[#64748B] tabular-nums">
              {formatDistance(activeDest.bestDistanceKm, distanceUnit)}
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap gap-1">
            {activeDest.airlines.slice(0, 5).map((code) => {
              const p = PARTNER_BY_CODE[code];
              if (!p) return null;
              return (
                <span
                  key={code}
                  className="inline-flex items-center gap-1 rounded bg-[#F6F5F1] px-1.5 py-0.5 text-[10px] font-medium text-[#334155]"
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: p.color }} />
                  {code} ({p.ratioLabel})
                </span>
              );
            })}
            {activeDest.airlines.length > 5 && (
              <span className="px-1 text-[10px] text-[#64748B]">
                +{activeDest.airlines.length - 5}
              </span>
            )}
          </div>
          <div className="mt-1.5 text-[10px] text-[#006FCF]">Click for transfer options & booking →</div>
        </div>
      )}
    </div>
  );
}
