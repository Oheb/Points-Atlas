import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Clock,
  ExternalLink,
  AlertCircle,
  Calendar,
  Plane,
  ChevronDown,
  ChevronUp,
  Plus,
  X,
  Shuffle,
  CheckCircle2,
  GripVertical,
  Armchair,
} from 'lucide-react';
import type { AirportMeta, ComputedItinerary, LocationSelection, MultiLegPlan } from '../types';
import { TRANSFER_PARTNERS } from '../data/partners';
import { LOUNGE_TYPE_INFO } from '../data/loungeInfo';
import { getLoungesAtAirport, getLoungeTypesAtAirport } from '../utils/lounges';
import { formatDistance, formatDuration } from '../utils/geo';
import { AirportPicker } from './AirportPicker';
import { DiscoverMap } from './DiscoverMap';
import type { RouteGraph } from '../utils/router';
import { findMultiLegPlans, findRoutesBetween } from '../utils/router';

interface DirectRouteViewProps {
  origin: LocationSelection | null;
  destination: LocationSelection | null;
  onChangeOrigin: (loc: LocationSelection | null) => void;
  onChangeDestination: (loc: LocationSelection | null) => void;
  graph: RouteGraph;
  airports: Record<string, AirportMeta>;
  routeCounts: Record<string, number>;
  distanceUnit: 'mi' | 'km';
}

interface ExampleStop {
  id: string;
  codes: string[];
  isCity: boolean;
}

const EXAMPLE_TRIPS: { label: string; stops: ExampleStop[] }[] = [
  {
    label: 'NYC → London',
    stops: [
      { id: 'city:NYC', codes: ['JFK', 'LGA', 'EWR'], isCity: true },
      { id: 'city:LON', codes: ['LHR', 'LGW', 'LCY', 'STN'], isCity: true },
    ],
  },
  {
    label: 'LAX → Tokyo',
    stops: [
      { id: 'LAX', codes: ['LAX'], isCity: false },
      { id: 'city:TYO', codes: ['HND', 'NRT'], isCity: true },
    ],
  },
  {
    label: 'MIA → Madrid',
    stops: [
      { id: 'MIA', codes: ['MIA'], isCity: false },
      { id: 'MAD', codes: ['MAD'], isCity: false },
    ],
  },
  {
    label: 'NYC → LON → PAR',
    stops: [
      { id: 'city:NYC', codes: ['JFK', 'LGA', 'EWR'], isCity: true },
      { id: 'city:LON', codes: ['LHR', 'LGW', 'LCY', 'STN'], isCity: true },
      { id: 'city:PAR', codes: ['CDG', 'ORY'], isCity: true },
    ],
  },
  {
    label: 'LAX → TYO → SIN',
    stops: [
      { id: 'LAX', codes: ['LAX'], isCity: false },
      { id: 'city:TYO', codes: ['HND', 'NRT'], isCity: true },
      { id: 'SIN', codes: ['SIN'], isCity: false },
    ],
  },
];

const MAX_EXTRA_STOPS = 4; // up to 6 total stops (5 flight legs)

function toLocationSelection(
  stop: ExampleStop,
  airports: Record<string, AirportMeta>
): LocationSelection | null {
  const valid = stop.codes.filter((c) => airports[c]);
  if (valid.length === 0) return null;
  return {
    id: stop.id,
    label: stop.isCity
      ? `${stop.id.replace('city:', '')} — All Airports`
      : `${airports[valid[0]].city} (${valid[0]})`,
    sublabel: stop.isCity ? valid.join(', ') : airports[valid[0]].country,
    codes: valid,
    isCity: stop.isCity,
  };
}

export function DirectRouteView({
  origin,
  destination,
  onChangeOrigin,
  onChangeDestination,
  graph,
  airports,
  routeCounts,
  distanceUnit,
}: DirectRouteViewProps) {
  const [extraStops, setExtraStops] = useState<(LocationSelection | null)[]>([]);
  const [airlineFilter, setAirlineFilter] = useState<string[]>([]);
  const [includeTwoStop, setIncludeTwoStop] = useState(false);
  const [showLounges, setShowLounges] = useState(false);
  const [showAllLayovers, setShowAllLayovers] = useState(true);
  const [showHackerFares, setShowHackerFares] = useState(true);
  const [selectedItinId, setSelectedItinId] = useState<string | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const stopRowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dragStartYRef = useRef(0);

  const isMultiLegMode = extraStops.length > 0;
  const allStopsRaw = useMemo(
    () => [origin, destination, ...extraStops],
    [origin, destination, extraStops]
  );
  const allStopsFilled = useMemo(
    () => allStopsRaw.every((s): s is LocationSelection => s !== null),
    [allStopsRaw]
  );

  // Single-leg itineraries (when extraStops is empty)
  const itineraries = useMemo(() => {
    if (isMultiLegMode || !origin || !destination) return [];
    return findRoutesBetween(graph, origin.codes, destination.codes, {
      airlineFilter: airlineFilter.length > 0 ? airlineFilter : undefined,
      includeTwoStop,
      maxLayoversPerAirline: 5,
    });
  }, [graph, isMultiLegMode, origin, destination, airlineFilter, includeTwoStop]);

  const nonstops = useMemo(() => itineraries.filter((i) => i.stops === 0), [itineraries]);
  const oneStops = useMemo(() => itineraries.filter((i) => i.stops === 1), [itineraries]);
  const twoStops = useMemo(() => itineraries.filter((i) => i.stops === 2), [itineraries]);

  // Multi-leg plans (when extraStops has >= 1 stop and all stops are chosen)
  const multiLegResult = useMemo(() => {
    if (!isMultiLegMode || !allStopsFilled) {
      return {
        singleAirlinePlans: [] as MultiLegPlan[],
        hackerFarePlans: [] as MultiLegPlan[],
        segmentOptions: [] as ComputedItinerary[][],
        missingLegIndices: [] as number[],
      };
    }
    return findMultiLegPlans(graph, allStopsRaw as LocationSelection[], {
      airlineFilter: airlineFilter.length > 0 ? airlineFilter : undefined,
      includeTwoStop,
      maxHackerPlans: 16,
    });
  }, [graph, isMultiLegMode, allStopsFilled, allStopsRaw, airlineFilter, includeTwoStop]);

  const allPlans = useMemo(
    () => [...multiLegResult.singleAirlinePlans, ...multiLegResult.hackerFarePlans],
    [multiLegResult]
  );

  const highlightedPlan = useMemo(
    () => allPlans.find((p) => p.id === selectedPlanId) ?? allPlans[0] ?? null,
    [allPlans, selectedPlanId]
  );

  // Unique airlines represented for quick filter pills
  const activeAirlines = useMemo(() => {
    if (!allStopsFilled) return [];
    if (isMultiLegMode) {
      const res = findMultiLegPlans(graph, allStopsRaw as LocationSelection[], {
        includeTwoStop: false,
        maxHackerPlans: 20,
      });
      const set = new Set<string>();
      for (const list of res.segmentOptions) {
        for (const it of list) set.add(it.airline);
      }
      return Array.from(set);
    }
    if (!origin || !destination) return [];
    const all = findRoutesBetween(graph, origin.codes, destination.codes, {
      includeTwoStop: false,
      maxLayoversPerAirline: 2,
    });
    return Array.from(new Set(all.map((i) => i.airline)));
  }, [graph, allStopsFilled, isMultiLegMode, allStopsRaw, origin, destination]);

  const highlightedItin = useMemo(
    () => itineraries.find((i) => i.id === selectedItinId) ?? itineraries[0] ?? null,
    [itineraries, selectedItinId]
  );

  // Build synthetic DestinationSummary for single-leg map preview
  const mapOrigins = useMemo(
    () =>
      highlightedItin && airports[highlightedItin.origin]
        ? [airports[highlightedItin.origin]]
        : (origin?.codes ?? []).map((c) => airports[c]).filter(Boolean),
    [highlightedItin, origin, airports]
  );

  const mapDestinations = useMemo(() => {
    if (isMultiLegMode || !highlightedItin || !airports[highlightedItin.destination]) return [];
    return [
      {
        code: highlightedItin.destination,
        airport: airports[highlightedItin.destination],
        bestStops: highlightedItin.stops,
        bestEstTotalMinutes: highlightedItin.estTotalMinutes,
        bestEstFlightMinutes: highlightedItin.estFlightMinutes,
        bestDistanceKm: highlightedItin.totalDistanceKm,
        airlines: [highlightedItin.airline],
        nonstopAirlines: highlightedItin.stops === 0 ? [highlightedItin.airline] : [],
        layoverAirlines: highlightedItin.stops > 0 ? [highlightedItin.airline] : [],
        itineraries: [highlightedItin],
        bestItinerary: highlightedItin,
      },
    ];
  }, [isMultiLegMode, highlightedItin, airports]);

  const setStopsSequence = (next: (LocationSelection | null)[]) => {
    onChangeOrigin(next[0] ?? null);
    onChangeDestination(next[1] ?? null);
    setExtraStops(next.slice(2));
    setSelectedItinId(null);
    setSelectedPlanId(null);
  };

  const handleSwap = () => {
    if (isMultiLegMode) {
      setStopsSequence([...allStopsRaw].reverse());
      return;
    }
    const prevO = origin;
    onChangeOrigin(destination);
    onChangeDestination(prevO);
    setSelectedItinId(null);
  };

  const handleAddStop = () => {
    if (extraStops.length >= MAX_EXTRA_STOPS) return;
    setExtraStops((prev) => [...prev, null]);
    setSelectedItinId(null);
    setSelectedPlanId(null);
  };

  const handleUpdateStopAt = (idx: number, loc: LocationSelection | null) => {
    if (loc === null && isMultiLegMode) {
      handleRemoveStopAt(idx);
      return;
    }
    const next = [...allStopsRaw];
    next[idx] = loc;
    setStopsSequence(next);
  };

  const handleRemoveStopAt = (idx: number) => {
    if (!isMultiLegMode) {
      if (idx === 0) onChangeOrigin(null);
      else onChangeDestination(null);
      setSelectedItinId(null);
      setSelectedPlanId(null);
      return;
    }
    const next = allStopsRaw.filter((_, i) => i !== idx);
    setStopsSequence(next);
  };

  const handleDropStop = (sourceIdx: number, targetIdx: number) => {
    if (sourceIdx === targetIdx) return;
    const next = [...allStopsRaw];
    const [moved] = next.splice(sourceIdx, 1);
    next.splice(targetIdx, 0, moved);
    setStopsSequence(next);
  };

  // Universal pointer-based drag-and-drop (works on mouse, trackpad, touch, and webviews)
  useEffect(() => {
    if (dragIndex === null) return;

    const findTargetIndex = (clientY: number): number => {
      let bestIdx = dragIndex;
      let bestDist = Infinity;
      for (let i = 0; i < allStopsRaw.length; i++) {
        const el = stopRowRefs.current[i];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const midY = rect.top + rect.height / 2;
        const dist = Math.abs(clientY - midY);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }
      return bestIdx;
    };

    const onPointerMove = (e: PointerEvent) => {
      setDragOffsetY(e.clientY - dragStartYRef.current);
      const targetIdx = findTargetIndex(e.clientY);
      setDragOverIndex(targetIdx);
    };

    const onPointerUp = (e: PointerEvent) => {
      const targetIdx = findTargetIndex(e.clientY);
      handleDropStop(dragIndex, targetIdx);
      setDragIndex(null);
      setDragOverIndex(null);
      setDragOffsetY(0);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragIndex, allStopsRaw]);

  const applyExample = (ex: (typeof EXAMPLE_TRIPS)[number]) => {
    const built = ex.stops
      .map((s) => toLocationSelection(s, airports))
      .filter((x): x is LocationSelection => Boolean(x));
    if (built.length < 2) return;
    onChangeOrigin(built[0]);
    onChangeDestination(built[1]);
    setExtraStops(built.slice(2));
    setAirlineFilter([]);
    setSelectedItinId(null);
    setSelectedPlanId(null);
  };

  const renderSubtleLoungeBadge = (code: string) => {
    if (!showLounges) return null;
    const lounges = getLoungesAtAirport(code);
    if (lounges.length === 0) return null;
    const types = getLoungeTypesAtAirport(code);
    const title = `${code}: ${lounges.length} U.S. Amex GLC lounge${lounges.length > 1 ? 's' : ''} (${types.map((t) => LOUNGE_TYPE_INFO[t].shortName).join(', ')})`;
    return (
      <span
        title={title}
        className="inline-flex items-center gap-0.5 rounded bg-[#F0F7FF] px-1 py-0.5 font-mono text-[9px] font-semibold text-[#0058A8] border border-[#BFDBFE]/70"
      >
        <Armchair className="h-2.5 w-2.5" />
        {lounges.length}
      </span>
    );
  };

  const renderItineraryCard = (it: ComputedItinerary) => {
    const isSelected = highlightedItin?.id === it.id;
    const isNonstop = it.stops === 0;
    return (
      <div
        key={it.id}
        onClick={() => setSelectedItinId(it.id)}
        className={`rounded-2xl border bg-white p-4 transition-all cursor-pointer ${
          isSelected
            ? 'border-[#006FCF] shadow-md ring-2 ring-[#006FCF]/12'
            : 'border-[#DCE1E7] hover:border-[#9AA5B1] hover:shadow-sm'
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-bold text-white shadow-sm"
              style={{ backgroundColor: it.partner.color }}
            >
              {it.airline}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-semibold text-[#141C24]">{it.partner.airline}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    isNonstop
                      ? 'bg-[#0A7B5C]/12 text-[#0A7B5C]'
                      : it.stops === 1
                        ? 'bg-[#D97706]/12 text-[#B45309]'
                        : 'bg-[#64748B]/12 text-[#475569]'
                  }`}
                >
                  {isNonstop ? 'Nonstop' : it.stops === 1 ? '1 stop (same airline)' : '2 stops (same airline)'}
                </span>
                <span className="rounded-md bg-[#F0F2F5] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0058A8]">
                  MR {it.partner.ratioLabel}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#52606D]">
                <span>{it.partner.program}</span>
                <span className="text-[#CBD5E1]">·</span>
                <span>{it.partner.alliance}</span>
                <span className="text-[#CBD5E1]">·</span>
                <span>Transfer: {it.partner.transferTime}</span>
              </div>
            </div>
          </div>

          <a
            href={it.bookingUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#006FCF] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0058A8]"
          >
            Book on {it.partner.airline}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        {/* Route timeline bar */}
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-[#F6F5F1] px-3 py-2.5 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-sm font-bold text-[#141C24]">{it.origin}</span>
            <span className="hidden text-[#64748B] sm:inline">{airports[it.origin]?.city}</span>
            {renderSubtleLoungeBadge(it.origin)}
          </div>

          {it.via.map((hub) => (
            <div key={hub} className="flex items-center gap-1.5">
              <ArrowRight className="h-3.5 w-3.5 text-[#94A3B8]" />
              <span className="rounded-md bg-[#D97706]/15 px-2 py-0.5 font-mono text-xs font-bold text-[#92400E]">
                {hub}
              </span>
              <span className="hidden text-[11px] text-[#92400E] md:inline">
                {airports[hub]?.city}
              </span>
              {renderSubtleLoungeBadge(hub)}
            </div>
          ))}

          <ArrowRight className="h-3.5 w-3.5 text-[#94A3B8]" />
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-sm font-bold text-[#141C24]">{it.destination}</span>
            <span className="hidden text-[#64748B] sm:inline">{airports[it.destination]?.city}</span>
            {renderSubtleLoungeBadge(it.destination)}
          </div>

          <div className="ml-auto flex items-center gap-2.5 font-mono text-xs text-[#334155] tabular-nums">
            <span className="inline-flex items-center gap-1 font-semibold">
              <Clock className="h-3.5 w-3.5 text-[#64748B]" />~{formatDuration(it.estTotalMinutes)}
            </span>
            <span className="text-[#CBD5E1]">|</span>
            <span className="text-[#64748B]">{formatDistance(it.totalDistanceKm, distanceUnit)}</span>
          </div>
        </div>

        {/* Footer metadata */}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#64748B]">
          {it.minFreqPerWeek && (
            <span className="tabular-nums">
              {isNonstop
                ? `${it.minFreqPerWeek} flights/week`
                : `Lowest leg freq: ${it.minFreqPerWeek}/week`}
            </span>
          )}
          {!isNonstop && (
            <span>
              Est. flying {formatDuration(it.estFlightMinutes)} + {it.stops * 95}m layover
            </span>
          )}
          {it.seasonNote && (
            <span className="inline-flex items-center gap-1 text-[#B45309]">
              <Calendar className="h-3 w-3" />
              {it.seasonNote}
            </span>
          )}
          {it.partner.exciseFee && (
            <span className="inline-flex items-center gap-1 text-[#9A3412]">
              <AlertCircle className="h-3 w-3" />
              US excise fee ($0.0006/pt, max $99)
            </span>
          )}
          <a
            href={it.whatFliesWhereUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="ml-auto text-[#006FCF] hover:underline"
          >
            View schedules on WhatFliesWhere ↗
          </a>
        </div>
      </div>
    );
  };

  const renderMultiLegPlanCard = (plan: MultiLegPlan) => {
    const isSelected = highlightedPlan?.id === plan.id;
    const isSingle = plan.isSingleAirline;
    return (
      <div
        key={plan.id}
        onClick={() => setSelectedPlanId(plan.id)}
        className={`rounded-2xl border bg-white p-4 transition-all cursor-pointer ${
          isSelected
            ? isSingle
              ? 'border-[#0A7B5C] shadow-md ring-2 ring-[#0A7B5C]/15'
              : 'border-[#D97706] shadow-md ring-2 ring-[#D97706]/15'
            : 'border-[#DCE1E7] hover:border-[#9AA5B1] hover:shadow-sm'
        }`}
      >
        {/* Plan summary header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF0F3] pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                isSingle
                  ? 'bg-[#0A7B5C]/12 text-[#0A7B5C]'
                  : 'bg-[#D97706]/12 text-[#B45309]'
              }`}
            >
              {isSingle ? (
                <>
                  <CheckCircle2 className="h-3 w-3" />
                  Single airline
                </>
              ) : (
                <>
                  <Shuffle className="h-3 w-3" />
                  Hacker fare · {plan.airlinesUsed.length} airlines
                </>
              )}
            </span>

            <span className="text-sm font-semibold text-[#141C24]">
              {isSingle
                ? `${plan.segments[0].itinerary.partner.airline} (${plan.segments[0].itinerary.partner.ratioLabel})`
                : plan.segments.map((s) => s.itinerary.partner.airline).join(' + ')}
            </span>

            {plan.totalStops === 0 ? (
              <span className="rounded bg-[#F0F2F5] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0A7B5C]">
                All nonstop legs
              </span>
            ) : (
              <span className="rounded bg-[#FFFBEB] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#92400E]">
                {plan.totalStops} layover{plan.totalStops > 1 ? 's' : ''} total
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 font-mono text-xs text-[#334155] tabular-nums">
            <span className="inline-flex items-center gap-1 font-semibold">
              <Clock className="h-3.5 w-3.5 text-[#64748B]" />~{formatDuration(plan.estTotalMinutes)}
            </span>
            <span className="text-[#CBD5E1]">|</span>
            <span className="text-[#64748B]">{formatDistance(plan.totalDistanceKm, distanceUnit)}</span>
          </div>
        </div>

        {/* Individual legs */}
        <div className="mt-3 space-y-2.5">
          {plan.segments.map((seg) => {
            const it = seg.itinerary;
            const legNonstop = it.stops === 0;
            return (
              <div
                key={`${plan.id}-seg-${seg.index}`}
                className="flex flex-col gap-2 rounded-xl bg-[#F6F5F1] px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                      Leg {seg.index + 1}
                    </span>
                    <span
                      className="inline-flex h-5 items-center rounded px-1.5 font-mono text-[10px] font-bold text-white"
                      style={{ backgroundColor: it.partner.color }}
                    >
                      {it.airline}
                    </span>
                    <span className="font-semibold text-[#141C24]">{it.partner.airline}</span>
                    <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0058A8]">
                      MR {it.partner.ratioLabel}
                    </span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                        legNonstop
                          ? 'bg-[#0A7B5C]/12 text-[#0A7B5C]'
                          : 'bg-[#D97706]/12 text-[#B45309]'
                      }`}
                    >
                      {legNonstop ? 'Nonstop' : `${it.stops}-stop`}
                    </span>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-mono font-bold text-[#141C24]">{it.origin}</span>
                    {renderSubtleLoungeBadge(it.origin)}
                    {it.via.map((hub) => (
                      <span key={hub} className="inline-flex items-center gap-1">
                        <ArrowRight className="h-3 w-3 text-[#94A3B8]" />
                        <span className="rounded bg-[#D97706]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#92400E]">
                          {hub}
                        </span>
                        {renderSubtleLoungeBadge(hub)}
                      </span>
                    ))}
                    <ArrowRight className="h-3 w-3 text-[#94A3B8]" />
                    <span className="font-mono font-bold text-[#141C24]">{it.destination}</span>
                    {renderSubtleLoungeBadge(it.destination)}
                    <span className="ml-1 font-mono text-[11px] text-[#64748B] tabular-nums">
                      · ~{formatDuration(it.estTotalMinutes)} ({formatDistance(it.totalDistanceKm, distanceUnit)})
                    </span>
                    {it.partner.transferTime !== 'Instant' && (
                      <span className="text-[10px] text-[#64748B]">· Transfer: {it.partner.transferTime}</span>
                    )}
                    {it.partner.exciseFee && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#9A3412]">
                        <AlertCircle className="h-3 w-3" />
                        US fee
                      </span>
                    )}
                  </div>
                </div>

                <a
                  href={it.bookingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex shrink-0 items-center justify-center gap-1 rounded-lg bg-[#006FCF] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#0058A8]"
                >
                  Book {it.airline}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            );
          })}
        </div>

        {/* Footer note */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
          <span>
            {isSingle
              ? `All ${plan.segments.length} legs can be booked using one transfer partner (${plan.segments[0].itinerary.partner.program}).`
              : `Requires separate Amex transfers & bookings across ${plan.airlinesUsed.length} partner programs.`}
          </span>
          <span className="text-[10px] text-[#94A3B8]">
            Flight time excludes stays between legs
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 animate-fade-in">
      {/* Route Builder Header Card */}
      <div className="rounded-2xl border border-[#DCE1E7] bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h1 className="font-serif text-3xl text-[#141C24]">Direct Route Builder</h1>
            <p className="text-xs text-[#52606D]">
              Enter a city or airport — or click <strong>+</strong> to chain multi-leg stops and see whether one airline covers the whole trip or if a multi-airline Hacker Fare is needed.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              Try:
            </span>
            {EXAMPLE_TRIPS.map((ex) => (
              <button
                key={ex.label}
                type="button"
                onClick={() => applyExample(ex)}
                className="rounded-lg bg-[#F6F5F1] px-2.5 py-1 text-xs font-medium text-[#334155] hover:bg-[#E8ECF1] cursor-pointer"
              >
                {ex.label}
              </button>
            ))}
          </div>
        </div>

        {isMultiLegMode ? (
          /* Pointer-event drag-and-drop sortable stop stack for multi-leg pathways */
          <div className="space-y-2">
            {allStopsRaw.map((stop, idx) => {
              const isFirst = idx === 0;
              const isLast = idx === allStopsRaw.length - 1;
              const isDragging = dragIndex === idx;
              const isDragOver = dragOverIndex === idx && dragIndex !== null && dragIndex !== idx;
              return (
                <div
                  key={`stop-row-${idx}-${stop?.id ?? 'empty'}`}
                  ref={(el) => {
                    stopRowRefs.current[idx] = el;
                  }}
                  style={
                    isDragging
                      ? { transform: `translateY(${dragOffsetY}px)`, position: 'relative', zIndex: 30 }
                      : undefined
                  }
                  className={`flex items-end gap-2 rounded-xl p-1.5 ${
                    isDragging
                      ? 'scale-[1.01] bg-white shadow-xl ring-2 ring-[#006FCF]/45'
                      : isDragOver
                        ? 'transition-all ring-2 ring-[#006FCF] bg-[#006FCF]/6'
                        : 'transition-colors'
                  }`}
                >
                  {/* Drag handle + numbered pin */}
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      if (e.button !== 0 && e.pointerType === 'mouse') return;
                      e.preventDefault();
                      dragStartYRef.current = e.clientY;
                      setDragOffsetY(0);
                      setDragIndex(idx);
                      setDragOverIndex(idx);
                    }}
                    className={`flex h-[46px] shrink-0 items-center gap-1.5 rounded-xl border px-2 touch-none select-none ${
                      isDragging
                        ? 'border-[#006FCF] bg-[#006FCF]/10 text-[#0058A8] cursor-grabbing'
                        : 'border-[#E2E5EA] bg-[#FAF9F6] text-[#64748B] cursor-grab hover:border-[#9AA5B1] hover:text-[#141C24]'
                    }`}
                    title="Drag to reorder stop"
                    aria-label={`Drag to reorder stop ${idx + 1}`}
                  >
                    <GripVertical className="h-4 w-4" />
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-bold text-white ${
                        isFirst ? 'bg-[#006FCF]' : 'bg-[#334155]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  </button>

                  <div className="min-w-0 flex-1">
                    <AirportPicker
                      label={isFirst ? 'Stop 1 · Origin' : `Stop ${idx + 1} · Leg ${idx} destination`}
                      value={stop}
                      onChange={(loc) => handleUpdateStopAt(idx, loc)}
                      airports={airports}
                      routeCounts={routeCounts}
                      allowClear
                      placeholder={isFirst ? 'Choose starting city or airport…' : 'Add next city or airport…'}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveStopAt(idx)}
                    className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl border border-[#D7DCE2] bg-[#FAF9F6] text-[#64748B] transition-colors hover:border-[#DC2626]/40 hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
                    title={isLast ? 'Remove this stop' : `Remove stop ${idx + 1} (next stop moves up)`}
                    aria-label={`Remove stop ${idx + 1}`}
                  >
                    <X className="h-4 w-4" />
                  </button>

                  {isLast && (
                    <button
                      type="button"
                      onClick={handleAddStop}
                      disabled={extraStops.length >= MAX_EXTRA_STOPS}
                      className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl border border-[#006FCF]/35 bg-[#006FCF]/8 text-[#0058A8] transition-colors hover:bg-[#006FCF] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                      title={
                        extraStops.length >= MAX_EXTRA_STOPS
                          ? `Maximum of ${MAX_EXTRA_STOPS + 2} stops reached`
                          : 'Add another leg / destination'
                      }
                      aria-label="Add another destination leg"
                    >
                      <Plus className="h-5 w-5" />
                    </button>
                  )}
                </div>
              );
            })}

            <div className="flex flex-wrap items-center gap-3 px-1.5 pt-1 text-[11px] text-[#52606D]">
              <span className="font-medium">
                {allStopsRaw.length} stops · {allStopsRaw.length - 1} flight legs
              </span>
              <span className="text-[#94A3B8]">Drag handles to reorder stops</span>
              <span className="inline-flex items-center gap-1 text-[#0A7B5C]">
                <span className="h-2 w-2 rounded-full bg-[#0A7B5C]" />
                Green = Single airline
              </span>
              <span className="inline-flex items-center gap-1 text-[#B45309]">
                <span className="h-2 w-2 rounded-full bg-[#D97706]" />
                Orange = Hacker fare (multiple airlines)
              </span>
            </div>
          </div>
        ) : (
          /* Clean 2-point single-leg picker */
          <div className="flex flex-col gap-3 md:flex-row md:items-end">
            <div className="flex-1">
              <AirportPicker
                label="From (Origin city or airport)"
                value={origin}
                onChange={(loc) => {
                  onChangeOrigin(loc);
                  setSelectedItinId(null);
                  setSelectedPlanId(null);
                }}
                airports={airports}
                routeCounts={routeCounts}
              />
            </div>

            <button
              type="button"
              onClick={handleSwap}
              className="flex h-[46px] w-[46px] shrink-0 items-center justify-center self-center rounded-xl border border-[#D7DCE2] bg-[#FAF9F6] text-[#334155] transition-colors hover:border-[#006FCF] hover:text-[#006FCF] md:self-end cursor-pointer"
              title="Swap origin and destination"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>

            <div className="flex flex-1 items-end gap-2">
              <div className="min-w-0 flex-1">
                <AirportPicker
                  label="To (Destination city or airport)"
                  value={destination}
                  onChange={(loc) => {
                    onChangeDestination(loc);
                    setSelectedItinId(null);
                    setSelectedPlanId(null);
                  }}
                  airports={airports}
                  routeCounts={routeCounts}
                  allowClear
                />
              </div>

              <button
                type="button"
                onClick={handleAddStop}
                className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl border border-[#006FCF]/35 bg-[#006FCF]/8 text-[#0058A8] transition-colors hover:bg-[#006FCF] hover:text-white cursor-pointer"
                title="Add another leg / destination"
                aria-label="Add another destination leg"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}

        {/* Partner filter pills & 2-stop toggle */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EDF0F3] pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {activeAirlines.length > 0 && (
              <>
                <span className="mr-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Airline:
                </span>
                {TRANSFER_PARTNERS.filter((p) => activeAirlines.includes(p.code)).map((p) => {
                  const active = airlineFilter.includes(p.code);
                  return (
                    <button
                      key={p.code}
                      type="button"
                      onClick={() =>
                        setAirlineFilter((prev) =>
                          prev.includes(p.code) ? prev.filter((c) => c !== p.code) : [...prev, p.code]
                        )
                      }
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                        active
                          ? 'border-transparent text-white'
                          : 'border-[#E2E5EA] bg-white text-[#334155] hover:border-[#9AA5B1]'
                      }`}
                      style={active ? { backgroundColor: p.color } : undefined}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: active ? '#FFF' : p.color }}
                      />
                      {p.airline}
                    </button>
                  );
                })}
                {airlineFilter.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAirlineFilter([])}
                    className="ml-1 text-xs text-[#006FCF] hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#52606D]">
              <input
                type="checkbox"
                checked={includeTwoStop}
                onChange={(e) => setIncludeTwoStop(e.target.checked)}
                className="accent-[#64748B]"
              />
              Always include 2-stop routes
            </label>
            <label
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#52606D]"
              title="Show subtle U.S. Amex Global Lounge Collection counts next to origin, layover, and destination airports"
            >
              <input
                type="checkbox"
                checked={showLounges}
                onChange={(e) => setShowLounges(e.target.checked)}
                className="accent-[#006FCF]"
              />
              <Armchair className="h-3.5 w-3.5 text-[#006FCF]" />
              Show lounges
            </label>
          </div>
        </div>
      </div>

      {/* Results Area */}
      {!allStopsFilled ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[#CBD5E1] bg-white/60 px-6 py-16 text-center">
          <Plane className="mx-auto h-10 w-10 text-[#94A3B8]" />
          <h2 className="mt-3 font-serif text-2xl text-[#141C24]">
            {isMultiLegMode ? 'Finish selecting all trip stops' : 'Pick your origin and destination'}
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            {isMultiLegMode
              ? 'Fill in each stop (or remove empty ones) to compare single-airline vs. multi-airline Hacker Fare pathways.'
              : 'We’ll find every Amex transfer partner route between them — nonstops first, then single-airline layovers.'}
          </p>
        </div>
      ) : isMultiLegMode ? (
        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          {/* Left: Multi-Leg Pathways */}
          <div className="space-y-5 lg:col-span-7">
            {/* Summary chips */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0A7B5C]/10 px-3 py-1.5 font-semibold text-[#0A7B5C] tabular-nums">
                <span className="h-2 w-2 rounded-full bg-[#0A7B5C]" />
                {multiLegResult.singleAirlinePlans.length} single-airline
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D97706]/10 px-3 py-1.5 font-semibold text-[#B45309] tabular-nums">
                <span className="h-2 w-2 rounded-full bg-[#D97706]" />
                {multiLegResult.hackerFarePlans.length} hacker fare (multi-airline)
              </span>
            </div>

            {multiLegResult.missingLegIndices.length > 0 ? (
              <div className="rounded-2xl border border-[#DCE1E7] bg-white p-8 text-center">
                <p className="text-base font-semibold text-[#141C24]">
                  No complete pathway found for this multi-leg chain
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  No Amex partner route found for:{' '}
                  <strong>
                    {multiLegResult.missingLegIndices
                      .map((idx) => `Leg ${idx + 1} (${allStopsRaw[idx]?.label} → ${allStopsRaw[idx + 1]?.label})`)
                      .join(', ')}
                  </strong>
                  . Try clearing airline filters, toggling “Always include 2-stop routes”, or choosing a metro city code.
                </p>
              </div>
            ) : (
              <>
                {/* Single-Airline Section (GREEN) */}
                <section>
                  <h2 className="mb-2.5 flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#0A7B5C]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#0A7B5C]" />
                    Single-Airline MR Pathways ({multiLegResult.singleAirlinePlans.length})
                  </h2>
                  {multiLegResult.singleAirlinePlans.length === 0 ? (
                    <div className="rounded-xl border border-[#F2DEC2] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
                      No single Amex transfer partner covers every leg of this trip. You’ll need to <strong>Hacker Fare</strong> it across multiple airlines below.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {multiLegResult.singleAirlinePlans.map(renderMultiLegPlanCard)}
                    </div>
                  )}
                </section>

                {/* Hacker Fare / Multi-Airline Section (ORANGE) */}
                {multiLegResult.hackerFarePlans.length > 0 && (
                  <section>
                    <button
                      type="button"
                      onClick={() => setShowHackerFares((s) => !s)}
                      className="mb-2.5 flex w-full items-center justify-between text-left cursor-pointer"
                    >
                      <h2 className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#B45309]">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
                        Hacker Fare · Multi-Airline Options ({multiLegResult.hackerFarePlans.length})
                      </h2>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#52606D]">
                        {showHackerFares ? 'Collapse' : 'Expand'}
                        {showHackerFares ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </span>
                    </button>
                    {showHackerFares && (
                      <div className="space-y-3">
                        {multiLegResult.hackerFarePlans.map(renderMultiLegPlanCard)}
                      </div>
                    )}
                  </section>
                )}
              </>
            )}
          </div>

          {/* Right: Sticky Multi-Leg Route Map Preview */}
          <div className="lg:col-span-5">
            <div className="sticky top-[84px] space-y-3">
              <div className="h-[340px] lg:h-[400px]">
                <DiscoverMap
                  origins={[]}
                  destinations={[]}
                  selectedCode={null}
                  hoveredCode={null}
                  onSelect={() => {}}
                  onHover={() => {}}
                  airports={airports}
                  distanceUnit={distanceUnit}
                  showAllArcs={false}
                  autoFitRoute
                  multiLegPreview={highlightedPlan}
                />
              </div>

              {highlightedPlan && (
                <div
                  className={`rounded-2xl border bg-white p-4 text-xs ${
                    highlightedPlan.isSingleAirline
                      ? 'border-[#0A7B5C]/30'
                      : 'border-[#D97706]/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#52606D]">
                      {highlightedPlan.isSingleAirline
                        ? 'Single-Airline Pathway'
                        : 'Hacker Fare Pathway'}
                    </span>
                    <span
                      className={`font-mono font-bold ${
                        highlightedPlan.isSingleAirline ? 'text-[#0A7B5C]' : 'text-[#B45309]'
                      }`}
                    >
                      {highlightedPlan.airlinesUsed.join(' + ')}
                    </span>
                  </div>
                  <p className="mt-2 leading-relaxed text-[#52606D]">
                    {highlightedPlan.isSingleAirline ? (
                      <>
                        Every leg is operated by{' '}
                        <strong>{highlightedPlan.segments[0].itinerary.partner.airline}</strong> — only one Amex MR transfer partner is needed (
                        {highlightedPlan.segments[0].itinerary.partner.ratioLabel}).
                      </>
                    ) : (
                      <>
                        This multi-leg trip combines{' '}
                        <strong>{highlightedPlan.airlinesUsed.length} different airlines</strong>. You’ll transfer Amex MR points separately to each partner and book each leg independently on its blank booking page.
                      </>
                    )}
                  </p>
                  <p className="mt-2 text-[11px] text-[#64748B]">
                    Dashed segments denote layovers within a single leg. Clicking <strong>Book</strong> opens that airline’s blank homepage so you can enter your exact dates, times, and class.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          {/* Left: Itinerary Stack */}
          <div className="space-y-5 lg:col-span-7">
            {itineraries.length === 0 ? (
              <div className="rounded-2xl border border-[#DCE1E7] bg-white p-8 text-center">
                <p className="text-base font-semibold text-[#141C24]">
                  No single-airline Amex partner routes found
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  Try toggling “Always include 2-stop routes”, clearing airline filters, or selecting an entire city instead of one airport.
                </p>
              </div>
            ) : (
              <>
                {/* Nonstops Section */}
                <section>
                  <div className="mb-2.5 flex items-center justify-between">
                    <h2 className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#0A7B5C]">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#0A7B5C]" />
                      Direct / Nonstop Routes ({nonstops.length})
                    </h2>
                  </div>
                  {nonstops.length === 0 ? (
                    <div className="rounded-xl border border-[#E2E5EA] bg-white/80 px-4 py-3 text-xs text-[#64748B]">
                      No nonstop flights operated by Amex transfer partner airlines between these points. Showing single-airline layover options below.
                    </div>
                  ) : (
                    <div className="space-y-3">{nonstops.map(renderItineraryCard)}</div>
                  )}
                </section>

                {/* 1-Stop Single-Airline Layovers Section */}
                {oneStops.length > 0 && (
                  <section>
                    <button
                      type="button"
                      onClick={() => setShowAllLayovers((s) => !s)}
                      className="mb-2.5 flex w-full items-center justify-between text-left cursor-pointer"
                    >
                      <h2 className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#B45309]">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
                        Single-Airline 1-Stop Layovers ({oneStops.length})
                      </h2>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#52606D]">
                        {showAllLayovers ? 'Collapse' : 'Expand'}
                        {showAllLayovers ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </span>
                    </button>
                    {showAllLayovers && (
                      <div className="space-y-3">{oneStops.map(renderItineraryCard)}</div>
                    )}
                  </section>
                )}

                {/* 2-Stop Single-Airline Layovers Section */}
                {twoStops.length > 0 && (
                  <section>
                    <h2 className="mb-2.5 flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#64748B]" />
                      Single-Airline 2-Stop Layovers ({twoStops.length})
                    </h2>
                    <div className="space-y-3">{twoStops.map(renderItineraryCard)}</div>
                  </section>
                )}
              </>
            )}
          </div>

          {/* Right: Sticky Route Map Preview */}
          <div className="lg:col-span-5">
            <div className="sticky top-[84px] space-y-3">
              <div className="h-[340px] lg:h-[400px]">
                <DiscoverMap
                  origins={mapOrigins}
                  destinations={mapDestinations}
                  selectedCode={highlightedItin?.destination ?? null}
                  hoveredCode={null}
                  onSelect={() => {}}
                  onHover={() => {}}
                  airports={airports}
                  distanceUnit={distanceUnit}
                  showAllArcs={false}
                  autoFitRoute
                />
              </div>

              {highlightedItin && (
                <div className="rounded-2xl border border-[#DCE1E7] bg-white p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#52606D]">
                      Selected Path Preview
                    </span>
                    <span className="font-mono font-bold text-[#0058A8]">
                      {highlightedItin.partner.airline} · {highlightedItin.partner.ratioLabel}
                    </span>
                  </div>
                  <p className="mt-2 leading-relaxed text-[#52606D]">
                    {highlightedItin.partner.awardNote}
                  </p>
                  <p className="mt-2 text-[11px] text-[#64748B]">
                    Click <strong>Book on {highlightedItin.partner.airline}</strong> to open their blank booking page, then enter your route, travel dates, cabin class, and miles toggle directly on the airline site. No fares or points prices are shown here.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
