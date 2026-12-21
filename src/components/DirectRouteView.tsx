import { useMemo, useState } from 'react';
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
} from 'lucide-react';
import type { AirportMeta, ComputedItinerary, LocationSelection } from '../types';
import { TRANSFER_PARTNERS } from '../data/partners';
import { formatDistance, formatDuration } from '../utils/geo';
import { AirportPicker } from './AirportPicker';
import { DiscoverMap } from './DiscoverMap';
import type { RouteGraph } from '../utils/router';
import { findRoutesBetween } from '../utils/router';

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

const EXAMPLE_PAIRS = [
  { label: 'NYC → London', orig: { id: 'city:NYC', codes: ['JFK', 'LGA', 'EWR'], isCity: true }, dest: { id: 'city:LON', codes: ['LHR', 'LGW', 'LCY', 'STN'], isCity: true } },
  { label: 'LAX → Tokyo', orig: { id: 'LAX', codes: ['LAX'], isCity: false }, dest: { id: 'city:TYO', codes: ['HND', 'NRT'], isCity: true } },
  { label: 'MIA → Madrid', orig: { id: 'MIA', codes: ['MIA'], isCity: false }, dest: { id: 'MAD', codes: ['MAD'], isCity: false } },
  { label: 'BOS → Paris', orig: { id: 'BOS', codes: ['BOS'], isCity: false }, dest: { id: 'city:PAR', codes: ['CDG', 'ORY'], isCity: true } },
  { label: 'ORD → Singapore', orig: { id: 'ORD', codes: ['ORD'], isCity: false }, dest: { id: 'SIN', codes: ['SIN'], isCity: false } },
];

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
  const [airlineFilter, setAirlineFilter] = useState<string[]>([]);
  const [includeTwoStop, setIncludeTwoStop] = useState(false);
  const [showAllLayovers, setShowAllLayovers] = useState(true);
  const [selectedItinId, setSelectedItinId] = useState<string | null>(null);

  const itineraries = useMemo(() => {
    if (!origin || !destination) return [];
    return findRoutesBetween(graph, origin.codes, destination.codes, {
      airlineFilter: airlineFilter.length > 0 ? airlineFilter : undefined,
      includeTwoStop,
      maxLayoversPerAirline: 5,
    });
  }, [graph, origin, destination, airlineFilter, includeTwoStop]);

  const nonstops = useMemo(() => itineraries.filter((i) => i.stops === 0), [itineraries]);
  const oneStops = useMemo(() => itineraries.filter((i) => i.stops === 1), [itineraries]);
  const twoStops = useMemo(() => itineraries.filter((i) => i.stops === 2), [itineraries]);

  // Unique airlines represented for quick filter pills
  const activeAirlines = useMemo(() => {
    if (!origin || !destination) return [];
    const all = findRoutesBetween(graph, origin.codes, destination.codes, {
      includeTwoStop: false,
      maxLayoversPerAirline: 2,
    });
    return Array.from(new Set(all.map((i) => i.airline)));
  }, [graph, origin, destination]);

  const highlightedItin = useMemo(
    () => itineraries.find((i) => i.id === selectedItinId) ?? itineraries[0] ?? null,
    [itineraries, selectedItinId]
  );

  // Build synthetic DestinationSummary for reusing DiscoverMap cleanly
  const mapOrigins = useMemo(
    () =>
      highlightedItin && airports[highlightedItin.origin]
        ? [airports[highlightedItin.origin]]
        : (origin?.codes ?? []).map((c) => airports[c]).filter(Boolean),
    [highlightedItin, origin, airports]
  );

  const mapDestinations = useMemo(() => {
    if (!highlightedItin || !airports[highlightedItin.destination]) return [];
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
  }, [highlightedItin, airports]);

  const handleSwap = () => {
    const prevO = origin;
    onChangeOrigin(destination);
    onChangeDestination(prevO);
    setSelectedItinId(null);
  };

  const applyExample = (ex: (typeof EXAMPLE_PAIRS)[number]) => {
    const oValid = ex.orig.codes.filter((c) => airports[c]);
    const dValid = ex.dest.codes.filter((c) => airports[c]);
    if (oValid.length === 0 || dValid.length === 0) return;
    onChangeOrigin({
      id: ex.orig.id,
      label: ex.orig.isCity ? `${ex.orig.id.replace('city:', '')} — All Airports` : `${airports[oValid[0]].city} (${oValid[0]})`,
      sublabel: ex.orig.isCity ? oValid.join(', ') : airports[oValid[0]].country,
      codes: oValid,
      isCity: ex.orig.isCity,
    });
    onChangeDestination({
      id: ex.dest.id,
      label: ex.dest.isCity ? `${ex.dest.id.replace('city:', '')} — All Airports` : `${airports[dValid[0]].city} (${dValid[0]})`,
      sublabel: ex.dest.isCity ? dValid.join(', ') : airports[dValid[0]].country,
      codes: dValid,
      isCity: ex.dest.isCity,
    });
    setAirlineFilter([]);
    setSelectedItinId(null);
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
            </div>
          ))}

          <ArrowRight className="h-3.5 w-3.5 text-[#94A3B8]" />
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-sm font-bold text-[#141C24]">{it.destination}</span>
            <span className="hidden text-[#64748B] sm:inline">{airports[it.destination]?.city}</span>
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

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 animate-fade-in">
      {/* Route Builder Header Card */}
      <div className="rounded-2xl border border-[#DCE1E7] bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h1 className="font-serif text-3xl text-[#141C24]">Direct Route Builder</h1>
            <p className="text-xs text-[#52606D]">
              Enter a city (all airports) or specific IATA airport code to compare Amex transfer partner options — nonstop first, then single-airline layovers.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              Try:
            </span>
            {EXAMPLE_PAIRS.map((ex) => (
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

        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <div className="flex-1">
            <AirportPicker
              label="From (Origin city or airport)"
              value={origin}
              onChange={(loc) => {
                onChangeOrigin(loc);
                setSelectedItinId(null);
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

          <div className="flex-1">
            <AirportPicker
              label="To (Destination city or airport)"
              value={destination}
              onChange={(loc) => {
                onChangeDestination(loc);
                setSelectedItinId(null);
              }}
              airports={airports}
              routeCounts={routeCounts}
              allowClear
            />
          </div>
        </div>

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

          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#52606D]">
            <input
              type="checkbox"
              checked={includeTwoStop}
              onChange={(e) => setIncludeTwoStop(e.target.checked)}
              className="accent-[#64748B]"
            />
            Always include 2-stop routes
          </label>
        </div>
      </div>

      {/* Results Area */}
      {!origin || !destination ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[#CBD5E1] bg-white/60 px-6 py-16 text-center">
          <Plane className="mx-auto h-10 w-10 text-[#94A3B8]" />
          <h2 className="mt-3 font-serif text-2xl text-[#141C24]">Pick your origin and destination</h2>
          <p className="mt-1 text-sm text-[#64748B]">
            We’ll find every Amex transfer partner route between them — nonstops first, then single-airline layovers.
          </p>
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
