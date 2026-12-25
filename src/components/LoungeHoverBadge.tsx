import { useEffect, useRef, useState } from 'react';
import { Armchair, ArrowUpRight, CheckCircle2, AlertTriangle, Link2 } from 'lucide-react';
import type { LoungeType } from '../types';
import { LOUNGE_TYPE_INFO } from '../data/loungeInfo';
import {
  getLoungesAtAirport,
  getTerminalCompatibility,
  summarizeAirportCompatibility,
} from '../utils/lounges';

interface LoungeHoverBadgeProps {
  iata: string;
  airlineCode: string;
  onJumpToLoungeType: (type: LoungeType) => void;
}

export function LoungeHoverBadge({
  iata,
  airlineCode,
  onJumpToLoungeType,
}: LoungeHoverBadgeProps) {
  const [open, setOpen] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLSpanElement>(null);

  const lounges = getLoungesAtAirport(iata);
  const summary = summarizeAirportCompatibility(iata, airlineCode);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  if (lounges.length === 0) return null;

  const handleEnter = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setOpen(true);
  };

  const handleLeave = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => setOpen(false), 160);
  };

  const pillClasses =
    summary.overallStatus === 'same'
      ? 'bg-[#F2FBF7] text-[#065F46] border-[#A7F3D0] hover:bg-[#DCFCE7]'
      : summary.overallStatus === 'different'
        ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] hover:bg-[#FEF3C7]'
        : 'bg-[#F0F7FF] text-[#0058A8] border-[#BFDBFE] hover:bg-[#DBEAFE]';

  const statusOrder = { same: 0, connected: 1, unknown: 2, different: 3 };
  const sortedLounges = [...lounges].sort((a, b) => {
    const ca = getTerminalCompatibility(iata, airlineCode, a.terminal);
    const cb = getTerminalCompatibility(iata, airlineCode, b.terminal);
    return statusOrder[ca.status] - statusOrder[cb.status] || a.name.localeCompare(b.name);
  });

  return (
    <span
      ref={containerRef}
      className="relative inline-flex items-center"
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={`inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors cursor-pointer ${pillClasses}`}
        aria-expanded={open}
        aria-label={`${iata} has ${lounges.length} Amex GLC lounges`}
      >
        <Armchair className="h-2.5 w-2.5" />
        <span>{lounges.length}</span>
      </button>

      {open && (
        <div
          className="absolute left-0 top-full z-40 mt-1.5 w-72 rounded-xl border border-[#DCE1E7] bg-white p-2 shadow-xl shadow-[#141C24]/15 animate-fade-in"
          onMouseEnter={handleEnter}
          onMouseLeave={handleLeave}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Minimal header showing airport + airline terminal when known */}
          <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-[#EDF0F3] px-1.5 pb-1.5">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#141C24]">
              {iata} Lounges
            </span>
            {summary.airlineTerminals.length > 0 && (
              <span className="truncate font-mono text-[10px] text-[#64748B]">
                {airlineCode}: {summary.airlineTerminals.join('/')}
              </span>
            )}
          </div>

          {/* Condensed list: name & type (+ compact terminal match indicator) */}
          <div className="max-h-60 space-y-0.5 overflow-y-auto">
            {sortedLounges.map((lg) => {
              const meta = LOUNGE_TYPE_INFO[lg.type];
              const compat = getTerminalCompatibility(iata, airlineCode, lg.terminal);
              const compatTitle =
                compat.status === 'same'
                  ? `Same terminal (${lg.terminal})`
                  : compat.status === 'connected'
                    ? `Airside-connected (${airlineCode}: ${compat.airlineTerminals.join('/')} ↔ ${lg.terminal})`
                    : compat.status === 'different'
                      ? `Switch terminal required (${airlineCode}: ${compat.airlineTerminals.join('/')} vs Lounge: ${lg.terminal})`
                      : lg.terminal;

              return (
                <button
                  key={lg.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(false);
                    onJumpToLoungeType(lg.type);
                  }}
                  title={`Open ${meta.name} guide · ${compatTitle}`}
                  className="group flex w-full items-center justify-between gap-2 rounded-lg px-1.5 py-1.5 text-left transition-colors hover:bg-[#F6F5F1] cursor-pointer"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white shadow-xs transition-transform group-hover:scale-105"
                      style={{ backgroundColor: meta.color }}
                      title={`View ${meta.name} details`}
                    >
                      <Armchair className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-semibold leading-tight text-[#141C24] group-hover:text-[#0058A8]">
                        {lg.name}
                      </div>
                      <div className="truncate text-[10px] leading-tight text-[#64748B]">
                        {meta.shortName}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {compat.status === 'same' && (
                      <span
                        className="inline-flex items-center gap-0.5 rounded bg-[#0A7B5C]/12 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#065F46]"
                        title={compatTitle}
                      >
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        Same T
                      </span>
                    )}
                    {compat.status === 'connected' && (
                      <span
                        className="inline-flex items-center gap-0.5 rounded bg-[#006FCF]/12 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#0058A8]"
                        title={compatTitle}
                      >
                        <Link2 className="h-2.5 w-2.5" />
                        Airside
                      </span>
                    )}
                    {compat.status === 'different' && (
                      <span
                        className="inline-flex items-center gap-0.5 rounded bg-[#D97706]/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#92400E]"
                        title={compatTitle}
                      >
                        <AlertTriangle className="h-2.5 w-2.5" />
                        Diff. T
                      </span>
                    )}
                    <ArrowUpRight className="h-3 w-3 text-[#94A3B8] opacity-0 transition-opacity group-hover:opacity-100" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </span>
  );
}
