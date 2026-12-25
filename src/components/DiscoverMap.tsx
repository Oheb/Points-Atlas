import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { geoNaturalEarth1, geoPath, geoGraticule10, geoInterpolate } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-110m.json';
import { Plus, Minus, RotateCcw, Crosshair, X, Armchair } from 'lucide-react';
import type { AirportMeta, AmexCardId, DestinationSummary, LoungeType, MultiLegPlan } from '../types';
import { PARTNER_BY_CODE } from '../data/partners';
import { LOUNGE_TYPE_INFO } from '../data/loungeInfo';
import { filterLounges, getLoungesAtAirport, getLoungeTypesAtAirport } from '../utils/lounges';
import { formatDistance, formatDuration } from '../utils/geo';

interface DiscoverMapProps {
  origins: AirportMeta[];
  destinations: DestinationSummary[];
  selectedCode: string | null;
  hoveredCode: string | null;
  onSelect: (code: string) => void;
  onHover: (code: string | null) => void;
  onClearSelection?: () => void;
  airports: Record<string, AirportMeta>;
  distanceUnit: 'mi' | 'km';
  showAllArcs?: boolean;
  /** Automatically frame & zoom the map proportionally to the active route */
  autoFitRoute?: boolean;
  /** Optional multi-leg plan preview (color-coded green single-airline vs orange hacker fare) */
  multiLegPreview?: MultiLegPlan | null;
  /** Optional U.S. Amex card filter for tooltip lounge summary */
  amexCardFilter?: AmexCardId | 'all';
  /** Optional lounge type filter for tooltip lounge summary */
  loungeTypeFilter?: LoungeType[];
}

const WIDTH = 960;
const HEIGHT = 500;
const MIN_ZOOM = 1;
const MAX_ZOOM = 8;

function clampPan(pan: { x: number; y: number }, zoom: number): { x: number; y: number } {
  const maxPanX = (WIDTH * (zoom - 1)) / 2;
  const maxPanY = (HEIGHT * (zoom - 1)) / 2;
  return {
    x: Math.max(-maxPanX, Math.min(maxPanX, pan.x)),
    y: Math.max(-maxPanY, Math.min(maxPanY, pan.y)),
  };
}

/**
 * Converts a browser clientX/clientY coordinate into exact SVG viewBox coordinates
 * accounting for `preserveAspectRatio="xMidYMid meet"` letterboxing.
 */
function clientToSvgPoint(svg: SVGSVGElement, clientX: number, clientY: number): { x: number; y: number } {
  const rect = svg.getBoundingClientRect();
  const scale = Math.min(rect.width / WIDTH, rect.height / HEIGHT);
  const renderedW = WIDTH * scale;
  const renderedH = HEIGHT * scale;
  const offsetX = rect.left + (rect.width - renderedW) / 2;
  const offsetY = rect.top + (rect.height - renderedH) / 2;
  return {
    x: (clientX - offsetX) / scale,
    y: (clientY - offsetY) / scale,
  };
}

function getSvgUnitsPerPixel(svg: SVGSVGElement): number {
  const rect = svg.getBoundingClientRect();
  const scale = Math.min(rect.width / WIDTH, rect.height / HEIGHT);
  return scale > 0 ? 1 / scale : 1;
}

export function DiscoverMap({
  origins,
  destinations,
  selectedCode,
  hoveredCode,
  onSelect,
  onHover,
  onClearSelection,
  airports,
  distanceUnit,
  showAllArcs = true,
  autoFitRoute = false,
  multiLegPreview = null,
  amexCardFilter = 'all',
  loungeTypeFilter = [],
}: DiscoverMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<{ zoom: number; pan: { x: number; y: number } }>({
    zoom: 1,
    pan: { x: 0, y: 0 },
  });
  const [cursorZoom, setCursorZoom] = useState(true);
  const [smoothTransition, setSmoothTransition] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    panX: number;
    panY: number;
    moved: boolean;
  } | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);
  const transitionTimerRef = useRef<number | null>(null);

  const { zoom, pan } = view;

  const triggerSmooth = useCallback(() => {
    setSmoothTransition(true);
    if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current);
    transitionTimerRef.current = window.setTimeout(() => setSmoothTransition(false), 180);
  }, []);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current);
    };
  }, []);

  const zoomAtPoint = useCallback(
    (factor: number, focalX: number, focalY: number, animate = false) => {
      if (animate) triggerSmooth();
      else setSmoothTransition(false);

      setView((prev) => {
        const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prev.zoom * factor));
        if (Math.abs(nextZoom - prev.zoom) < 1e-4) return prev;
        if (nextZoom <= 1.001) {
          return { zoom: 1, pan: { x: 0, y: 0 } };
        }
        const ratio = nextZoom / prev.zoom;
        const nextPan = {
          x: focalX - WIDTH / 2 - (focalX - WIDTH / 2 - prev.pan.x) * ratio,
          y: focalY - HEIGHT / 2 - (focalY - HEIGHT / 2 - prev.pan.y) * ratio,
        };
        return { zoom: nextZoom, pan: clampPan(nextPan, nextZoom) };
      });
    },
    [triggerSmooth]
  );

  // Native non-passive wheel listener for smooth exponential trackpad & mouse-wheel zoom
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();

      // Normalize delta across mouse wheel / trackpad / line / page modes
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 16;
      else if (e.deltaMode === 2) dy *= 400;

      // Clamp extreme spikes from fast scroll wheels so zooming feels controlled and silky
      const clampedDy = Math.max(-100, Math.min(100, dy));
      if (Math.abs(clampedDy) < 0.01) return;

      // Trackpad pinch (ctrlKey) gets slightly finer feel than normal scroll
      const sensitivity = e.ctrlKey ? 0.0045 : 0.0022;
      const factor = Math.exp(-clampedDy * sensitivity);

      const focal = cursorZoom
        ? clientToSvgPoint(svg, e.clientX, e.clientY)
        : { x: WIDTH / 2, y: HEIGHT / 2 };

      zoomAtPoint(factor, focal.x, focal.y, false);
    };

    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [cursorZoom, zoomAtPoint]);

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

  // Auto-fit & proportionally zoom to active route when enabled (e.g. Direct Route builder)
  const routeFitKey = useMemo(() => {
    if (!autoFitRoute) return '';
    if (multiLegPreview) {
      return `ml:${multiLegPreview.id}`;
    }
    const origKey = origins.map((o) => o.code).join(',');
    const dest = selectedCode ? destinations.find((d) => d.code === selectedCode) ?? destinations[0] : destinations[0];
    if (!dest) return origKey;
    const viaKey = dest.bestItinerary.via.join(',');
    return `${origKey}|${viaKey}|${dest.code}`;
  }, [autoFitRoute, multiLegPreview, origins, destinations, selectedCode]);

  useEffect(() => {
    if (!autoFitRoute) return;

    const targetDest =
      (selectedCode ? destinations.find((d) => d.code === selectedCode) : undefined) ??
      destinations[0] ??
      null;

    const pts: [number, number][] = [];
    let crossesAntimeridian = false;

    const allLegs = multiLegPreview
      ? multiLegPreview.segments.flatMap((s) => s.itinerary.legs)
      : targetDest
        ? targetDest.bestItinerary.legs
        : [];

    if (allLegs.length > 0) {
      for (const leg of allLegs) {
        const a = airports[leg.from];
        const b = airports[leg.to];
        if (!a || !b) continue;
        // Detect trans-Pacific routes crossing ±180° where zoomed Natural Earth framing splits edges
        if (Math.abs(a.lon - b.lon) > 180) {
          crossesAntimeridian = true;
        }
        const interp = geoInterpolate([a.lon, a.lat], [b.lon, b.lat]);
        const steps = 16;
        for (let i = 0; i <= steps; i++) {
          const coord = interp(i / steps);
          const p = projection(coord);
          if (p) pts.push(p);
        }
      }
    } else {
      for (const o of origins) {
        const p = projection([o.lon, o.lat]);
        if (p) pts.push(p);
      }
    }

    if (pts.length === 0 || crossesAntimeridian) {
      triggerSmooth();
      setView({ zoom: 1, pan: { x: 0, y: 0 } });
      return;
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [x, y] of pts) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }

    const spanX = maxX - minX;
    const spanY = maxY - minY;

    // If points span nearly the entire globe horizontally, stay at full world framing
    if (spanX > WIDTH * 0.72) {
      triggerSmooth();
      setView({ zoom: 1, pan: { x: 0, y: 0 } });
      return;
    }

    // Leave generous padding around endpoints & arc peak so labels and legend don't crowd
    const padFill = 0.58;
    const minSpan = 75; // avoid zooming excessively tight on very short regional hops
    const effW = Math.max(spanX, minSpan);
    const effH = Math.max(spanY, minSpan * (HEIGHT / WIDTH));

    const fitZoom = Math.min(
      6.0,
      Math.max(1, Math.min((WIDTH * padFill) / effW, (HEIGHT * padFill) / effH))
    );

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const nextPan = clampPan(
      {
        x: (WIDTH / 2 - cx) * fitZoom,
        y: (HEIGHT / 2 - cy) * fitZoom,
      },
      fitZoom
    );

    setSmoothTransition(true);
    if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current);
    transitionTimerRef.current = window.setTimeout(() => setSmoothTransition(false), 320);

    setView({ zoom: fitZoom, pan: nextPan });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFitRoute, routeFitKey]);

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

  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    setSmoothTransition(false);
    setIsDragging(true);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (svg) {
      const rect = svg.getBoundingClientRect();
      setTooltipPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    }
    if (!isDragging || !dragStartRef.current || !svg) return;
    const rawDx = e.clientX - dragStartRef.current.clientX;
    const rawDy = e.clientY - dragStartRef.current.clientY;
    if (Math.hypot(rawDx, rawDy) > 4) {
      dragStartRef.current.moved = true;
    }
    if (zoom <= 1) return;
    const unitsPerPx = getSvgUnitsPerPixel(svg);
    setView((prev) => ({
      zoom: prev.zoom,
      pan: clampPan(
        {
          x: dragStartRef.current!.panX + rawDx * unitsPerPx,
          y: dragStartRef.current!.panY + rawDy * unitsPerPx,
        },
        prev.zoom
      ),
    }));
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleCanvasClick = () => {
    const wasDrag = dragStartRef.current?.moved ?? false;
    dragStartRef.current = null;
    if (!wasDrag && selectedCode && onClearSelection) {
      onClearSelection();
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const focal = cursorZoom
      ? clientToSvgPoint(svg, e.clientX, e.clientY)
      : { x: WIDTH / 2, y: HEIGHT / 2 };
    zoomAtPoint(1.5, focal.x, focal.y, true);
  };

  const dotRadius = (stops: number, active: boolean) => {
    const scale = 1 / Math.sqrt(zoom);
    const base = active ? 6.2 : stops === 0 ? 4.2 : stops === 1 ? 3.1 : 2.5;
    return base * scale;
  };

  const selectedDestObj = useMemo(
    () => (selectedCode ? destinations.find((d) => d.code === selectedCode) ?? null : null),
    [selectedCode, destinations]
  );

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#DCE1E7] bg-[#E8EFF5] shadow-sm select-none">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className={`block h-full w-full ${isDragging ? 'cursor-grabbing' : zoom > 1 ? 'cursor-grab' : 'cursor-default'}`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onClick={handleCanvasClick}
        onDoubleClick={handleDoubleClick}
        onMouseLeave={() => {
          handleMouseUp();
          dragStartRef.current = null;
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

        <g
          transform={`translate(${WIDTH / 2 + pan.x}, ${HEIGHT / 2 + pan.y}) scale(${zoom}) translate(${-WIDTH / 2}, ${-HEIGHT / 2})`}
          style={smoothTransition ? { transition: 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)' } : undefined}
        >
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
            {multiLegPreview ? (
              multiLegPreview.segments.flatMap((seg) => {
                const lineColor = multiLegPreview.isSingleAirline ? '#0A7B5C' : '#D97706';
                const isLayoverLeg = seg.itinerary.stops > 0;
                return seg.itinerary.legs.map((leg, i) => {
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
                  return (
                    <path
                      key={`ml-${seg.index}-${i}`}
                      d={path}
                      fill="none"
                      stroke={lineColor}
                      strokeWidth={2.7 / Math.sqrt(zoom)}
                      strokeLinecap="round"
                      strokeOpacity={0.95}
                      strokeDasharray={
                        isLayoverLeg ? `${5 / Math.sqrt(zoom)},${3.5 / Math.sqrt(zoom)}` : undefined
                      }
                    />
                  );
                });
              })
            ) : (
              activeArcSegments.map((seg) => (
                <path
                  key={seg.key}
                  d={seg.path}
                  fill="none"
                  stroke={seg.stops === 0 ? '#0A7B5C' : seg.color}
                  strokeWidth={2.6 / Math.sqrt(zoom)}
                  strokeLinecap="round"
                  strokeOpacity={0.95}
                />
              ))
            )}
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
                    if (dragStartRef.current?.moved) {
                      dragStartRef.current = null;
                      return;
                    }
                    dragStartRef.current = null;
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

          {/* Multi-leg stop & layover markers */}
          {multiLegPreview ? (
            <g pointerEvents="none">
              {/* Intermediate layover hubs inside legs */}
              {multiLegPreview.segments.flatMap((seg) =>
                seg.itinerary.via.map((hubCode) => {
                  const ap = airports[hubCode];
                  if (!ap) return null;
                  const pt = projection([ap.lon, ap.lat]);
                  if (!pt) return null;
                  const [x, y] = pt;
                  return (
                    <g key={`ml-via-${seg.index}-${hubCode}`}>
                      <circle
                        cx={x}
                        cy={y}
                        r={4.2 / Math.sqrt(zoom)}
                        fill="#FFFFFF"
                        stroke={multiLegPreview.isSingleAirline ? '#0A7B5C' : '#B45309'}
                        strokeWidth={1.8 / Math.sqrt(zoom)}
                      />
                      <text
                        x={x}
                        y={y + 12 / Math.sqrt(zoom)}
                        textAnchor="middle"
                        fontSize={8.5 / Math.sqrt(zoom)}
                        fontWeight={700}
                        fontFamily="JetBrains Mono, monospace"
                        fill={multiLegPreview.isSingleAirline ? '#065F46' : '#92400E'}
                        stroke="#FFFFFF"
                        strokeWidth={2.5 / Math.sqrt(zoom)}
                        paintOrder="stroke"
                      >
                        via {hubCode}
                      </text>
                    </g>
                  );
                })
              )}

              {/* Numbered trip stops (origin -> stop 1 -> stop 2 -> ...) */}
              {(() => {
                const orderedCodes: string[] = [];
                if (multiLegPreview.segments.length > 0) {
                  orderedCodes.push(multiLegPreview.segments[0].itinerary.origin);
                  for (const seg of multiLegPreview.segments) {
                    orderedCodes.push(seg.itinerary.destination);
                  }
                }
                const fillColor = multiLegPreview.isSingleAirline ? '#0A7B5C' : '#D97706';
                return orderedCodes.map((code, idx) => {
                  const ap = airports[code];
                  if (!ap) return null;
                  const pt = projection([ap.lon, ap.lat]);
                  if (!pt) return null;
                  const [x, y] = pt;
                  const isStart = idx === 0;
                  const r = (isStart ? 6.5 : 5.8) / Math.sqrt(zoom);
                  return (
                    <g key={`ml-stop-${idx}-${code}`}>
                      <circle
                        cx={x}
                        cy={y}
                        r={r * 1.65}
                        fill={isStart ? '#006FCF' : fillColor}
                        fillOpacity={0.2}
                      />
                      <circle
                        cx={x}
                        cy={y}
                        r={r}
                        fill={isStart ? '#006FCF' : fillColor}
                        stroke="#FFFFFF"
                        strokeWidth={1.8 / Math.sqrt(zoom)}
                      />
                      <text
                        x={x}
                        y={y + 2.5 / Math.sqrt(zoom)}
                        textAnchor="middle"
                        fontSize={6.8 / Math.sqrt(zoom)}
                        fontWeight={700}
                        fontFamily="JetBrains Mono, monospace"
                        fill="#FFFFFF"
                      >
                        {idx + 1}
                      </text>
                      <text
                        x={x}
                        y={y - r - 3.5 / Math.sqrt(zoom)}
                        textAnchor="middle"
                        fontSize={9.5 / Math.sqrt(zoom)}
                        fontWeight={700}
                        fontFamily="JetBrains Mono, monospace"
                        fill="#141C24"
                        stroke="#FFFFFF"
                        strokeWidth={2.6 / Math.sqrt(zoom)}
                        paintOrder="stroke"
                      >
                        {code}
                      </text>
                    </g>
                  );
                });
              })()}
            </g>
          ) : (
            <>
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
            </>
          )}
        </g>
      </svg>

      {/* Multi-leg Status Chip (top-left) */}
      {multiLegPreview && (
        <div
          className={`pointer-events-none absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold shadow-sm backdrop-blur-sm ${
            multiLegPreview.isSingleAirline
              ? 'border-[#0A7B5C]/30 bg-[#F2FBF7]/95 text-[#065F46]'
              : 'border-[#D97706]/35 bg-[#FFFBEB]/95 text-[#92400E]'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              multiLegPreview.isSingleAirline ? 'bg-[#0A7B5C]' : 'bg-[#D97706]'
            }`}
          />
          {multiLegPreview.isSingleAirline ? (
            <span>Single airline · {multiLegPreview.airlinesUsed[0]}</span>
          ) : (
            <span>
              Hacker fare · {multiLegPreview.airlinesUsed.length} airlines (
              {multiLegPreview.airlinesUsed.join(' + ')})
            </span>
          )}
        </div>
      )}

      {/* Selected Destination Clear Chip (top-left) */}
      {!multiLegPreview && selectedDestObj && onClearSelection && (
        <div className="absolute left-3 top-3 z-10 flex items-center gap-2 rounded-xl border border-[#006FCF]/25 bg-white/95 py-1.5 pl-3 pr-1.5 text-xs font-medium text-[#141C24] shadow-sm backdrop-blur-sm">
          <span className="h-2 w-2 rounded-full bg-[#006FCF]" />
          <span className="font-mono text-[11px] font-bold text-[#0058A8]">{selectedDestObj.code}</span>
          <span className="max-w-[140px] truncate">{selectedDestObj.airport.city}</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClearSelection();
            }}
            className="inline-flex items-center gap-0.5 rounded-lg bg-[#F0F2F5] px-2 py-0.5 text-[11px] font-semibold text-[#334155] transition-colors hover:bg-[#E2E5EA] hover:text-[#141C24] cursor-pointer"
            title="Unselect destination (Esc)"
          >
            <X className="h-3 w-3" />
            Unselect
          </button>
        </div>
      )}

      {/* Bottom Overlay Bar (prevents legend & zoom toolbar overlap at any width) */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-end justify-between gap-2">
        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-xl border border-[#DCE1E7] bg-white/92 px-2.5 py-1.5 text-[11px] font-medium text-[#334155] backdrop-blur-sm shadow-sm">
          {multiLegPreview ? (
            <>
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2.5 w-2.5 rounded-full bg-[#006FCF]" />
                Start
              </span>
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0A7B5C]" />
                Single airline
              </span>
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
                Hacker fare
              </span>
            </>
          ) : (
            <>
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2.5 w-2.5 rounded-full bg-[#006FCF] ring-2 ring-[#006FCF]/20" />
                Origin
              </span>
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0A7B5C]" />
                Nonstop
              </span>
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
                {autoFitRoute ? '1-stop' : '1-stop (same airline)'}
              </span>
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2.5 w-2.5 rounded-full bg-[#64748B]" />
                2-stop
              </span>
            </>
          )}
        </div>

        {/* Zoom & Pointer-Lock Controls */}
        <div className="pointer-events-auto ml-auto flex items-center gap-1 rounded-xl border border-[#DCE1E7] bg-white/92 p-1 backdrop-blur-sm shadow-sm">
          <button
            type="button"
            onClick={() => setCursorZoom((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
              cursorZoom
                ? 'bg-[#006FCF]/12 text-[#0058A8]'
                : 'text-[#64748B] hover:bg-[#F0F2F5] hover:text-[#141C24]'
            }`}
            title={
              cursorZoom
                ? 'Cursor zoom ON: scroll zooms toward your mouse pointer. Click to zoom toward center.'
                : 'Cursor zoom OFF: scroll zooms toward map center. Click to zoom toward your mouse pointer.'
            }
            aria-pressed={cursorZoom}
          >
            <Crosshair className="h-3.5 w-3.5" />
            {!autoFitRoute && (
              <span className="hidden sm:inline">{cursorZoom ? 'Cursor zoom' : 'Center zoom'}</span>
            )}
          </button>

          <span className="mx-0.5 h-4 w-px bg-[#E2E5EA]" />

          <button
            type="button"
            onClick={() => zoomAtPoint(1.28, WIDTH / 2, HEIGHT / 2, true)}
            className="rounded-lg p-1.5 text-[#334155] hover:bg-[#F0F2F5] cursor-pointer"
            title="Zoom in"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          {zoom > 1.01 && (
            <span className="px-1 font-mono text-[10px] font-semibold text-[#52606D] tabular-nums">
              {zoom.toFixed(1)}×
            </span>
          )}
          <button
            type="button"
            onClick={() => zoomAtPoint(1 / 1.28, WIDTH / 2, HEIGHT / 2, true)}
            className="rounded-lg p-1.5 text-[#334155] hover:bg-[#F0F2F5] cursor-pointer"
            title="Zoom out"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          {zoom > 1.01 && (
            <button
              type="button"
              onClick={() => {
                triggerSmooth();
                setView({ zoom: 1, pan: { x: 0, y: 0 } });
              }}
              className="rounded-lg p-1.5 text-[#334155] hover:bg-[#F0F2F5] cursor-pointer"
              title="Reset view"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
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

          {/* Amex Global Lounge Collection hover summary */}
          {(() => {
            const allAtAirport = getLoungesAtAirport(activeDest.code);
            if (amexCardFilter === 'gold') {
              return (
                <div className="mt-2 border-t border-[#EDF0F3] pt-1.5 text-[10px] text-[#92400E]">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Armchair className="h-3 w-3" />
                    U.S. Amex Gold: No lounge access
                  </span>
                </div>
              );
            }
            const matching = filterLounges(allAtAirport, amexCardFilter, loungeTypeFilter);
            const types = getLoungeTypesAtAirport(activeDest.code, amexCardFilter, loungeTypeFilter);
            if (matching.length === 0) return null;
            return (
              <div className="mt-2 border-t border-[#EDF0F3] pt-1.5">
                <div className="flex items-center gap-1 text-[10px] font-semibold text-[#334155]">
                  <Armchair className="h-3 w-3 text-[#006FCF]" />
                  <span>
                    {matching.length} Amex GLC lounge{matching.length > 1 ? 's' : ''}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {types.map((t) => {
                    const meta = LOUNGE_TYPE_INFO[t];
                    return (
                      <span
                        key={t}
                        className="rounded px-1.5 py-0.5 text-[9px] font-semibold text-white"
                        style={{ backgroundColor: meta.color }}
                      >
                        {meta.shortName}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          <div className="mt-1.5 text-[10px] text-[#006FCF]">Click for transfer options, lounges & booking →</div>
        </div>
      )}
    </div>
  );
}
