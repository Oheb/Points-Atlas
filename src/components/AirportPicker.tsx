import { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, Building2, Search, X } from 'lucide-react';
import type { AirportMeta, LocationSelection } from '../types';

interface AirportPickerProps {
  label: string;
  placeholder?: string;
  value: LocationSelection | null;
  onChange: (value: LocationSelection | null) => void;
  airports: Record<string, AirportMeta>;
  routeCounts: Record<string, number>;
  allowClear?: boolean;
  quickPicks?: string[]; // city codes or airport codes
}

interface SearchOption extends LocationSelection {
  searchText: string;
  score: number;
  routes: number;
}

const CITY_LABELS: Record<string, string> = {
  NYC: 'New York City',
  LON: 'London',
  PAR: 'Paris',
  TYO: 'Tokyo',
  OSA: 'Osaka',
  CHI: 'Chicago',
  WAS: 'Washington, D.C.',
  MIA: 'Miami Area',
  LAX: 'Los Angeles Area',
  SFO: 'San Francisco Bay Area',
  SHA: 'Shanghai',
  BJS: 'Beijing',
  SEL: 'Seoul',
  YTO: 'Toronto',
  YMQ: 'Montreal',
  MEX: 'Mexico City Area',
  BUE: 'Buenos Aires',
  RIO: 'Rio de Janeiro',
  SAO: 'São Paulo',
  MIL: 'Milan',
  ROM: 'Rome',
  BER: 'Berlin',
  MOW: 'Moscow',
  IST: 'Istanbul',
  HOU: 'Houston',
  DFW: 'Dallas–Fort Worth',
  BKK: 'Bangkok',
  TPE: 'Taipei',
  STO: 'Stockholm',
};

export function buildLocationOptions(
  airports: Record<string, AirportMeta>,
  routeCounts: Record<string, number>
): SearchOption[] {
  const options: SearchOption[] = [];
  const cityBuckets = new Map<string, AirportMeta[]>();

  for (const ap of Object.values(airports)) {
    const routes = routeCounts[ap.code] ?? 0;
    if (ap.cityCode) {
      const list = cityBuckets.get(ap.cityCode) ?? [];
      list.push(ap);
      cityBuckets.set(ap.cityCode, list);
    }
    options.push({
      id: ap.code,
      label: `${ap.city} (${ap.code})`,
      sublabel: `${ap.name} · ${ap.country}`,
      codes: [ap.code],
      isCity: false,
      routes,
      score: routes,
      searchText: `${ap.code} ${ap.city} ${ap.name} ${ap.country} ${ap.region}`.toLowerCase(),
    });
  }

  for (const [cityCode, list] of cityBuckets.entries()) {
    if (list.length < 2) continue;
    const sortedCodes = [...list]
      .sort((a, b) => (routeCounts[b.code] ?? 0) - (routeCounts[a.code] ?? 0))
      .map((a) => a.code);
    const totalRoutes = list.reduce((s, a) => s + (routeCounts[a.code] ?? 0), 0);
    const displayCity = CITY_LABELS[cityCode] ?? list[0].city;
    const country = list[0].country;
    options.push({
      id: `city:${cityCode}`,
      label: `${displayCity} — All Airports (${cityCode})`,
      sublabel: `${sortedCodes.join(', ')} · ${country}`,
      codes: sortedCodes,
      isCity: true,
      routes: totalRoutes,
      score: totalRoutes + 50,
      searchText: `${cityCode} ${displayCity} all airports ${sortedCodes.join(' ')} ${country} ${list.map((a) => a.city).join(' ')}`.toLowerCase(),
    });
  }

  return options.sort((a, b) => b.score - a.score);
}

export function AirportPicker({
  label,
  placeholder = 'City, airport name, or code (e.g. NYC, JFK, Tokyo)…',
  value,
  onChange,
  airports,
  routeCounts,
  allowClear = false,
}: AirportPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const allOptions = useMemo(
    () => buildLocationOptions(airports, routeCounts),
    [airports, routeCounts]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return allOptions.slice(0, 14);
    }
    const matches: { opt: SearchOption; rank: number }[] = [];
    for (const opt of allOptions) {
      if (!opt.searchText.includes(q)) continue;
      let rank = 0;
      if (opt.id.toLowerCase() === q || opt.id.toLowerCase() === `city:${q}`) rank += 1000;
      else if (opt.codes.some((c) => c.toLowerCase() === q)) rank += 900;
      else if (opt.label.toLowerCase().startsWith(q)) rank += 400;
      if (opt.isCity) rank += 80;
      rank += Math.min(opt.routes, 300);
      matches.push({ opt, rank });
    }
    matches.sort((a, b) => b.rank - a.rank);
    return matches.slice(0, 16).map((m) => m.opt);
  }, [allOptions, query]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    setHighlightIdx(0);
  }, [query, open]);

  const handleSelect = (opt: SearchOption) => {
    onChange({
      id: opt.id,
      label: opt.label,
      sublabel: opt.sublabel,
      codes: opt.codes,
      isCity: opt.isCity,
    });
    setQuery('');
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#52606D]">
        {label}
      </label>
      <div
        onClick={() => {
          setOpen(true);
          setTimeout(() => inputRef.current?.focus(), 0);
        }}
        className={`flex items-center gap-2 rounded-xl border bg-white px-3 py-2.5 transition-all cursor-text ${
          open
            ? 'border-[#006FCF] ring-2 ring-[#006FCF]/15'
            : 'border-[#D7DCE2] hover:border-[#9AA5B1]'
        }`}
      >
        {open ? (
          <Search className="h-4 w-4 shrink-0 text-[#006FCF]" />
        ) : value?.isCity ? (
          <Building2 className="h-4 w-4 shrink-0 text-[#006FCF]" />
        ) : (
          <MapPin className="h-4 w-4 shrink-0 text-[#52606D]" />
        )}

        {open ? (
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setHighlightIdx((i) => Math.min(i + 1, filtered.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setHighlightIdx((i) => Math.max(i - 1, 0));
              } else if (e.key === 'Enter' && filtered[highlightIdx]) {
                e.preventDefault();
                handleSelect(filtered[highlightIdx]);
              } else if (e.key === 'Escape') {
                setOpen(false);
              }
            }}
            placeholder={placeholder}
            className="w-full bg-transparent text-sm font-medium text-[#141C24] placeholder:text-[#9AA5B1] focus:outline-none"
          />
        ) : value ? (
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-[#141C24]">{value.label}</div>
            <div className="truncate text-[11px] text-[#64748B]">{value.sublabel}</div>
          </div>
        ) : (
          <span className="text-sm text-[#9AA5B1]">{placeholder}</span>
        )}

        {allowClear && value && !open && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange(null);
            }}
            className="rounded-md p-1 text-[#9AA5B1] hover:bg-[#F6F5F1] hover:text-[#141C24] cursor-pointer"
            title="Clear selection"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-80 overflow-y-auto rounded-xl border border-[#E2E5EA] bg-white p-1.5 shadow-xl shadow-[#141C24]/10">
          {filtered.length === 0 ? (
            <div className="px-3 py-6 text-center text-sm text-[#64748B]">
              No matching airports or cities in the Amex partner network.
            </div>
          ) : (
            filtered.map((opt, idx) => (
              <button
                key={opt.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(opt);
                }}
                onMouseEnter={() => setHighlightIdx(idx)}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                  idx === highlightIdx ? 'bg-[#006FCF]/8 text-[#004A8F]' : 'text-[#141C24] hover:bg-[#F6F5F1]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-[11px] font-semibold ${
                      opt.isCity
                        ? 'bg-[#006FCF]/12 text-[#0058A8]'
                        : 'bg-[#F0F2F5] text-[#334155]'
                    }`}
                  >
                    {opt.isCity ? opt.id.replace('city:', '') : opt.id}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{opt.label}</div>
                    <div className="truncate text-[11px] text-[#64748B]">{opt.sublabel}</div>
                  </div>
                </div>
                <span className="shrink-0 rounded bg-[#F6F5F1] px-1.5 py-0.5 font-mono text-[10px] text-[#52606D] tabular-nums">
                  {opt.routes} routes
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
