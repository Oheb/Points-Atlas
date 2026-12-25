import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Filter,
  Globe2,
  List,
  Map as MapIcon,
  Search,
  SlidersHorizontal,
  X,
  ArrowRight,
  Plane,
  Armchair,
  CreditCard,
  Info,
} from 'lucide-react';
import type {
  AirportMeta,
  AmexCardId,
  DestinationSummary,
  LocationSelection,
  LoungeType,
  WorldRegion,
} from '../types';
import { PARTNER_BY_CODE, TRANSFER_PARTNERS } from '../data/partners';
import { AMEX_US_CARDS, LOUNGE_TYPE_INFO, LOUNGE_TYPE_ORDER } from '../data/loungeInfo';
import { filterLounges, getLoungesAtAirport, getLoungeTypesAtAirport } from '../utils/lounges';
import { formatDistance, formatDuration } from '../utils/geo';
import { AirportPicker } from './AirportPicker';
import { DiscoverMap } from './DiscoverMap';

interface DiscoverViewProps {
  origin: LocationSelection | null;
  onChangeOrigin: (loc: LocationSelection | null) => void;
  destinations: DestinationSummary[];
  airports: Record<string, AirportMeta>;
  routeCounts: Record<string, number>;
  selectedAirlineFilter: string[];
  onChangeAirlineFilter: (codes: string[]) => void;
  includeOneStop: boolean;
  onToggleOneStop: (val: boolean) => void;
  includeTwoStop: boolean;
  onToggleTwoStop: (val: boolean) => void;
  distanceUnit: 'mi' | 'km';
  onToggleDistanceUnit: () => void;
  onSelectDestination: (dest: DestinationSummary) => void;
  amexCardFilter: AmexCardId | 'all';
  onChangeAmexCardFilter: (card: AmexCardId | 'all') => void;
  loungeTypeFilter: LoungeType[];
  onChangeLoungeTypeFilter: (types: LoungeType[]) => void;
  onJumpToLoungeType?: (type: LoungeType) => void;
}

const REGIONS: WorldRegion[] = [
  'United States',
  'Canada',
  'Mexico and Central America',
  'Caribbean',
  'South America',
  'Europe',
  'Middle East',
  'Africa',
  'Asia',
  'Oceania',
];

type SortMode = 'stops_time' | 'time' | 'alpha' | 'airlines';

const QUICK_HOMES: { id: string; label: string; codes: string[]; isCity: boolean }[] = [
  { id: 'city:NYC', label: 'NYC', codes: ['JFK', 'LGA', 'EWR'], isCity: true },
  { id: 'LAX', label: 'LAX', codes: ['LAX'], isCity: false },
  { id: 'ORD', label: 'ORD', codes: ['ORD'], isCity: false },
  { id: 'SFO', label: 'SFO', codes: ['SFO'], isCity: false },
  { id: 'MIA', label: 'MIA', codes: ['MIA'], isCity: false },
  { id: 'ATL', label: 'ATL', codes: ['ATL'], isCity: false },
  { id: 'city:LON', label: 'LON', codes: ['LHR', 'LGW', 'LCY', 'STN'], isCity: true },
];

export function DiscoverView({
  origin,
  onChangeOrigin,
  destinations,
  airports,
  routeCounts,
  selectedAirlineFilter,
  onChangeAirlineFilter,
  includeOneStop,
  onToggleOneStop,
  includeTwoStop,
  onToggleTwoStop,
  distanceUnit,
  onToggleDistanceUnit,
  onSelectDestination,
  amexCardFilter,
  onChangeAmexCardFilter,
  loungeTypeFilter,
  onChangeLoungeTypeFilter,
  onJumpToLoungeType,
}: DiscoverViewProps) {
  const [regionFilter, setRegionFilter] = useState<string>('All');
  const [countryFilter, setCountryFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [stopsMode, setStopsMode] = useState<'all' | 'nonstop' | 'layover'>('all');
  const [sortMode, setSortMode] = useState<SortMode>('stops_time');
  const [mobilePane, setMobilePane] = useState<'both' | 'map' | 'list'>('both');
  const [showFilters, setShowFilters] = useState(false);
  const [onlyWithLounges, setOnlyWithLounges] = useState(false);
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [showAllArcs, setShowAllArcs] = useState(true);

  const originAirports = useMemo(
    () => (origin?.codes ?? []).map((c) => airports[c]).filter(Boolean),
    [origin, airports]
  );

  // Countries available based on current region filter
  const availableCountries = useMemo(() => {
    const set = new Set<string>();
    for (const d of destinations) {
      if (regionFilter !== 'All' && d.airport.region !== regionFilter) continue;
      set.add(d.airport.country);
    }
    return Array.from(set).sort();
  }, [destinations, regionFilter]);

  const filteredDestinations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const requireLoungeMatch =
      loungeTypeFilter.length > 0 || (onlyWithLounges && amexCardFilter !== 'gold');
    const list = destinations.filter((d) => {
      if (regionFilter !== 'All' && d.airport.region !== regionFilter) return false;
      if (countryFilter !== 'All' && d.airport.country !== countryFilter) return false;
      if (stopsMode === 'nonstop' && d.bestStops !== 0) return false;
      if (stopsMode === 'layover' && d.bestStops === 0) return false;
      if (requireLoungeMatch) {
        const matchedLounges = filterLounges(getLoungesAtAirport(d.code), amexCardFilter, loungeTypeFilter);
        if (matchedLounges.length === 0) return false;
      }
      if (q) {
        const hay = `${d.code} ${d.airport.city} ${d.airport.name} ${d.airport.country} ${d.airport.region} ${d.airlines.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortMode === 'stops_time') {
        return a.bestStops - b.bestStops || a.bestEstTotalMinutes - b.bestEstTotalMinutes;
      }
      if (sortMode === 'time') {
        return a.bestEstTotalMinutes - b.bestEstTotalMinutes;
      }
      if (sortMode === 'airlines') {
        return b.airlines.length - a.airlines.length || a.bestStops - b.bestStops;
      }
      return a.airport.city.localeCompare(b.airport.city);
    });
    return list;
  }, [destinations, regionFilter, countryFilter, stopsMode, searchQuery, sortMode, amexCardFilter, loungeTypeFilter, onlyWithLounges]);

  const nonstopDests = useMemo(
    () => filteredDestinations.filter((d) => d.bestStops === 0),
    [filteredDestinations]
  );
  const layoverDests = useMemo(
    () => filteredDestinations.filter((d) => d.bestStops > 0),
    [filteredDestinations]
  );

  const uniqueCountriesCount = useMemo(
    () => new Set(filteredDestinations.map((d) => d.airport.country)).size,
    [filteredDestinations]
  );

  const toggleAirline = (code: string) => {
    if (selectedAirlineFilter.includes(code)) {
      onChangeAirlineFilter(selectedAirlineFilter.filter((c) => c !== code));
    } else {
      onChangeAirlineFilter([...selectedAirlineFilter, code]);
    }
  };

  const toggleLoungeType = (t: LoungeType) => {
    if (loungeTypeFilter.includes(t)) {
      onChangeLoungeTypeFilter(loungeTypeFilter.filter((x) => x !== t));
    } else {
      onChangeLoungeTypeFilter([...loungeTypeFilter, t]);
    }
  };

  const activeFilterCount =
    (regionFilter !== 'All' ? 1 : 0) +
    (countryFilter !== 'All' ? 1 : 0) +
    (stopsMode !== 'all' ? 1 : 0) +
    (amexCardFilter !== 'all' ? 1 : 0) +
    (onlyWithLounges ? 1 : 0) +
    loungeTypeFilter.length +
    selectedAirlineFilter.length;

  const clearAllFilters = () => {
    setRegionFilter('All');
    setCountryFilter('All');
    setStopsMode('all');
    setSearchQuery('');
    setOnlyWithLounges(false);
    onChangeAmexCardFilter('all');
    onChangeLoungeTypeFilter([]);
    onChangeAirlineFilter([]);
  };

  const handleQuickHome = (q: (typeof QUICK_HOMES)[number]) => {
    const valid = q.codes.filter((c) => airports[c]);
    if (valid.length === 0) return;
    onChangeOrigin({
      id: q.id,
      label: q.isCity ? `${q.label} — All Airports` : `${airports[valid[0]].city} (${valid[0]})`,
      sublabel: q.isCity ? valid.join(', ') : airports[valid[0]].country,
      codes: valid,
      isCity: q.isCity,
    });
  };

  const handleOpenDest = (d: DestinationSummary) => {
    setSelectedCode(d.code);
    onSelectDestination(d);
  };

  // Clear stale selection if origin changes or selected destination is filtered out
  useEffect(() => {
    setSelectedCode(null);
  }, [origin?.id]);

  useEffect(() => {
    if (selectedCode && !filteredDestinations.some((d) => d.code === selectedCode)) {
      setSelectedCode(null);
    }
  }, [filteredDestinations, selectedCode]);

  // Allow pressing Escape to clear selected route on Discover
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedCode) {
        setSelectedCode(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedCode]);

  const selectedDest = useMemo(
    () => (selectedCode ? filteredDestinations.find((d) => d.code === selectedCode) ?? null : null),
    [filteredDestinations, selectedCode]
  );

  const renderDestRow = (d: DestinationSummary) => {
    const isActive = hoveredCode === d.code || selectedCode === d.code;
    const isNonstop = d.bestStops === 0;
    const matchingLounges =
      amexCardFilter === 'gold'
        ? []
        : filterLounges(getLoungesAtAirport(d.code), amexCardFilter, loungeTypeFilter);
    const loungeTypes =
      amexCardFilter === 'gold'
        ? []
        : getLoungeTypesAtAirport(d.code, amexCardFilter, loungeTypeFilter);
    return (
      <button
        key={d.code}
        type="button"
        onMouseEnter={() => setHoveredCode(d.code)}
        onMouseLeave={() => setHoveredCode(null)}
        onClick={() => handleOpenDest(d)}
        className={`group flex w-full items-center justify-between gap-3 border-b border-[#EDF0F3] px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
          isActive ? 'bg-[#006FCF]/6' : 'hover:bg-[#FAF9F6]'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-[#141C24]">{d.code}</span>
            <span className="truncate text-sm font-semibold text-[#141C24] group-hover:text-[#0058A8]">
              {d.airport.city}
            </span>
            <span
              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                isNonstop
                  ? 'bg-[#0A7B5C]/12 text-[#0A7B5C]'
                  : d.bestStops === 1
                    ? 'bg-[#D97706]/12 text-[#B45309]'
                    : 'bg-[#64748B]/12 text-[#475569]'
              }`}
            >
              {isNonstop ? 'Nonstop' : `${d.bestStops}-stop`}
            </span>
          </div>

          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#64748B]">
            <span className="truncate">{d.airport.country}</span>
            {!isNonstop && d.bestItinerary.via.length > 0 && (
              <>
                <span className="text-[#CBD5E1]">·</span>
                <span className="font-mono text-[#92400E]">via {d.bestItinerary.via.join(', ')}</span>
              </>
            )}
            <span className="text-[#CBD5E1]">·</span>
            <span className="flex items-center gap-1">
              {d.airlines.slice(0, 4).map((code) => {
                const p = PARTNER_BY_CODE[code];
                if (!p) return null;
                return (
                  <span
                    key={code}
                    className="inline-flex h-4 items-center rounded px-1 font-mono text-[9px] font-bold text-white"
                    style={{ backgroundColor: p.color }}
                    title={`${p.airline} (${p.ratioLabel})`}
                  >
                    {code}
                  </span>
                );
              })}
              {d.airlines.length > 4 && (
                <span className="font-mono text-[10px] text-[#64748B]">+{d.airlines.length - 4}</span>
              )}
            </span>
          </div>

          {matchingLounges.length > 0 && (
            <div className="mt-1 flex flex-wrap items-center gap-1">
              <Armchair className="h-3 w-3 text-[#006FCF]" />
              <span className="font-mono text-[10px] font-semibold text-[#334155]">
                {matchingLounges.length} lounge{matchingLounges.length > 1 ? 's' : ''}
              </span>
              {loungeTypes.slice(0, 3).map((t) => {
                const meta = LOUNGE_TYPE_INFO[t];
                return (
                  <span
                    key={t}
                    className="rounded px-1 py-0 text-[9px] font-semibold text-white"
                    style={{ backgroundColor: meta.color }}
                  >
                    {meta.shortName}
                  </span>
                );
              })}
              {loungeTypes.length > 3 && (
                <span className="text-[9px] text-[#64748B]">+{loungeTypes.length - 3}</span>
              )}
            </div>
          )}
        </div>

        <div className="shrink-0 text-right">
          <div className="flex items-center justify-end gap-1 font-mono text-xs font-semibold text-[#141C24] tabular-nums">
            <Clock className="h-3 w-3 text-[#94A3B8]" />~{formatDuration(d.bestEstTotalMinutes)}
          </div>
          <div className="font-mono text-[10px] text-[#64748B] tabular-nums">
            {formatDistance(d.bestDistanceKm, distanceUnit)}
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 animate-fade-in">
      {/* Control Bar */}
      <div className="rounded-2xl border border-[#DCE1E7] bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="flex-1 lg:max-w-md">
            <AirportPicker
              label="Home airport or city"
              value={origin}
              onChange={onChangeOrigin}
              airports={airports}
              routeCounts={routeCounts}
              placeholder="Choose home city or airport (e.g. NYC, LAX, London)…"
            />
          </div>

          {/* Quick city chips */}
          <div className="flex flex-wrap items-center gap-1.5 lg:pb-1">
            <span className="mr-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              Quick:
            </span>
            {QUICK_HOMES.map((q) => {
              const active = origin?.id === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => handleQuickHome(q)}
                  className={`rounded-lg px-2.5 py-1.5 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#006FCF] text-white'
                      : 'bg-[#F6F5F1] text-[#334155] hover:bg-[#E8ECF1]'
                  }`}
                >
                  {q.label}
                </button>
              );
            })}
          </div>

          {/* Layover toggles & filters button */}
          <div className="flex flex-wrap items-center gap-2 lg:ml-auto lg:pb-1">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E5EA] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-medium text-[#334155]">
              <input
                type="checkbox"
                checked={includeOneStop}
                onChange={(e) => onToggleOneStop(e.target.checked)}
                className="accent-[#D97706]"
              />
              1-stop layovers
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E5EA] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-medium text-[#334155]">
              <input
                type="checkbox"
                checked={includeTwoStop}
                onChange={(e) => onToggleTwoStop(e.target.checked)}
                className="accent-[#64748B]"
              />
              2-stop
            </label>
            <button
              type="button"
              onClick={() => setShowFilters((s) => !s)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                showFilters || activeFilterCount > 0
                  ? 'border-[#006FCF] bg-[#006FCF]/8 text-[#0058A8]'
                  : 'border-[#D7DCE2] bg-white text-[#141C24] hover:border-[#9AA5B1]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters &amp; Lounges
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-[#006FCF] px-1.5 py-0.5 font-mono text-[10px] text-white tabular-nums">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Inline primary filter row (Region, Country, Search, Stops) */}
        <div className="mt-3 grid gap-2.5 border-t border-[#EDF0F3] pt-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search destination, city, code…"
              className="w-full rounded-lg border border-[#D7DCE2] bg-[#FAF9F6] py-1.5 pl-8 pr-3 text-xs font-medium text-[#141C24] focus:border-[#006FCF] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={regionFilter}
            onChange={(e) => {
              setRegionFilter(e.target.value);
              setCountryFilter('All');
            }}
            className="rounded-lg border border-[#D7DCE2] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-medium text-[#141C24] focus:border-[#006FCF] focus:bg-white focus:outline-none"
          >
            <option value="All">All world regions</option>
            {REGIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
            className="rounded-lg border border-[#D7DCE2] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-medium text-[#141C24] focus:border-[#006FCF] focus:bg-white focus:outline-none"
          >
            <option value="All">All countries ({availableCountries.length})</option>
            {availableCountries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <select
              value={stopsMode}
              onChange={(e) => setStopsMode(e.target.value as 'all' | 'nonstop' | 'layover')}
              className="flex-1 rounded-lg border border-[#D7DCE2] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-medium text-[#141C24] focus:border-[#006FCF] focus:bg-white focus:outline-none"
            >
              <option value="all">All stops</option>
              <option value="nonstop">Nonstop only</option>
              <option value="layover">Layovers only</option>
            </select>
            <button
              type="button"
              onClick={onToggleDistanceUnit}
              className="rounded-lg border border-[#D7DCE2] bg-[#FAF9F6] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#52606D] hover:bg-white cursor-pointer"
              title="Toggle miles / kilometers"
            >
              {distanceUnit.toUpperCase()}
            </button>
          </div>
        </div>

        {/* Collapsible Airline & U.S. Amex Lounge Filter Matrix */}
        {showFilters && (
          <div className="mt-3 space-y-3 border-t border-[#EDF0F3] pt-3 animate-fade-in">
            {/* U.S. Amex Card Selector */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#52606D]">
                  <CreditCard className="h-3 w-3 text-[#006FCF]" />
                  U.S. American Express Card (Lounge Eligibility)
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[#52606D]">
                  <input
                    type="checkbox"
                    checked={onlyWithLounges}
                    disabled={amexCardFilter === 'gold'}
                    onChange={(e) => setOnlyWithLounges(e.target.checked)}
                    className="accent-[#006FCF]"
                  />
                  Only airports with eligible lounges
                </label>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => onChangeAmexCardFilter('all')}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                    amexCardFilter === 'all'
                      ? 'border-transparent bg-[#141C24] text-white'
                      : 'border-[#E2E5EA] bg-white text-[#334155] hover:border-[#9AA5B1]'
                  }`}
                >
                  All U.S. Cards
                </button>
                {AMEX_US_CARDS.map((card) => {
                  const active = amexCardFilter === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => onChangeAmexCardFilter(card.id)}
                      title={card.keyNote}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                        active
                          ? 'border-transparent text-white shadow-xs'
                          : 'border-[#E2E5EA] bg-white text-[#334155] hover:border-[#9AA5B1]'
                      }`}
                      style={active ? { backgroundColor: card.accent } : undefined}
                    >
                      <span className={`font-mono text-[9px] font-bold ${active ? 'opacity-85' : 'text-[#64748B]'}`}>
                        {card.badge}
                      </span>
                      <span>{card.shortName}</span>
                      {card.id === 'centurion' && (
                        <span className={`text-[9px] ${active ? 'opacity-80' : 'text-[#94A3B8]'}`}>
                          (Login req.)
                        </span>
                      )}
                      {card.id === 'gold' && (
                        <span className={`text-[9px] ${active ? 'opacity-85' : 'text-[#B45309]'}`}>
                          (No lounges)
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {amexCardFilter === 'gold' && (
                <div className="mt-2 flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[11px] text-[#92400E]">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]" />
                  <span>
                    The <strong>U.S. American Express® Gold Card</strong> does not include complimentary Global Lounge Collection, Centurion, Delta Sky Club, Escape, Plaza Premium, or Priority Pass access (U.S. cardholders only).
                  </span>
                </div>
              )}
              {amexCardFilter === 'delta-reserve' && (
                <div className="mt-2 flex items-start gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-[11px] text-[#334155]">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#006FCF]" />
                  <span>
                    <strong>U.S. Delta SkyMiles® Reserve:</strong> 15 Sky Club visits/yr, plus Centurion &amp; Escape Lounges <em>only</em> when flying same-day Delta-marketed/operated flights booked on an eligible U.S. Amex card. No Priority Pass or Plaza Premium.
                  </span>
                </div>
              )}
            </div>

            {/* Lounge Type Filter Chips */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#52606D]">
                  <Armchair className="h-3 w-3 text-[#006FCF]" />
                  Filter by Amex Global Lounge Type
                </span>
                {loungeTypeFilter.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onChangeLoungeTypeFilter([])}
                    className="text-xs font-medium text-[#006FCF] hover:underline cursor-pointer"
                  >
                    Clear lounge types
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {LOUNGE_TYPE_ORDER.map((t) => {
                  const meta = LOUNGE_TYPE_INFO[t];
                  const active = loungeTypeFilter.includes(t);
                  const disabledByCard =
                    amexCardFilter === 'gold' ||
                    (amexCardFilter === 'delta-reserve' && !meta.eligibleCards.includes('delta-reserve'));
                  return (
                    <button
                      key={t}
                      type="button"
                      disabled={disabledByCard}
                      onClick={() => toggleLoungeType(t)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all ${
                        disabledByCard
                          ? 'cursor-not-allowed border-[#E2E5EA] bg-[#F8FAFC] text-[#94A3B8] line-through'
                          : active
                            ? 'cursor-pointer border-transparent text-white shadow-xs'
                            : 'cursor-pointer border-[#E2E5EA] bg-white text-[#334155] hover:border-[#9AA5B1]'
                      }`}
                      style={active && !disabledByCard ? { backgroundColor: meta.color } : undefined}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{
                          backgroundColor: disabledByCard ? '#CBD5E1' : active ? '#FFFFFF' : meta.color,
                        }}
                      />
                      <span>{meta.shortName}</span>
                    </button>
                  );
                })}
              </div>
              {loungeTypeFilter.includes('priority-pass') && amexCardFilter !== 'gold' && amexCardFilter !== 'delta-reserve' && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[11px] text-[#92400E]">
                  <span className="flex items-start gap-2">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]" />
                    <span>
                      There are too many <strong>Priority Pass Select</strong> lounges (1,400+ worldwide) to list exhaustively on the Discover map — only major hub &amp; sampled locations are shown here.
                    </span>
                  </span>
                  {onJumpToLoungeType && (
                    <button
                      type="button"
                      onClick={() => onJumpToLoungeType('priority-pass')}
                      className="shrink-0 font-semibold text-[#92400E] underline underline-offset-2 hover:text-[#78350F] cursor-pointer"
                    >
                      Open Priority Pass tab →
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Airline Chip Matrix */}
            <div className="border-t border-[#EDF0F3] pt-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#52606D]">
                  <Filter className="h-3 w-3" />
                  Filter by Amex transfer partner airline
                </span>
                {selectedAirlineFilter.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onChangeAirlineFilter([])}
                    className="text-xs font-medium text-[#006FCF] hover:underline cursor-pointer"
                  >
                    Clear airlines
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TRANSFER_PARTNERS.map((p) => {
                  const active = selectedAirlineFilter.includes(p.code);
                  return (
                    <button
                      key={p.code}
                      type="button"
                      onClick={() => toggleAirline(p.code)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                        active
                          ? 'border-transparent text-white shadow-xs'
                          : 'border-[#E2E5EA] bg-white text-[#334155] hover:border-[#9AA5B1]'
                      }`}
                      style={active ? { backgroundColor: p.color } : undefined}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: active ? '#FFFFFF' : p.color }}
                      />
                      <span>{p.airline}</span>
                      <span className={`font-mono text-[10px] ${active ? 'opacity-85' : 'text-[#64748B]'}`}>
                        {p.ratioLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* KPI Summary Strip + View Toggle */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 font-medium text-[#141C24] border border-[#E2E5EA] tabular-nums">
            <Globe2 className="h-3.5 w-3.5 text-[#006FCF]" />
            <strong>{filteredDestinations.length}</strong> destinations across{' '}
            <strong>{uniqueCountriesCount}</strong> countries
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#0A7B5C]/10 px-3 py-1.5 font-semibold text-[#0A7B5C] tabular-nums">
            <span className="h-2 w-2 rounded-full bg-[#0A7B5C]" />
            {nonstopDests.length} nonstop
          </div>
          {layoverDests.length > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#D97706]/10 px-3 py-1.5 font-semibold text-[#B45309] tabular-nums">
              <span className="h-2 w-2 rounded-full bg-[#D97706]" />
              +{layoverDests.length} via single-airline layover
            </div>
          )}
          {selectedDest && (
            <button
              type="button"
              onClick={() => setSelectedCode(null)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#006FCF]/30 bg-[#006FCF]/8 px-3 py-1.5 text-xs font-semibold text-[#0058A8] transition-colors hover:bg-[#006FCF]/15 cursor-pointer"
              title="Unselect destination (Esc)"
            >
              <span>
                Selected: {selectedDest.code} ({selectedDest.airport.city})
              </span>
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[#52606D] hover:bg-white hover:text-[#141C24] cursor-pointer"
            >
              <X className="h-3 w-3" />
              Reset filters
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <label className="hidden items-center gap-1.5 text-xs text-[#52606D] sm:inline-flex cursor-pointer">
            <input
              type="checkbox"
              checked={showAllArcs}
              onChange={(e) => setShowAllArcs(e.target.checked)}
              className="accent-[#006FCF]"
            />
            Show route arcs
          </label>
          <div className="flex items-center rounded-lg border border-[#DCE1E7] bg-white p-0.5">
            {([
              { id: 'both', label: 'Split', icon: Plane },
              { id: 'map', label: 'Map', icon: MapIcon },
              { id: 'list', label: 'List', icon: List },
            ] as const).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setMobilePane(id)}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  mobilePane === id
                    ? 'bg-[#141C24] text-white'
                    : 'text-[#52606D] hover:text-[#141C24]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split Map + List */}
      <div
        className={`mt-3 grid gap-4 ${
          mobilePane === 'both' ? 'lg:grid-cols-12' : 'grid-cols-1'
        }`}
      >
        {mobilePane !== 'list' && (
          <div className={mobilePane === 'both' ? 'lg:col-span-7 xl:col-span-8' : ''}>
            <div className={mobilePane === 'map' ? 'h-[640px]' : 'h-[430px] lg:h-[600px]'}>
              <DiscoverMap
                origins={originAirports}
                destinations={filteredDestinations}
                selectedCode={selectedCode}
                hoveredCode={hoveredCode}
                onSelect={(code) => {
                  const found = filteredDestinations.find((d) => d.code === code);
                  if (found) handleOpenDest(found);
                }}
                onHover={setHoveredCode}
                onClearSelection={() => setSelectedCode(null)}
                airports={airports}
                distanceUnit={distanceUnit}
                showAllArcs={showAllArcs}
                amexCardFilter={amexCardFilter}
                loungeTypeFilter={loungeTypeFilter}
              />
            </div>
            <p className="mt-2 text-[11px] text-[#64748B]">
              Scroll to zoom toward your cursor (toggle bottom-right), double-click to zoom in, or drag to pan. Click a dot to inspect or click empty ocean / <strong>Unselect</strong> to clear.
            </p>
          </div>
        )}

        {mobilePane !== 'map' && (
          <div
            className={`flex flex-col overflow-hidden rounded-2xl border border-[#DCE1E7] bg-white shadow-sm ${
              mobilePane === 'both' ? 'h-[520px] lg:col-span-5 lg:h-[600px] xl:col-span-4' : 'h-[640px]'
            }`}
          >
            {/* List header */}
            <div className="flex items-center justify-between border-b border-[#E2E5EA] bg-[#FAF9F6] px-3.5 py-2.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#52606D]">
                Destinations (Nonstop first)
              </span>
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="rounded border border-[#D7DCE2] bg-white px-2 py-0.5 text-[11px] font-medium text-[#334155] focus:outline-none"
              >
                <option value="stops_time">Stops, then flight time</option>
                <option value="time">Shortest est. time</option>
                <option value="airlines">Most partner airlines</option>
                <option value="alpha">A–Z city</option>
              </select>
            </div>

            <div className="flex-1 overflow-y-auto">
              {filteredDestinations.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                  <Globe2 className="h-10 w-10 text-[#CBD5E1]" />
                  <p className="mt-2 text-sm font-semibold text-[#141C24]">No destinations match</p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Try enabling 1-stop layovers, switching your home airport, or clearing filters.
                  </p>
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="mt-3 rounded-lg bg-[#006FCF] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {nonstopDests.length > 0 && (
                    <div>
                      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E2E5EA] bg-[#F2FBF7] px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#0A7B5C]">
                        <span>Direct / Nonstop ({nonstopDests.length})</span>
                        <ArrowRight className="h-3 w-3" />
                      </div>
                      {nonstopDests.map(renderDestRow)}
                    </div>
                  )}

                  {layoverDests.length > 0 && (
                    <div>
                      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E2E5EA] bg-[#FFFBEB] px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#B45309]">
                        <span>Via Single-Airline Layover ({layoverDests.length})</span>
                        <span>+{layoverDests.length} unlocked</span>
                      </div>
                      {layoverDests.slice(0, 250).map(renderDestRow)}
                      {layoverDests.length > 250 && (
                        <div className="px-4 py-3 text-center text-xs text-[#64748B]">
                          Showing first 250 of {layoverDests.length} layover destinations. Use Country, Region, Airline, or Search filters to narrow down.
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
