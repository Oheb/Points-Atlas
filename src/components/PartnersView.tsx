import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, AlertCircle, Info, ArrowRightLeft, Search, Award, Users, Sparkles, Armchair, CreditCard, MapPin, CheckCircle2 } from 'lucide-react';
import { REMOVED_PARTNERS_HISTORY, TRANSFER_PARTNERS } from '../data/partners';
import { ALLIANCE_INFO, ALLIANCE_ORDER } from '../data/alliances';
import {
  AMEX_CARD_BY_ID,
  AMEX_GLOBAL_LOUNGE_URL,
  AMEX_US_CARDS,
  LOUNGE_TYPE_INFO,
  LOUNGE_TYPE_ORDER,
} from '../data/loungeInfo';
import { TOTAL_LOUNGES, TOTAL_LOUNGE_AIRPORTS } from '../data/lounges';
import { getGlobalLoungesByType } from '../utils/lounges';
import type { Alliance, LoungeType } from '../types';

interface PartnersViewProps {
  routeCountByAirline: Record<string, number>;
  onExploreAirline: (code: string) => void;
  focusLoungeType?: LoungeType | null;
  focusLoungeToken?: number;
}

export function PartnersView({
  routeCountByAirline,
  onExploreAirline,
  focusLoungeType = null,
  focusLoungeToken = 0,
}: PartnersViewProps) {
  const [allianceFilter, setAllianceFilter] = useState<Alliance | 'All'>('All');
  const [search, setSearch] = useState('');
  const [activeLoungeType, setActiveLoungeType] = useState<LoungeType>(focusLoungeType ?? 'centurion');
  const [loungeSearch, setLoungeSearch] = useState('');
  const loungeGuideRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!focusLoungeType || !focusLoungeToken) return;
    setActiveLoungeType(focusLoungeType);
    setLoungeSearch('');
    const t = window.setTimeout(() => {
      loungeGuideRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    return () => window.clearTimeout(t);
  }, [focusLoungeType, focusLoungeToken]);

  const globalLoungesByType = useMemo(() => getGlobalLoungesByType(), []);

  const filteredTypeLocations = useMemo(() => {
    const q = loungeSearch.trim().toLowerCase();
    const list = globalLoungesByType[activeLoungeType] ?? [];
    if (!q) return list;
    return list.filter((l) =>
      `${l.iata} ${l.city} ${l.country} ${l.name} ${l.terminal} ${l.notes ?? ''}`.toLowerCase().includes(q)
    );
  }, [globalLoungesByType, activeLoungeType, loungeSearch]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TRANSFER_PARTNERS.filter((p) => {
      if (allianceFilter !== 'All' && p.alliance !== allianceFilter) return false;
      if (!q) return true;
      return `${p.airline} ${p.program} ${p.code} ${p.alliance} ${p.currency} ${p.hubs.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [allianceFilter, search]);

  const alliances: (Alliance | 'All')[] = ['All', 'Star Alliance', 'oneworld', 'SkyTeam', 'Independent'];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 animate-fade-in">
      {/* Intro Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#006FCF]">
            U.S. Membership Rewards · Reference Guide
          </p>
          <h1 className="mt-1 font-serif text-4xl tracking-tight text-[#141C24]">
            Airline Transfer Partners &amp; Ratios
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#52606D]">
            16 direct airline loyalty programs covering 17 operating airlines (Flying Blue combines Air France &amp; KLM).
            Regional availability varies by card country — confirm your exact local lineup on{' '}
            <a
              href="https://global.americanexpress.com/rewards/transfer"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#006FCF] underline underline-offset-2 hover:text-[#004F96]"
            >
              global.americanexpress.com/rewards/transfer
            </a>
            .
          </p>
        </div>
        <a
          href="https://global.americanexpress.com/rewards/transfer"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#006FCF] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0058A8]"
        >
          Open Amex Transfer Portal
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>

      {/* Key Callout Strip */}
      <div className="mt-6 grid gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-[#DCE1E7] bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0058A8]">
            <ArrowRightLeft className="h-4 w-4" />
            Avios 1:1 Pooling
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#52606D]">
            British Airways, Aer Lingus, Iberia, and Qatar Airways all use <strong>Avios</strong>. Linked accounts can move Avios freely 1:1 between programs (and also onward to Finnair Plus).
          </p>
        </div>

        <div className="rounded-2xl border border-[#F2DEC2] bg-[#FFFBF5] p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9A3412]">
            <AlertCircle className="h-4 w-4" />
            U.S. Excise Tax Offset Fee
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#7C2D12]">
            Transfers from U.S. Amex cards to domestic airlines (<strong>Delta SkyMiles</strong> &amp; <strong>JetBlue TrueBlue</strong>) incur a federal offset fee of <strong>$0.0006/pt</strong> (capped at $99).
          </p>
        </div>

        <div className="rounded-2xl border border-[#DCE1E7] bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#52606D]">
            <Info className="h-4 w-4" />
            Recent Program Changes (2025–2026)
          </div>
          <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-[#52606D]">
            <li>• <strong>Cathay Asia Miles</strong> moved from 1:1 → <strong>5:4</strong> (Mar 1, 2026).</li>
            {REMOVED_PARTNERS_HISTORY.map((item) => (
              <li key={item.airline}>
                • <strong>{item.airline}</strong> removed ({item.ended}).
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {alliances.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAllianceFilter(a)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                allianceFilter === a
                  ? 'bg-[#141C24] text-white'
                  : 'border border-[#E2E5EA] bg-white text-[#52606D] hover:border-[#9AA5B1] hover:text-[#141C24]'
              }`}
            >
              {a}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter airline, program, hub…"
            className="w-full rounded-xl border border-[#D7DCE2] bg-white py-2 pl-9 pr-3 text-sm focus:border-[#006FCF] focus:outline-none focus:ring-2 focus:ring-[#006FCF]/15"
          />
        </div>
      </div>

      {/* Alliance Benefits Panel */}
      {allianceFilter === 'All' ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ALLIANCE_ORDER.map((id) => {
            const info = ALLIANCE_INFO[id];
            const count = TRANSFER_PARTNERS.filter((p) => p.alliance === id).length;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setAllianceFilter(id)}
                className="group rounded-2xl border bg-white p-4 text-left transition-all hover:shadow-md cursor-pointer"
                style={{ borderColor: info.borderTint }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#141C24] group-hover:text-[#0058A8]">
                    {info.name}
                  </span>
                  <span
                    className="rounded-full px-2 py-0.5 font-mono text-[10px] font-bold text-white"
                    style={{ backgroundColor: info.accent }}
                  >
                    {count}
                  </span>
                </div>
                <p className="mt-1 text-[11px] font-medium text-[#64748B]">{info.memberSummary}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#52606D] line-clamp-2">
                  {info.tagline}
                </p>
                <div className="mt-2.5 text-[11px] font-semibold text-[#006FCF] group-hover:underline">
                  View alliance benefits →
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        (() => {
          const info = ALLIANCE_INFO[allianceFilter];
          return (
            <section
              className="mt-4 rounded-2xl border p-5 shadow-sm animate-fade-in"
              style={{ backgroundColor: info.bgTint, borderColor: info.borderTint }}
            >
              {/* Header */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white"
                      style={{ backgroundColor: info.accent }}
                    >
                      {info.name}
                    </span>
                    <span className="text-xs font-medium text-[#52606D]">{info.memberSummary}</span>
                  </div>
                  <p className="mt-1.5 max-w-3xl text-sm text-[#141C24]">{info.tagline}</p>
                </div>
                <a
                  href={info.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border bg-white px-3 py-1.5 text-xs font-semibold text-[#141C24] transition-colors hover:border-[#006FCF] hover:text-[#006FCF]"
                  style={{ borderColor: info.borderTint }}
                >
                  Official Benefits Guide
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              {/* Status Tiers */}
              <div className="mt-4">
                <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#52606D]">
                  <Award className="h-3.5 w-3.5" />
                  Alliance Status Tiers &amp; Recognition
                </div>
                <div
                  className={`grid gap-3 ${
                    info.tiers.length === 3
                      ? 'md:grid-cols-3'
                      : info.tiers.length === 2
                        ? 'md:grid-cols-2'
                        : 'grid-cols-1'
                  }`}
                >
                  {info.tiers.map((tier) => (
                    <div
                      key={tier.name}
                      className="rounded-xl border border-white/80 bg-white p-3.5 shadow-xs"
                    >
                      <span
                        className="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                        style={{ backgroundColor: tier.badgeColor }}
                      >
                        {tier.name}
                      </span>
                      <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#334155]">
                        {tier.perks.map((perk) => (
                          <li key={perk} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#94A3B8]" />
                            <span>{perk}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>

              {/* Notable Non-Amex Airlines You Unlock */}
              <div className="mt-4">
                <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#52606D]">
                  <Users className="h-3.5 w-3.5" />
                  Notable Non-Amex Airlines You Can Access
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {info.notableNonAmexMembers.map((member) => (
                    <span
                      key={member}
                      className="rounded-full border border-[#DCE1E7] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#334155]"
                    >
                      {member}
                    </span>
                  ))}
                </div>
              </div>

              {/* Per-Airline Program Highlights */}
              <div className="mt-4">
                <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#52606D]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Amex Partner Breakdown — How Each Airline Uses {info.name}
                </div>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {info.airlineNotes.map((note) => {
                    const p = TRANSFER_PARTNERS.find((x) => x.code === note.code);
                    if (!p) return null;
                    return (
                      <div
                        key={note.code}
                        className="flex flex-col rounded-xl border border-[#E2E5EA] bg-white p-3.5 shadow-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-[11px] font-bold text-white"
                              style={{ backgroundColor: p.color }}
                            >
                              {p.code}
                            </div>
                            <div>
                              <div className="text-sm font-semibold text-[#141C24]">{p.airline}</div>
                              <div className="text-[11px] text-[#64748B]">
                                {p.program} · <span className="font-mono font-semibold text-[#0058A8]">{p.ratioLabel}</span>
                              </div>
                            </div>
                          </div>
                          <a
                            href={p.rewardsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[#006FCF] hover:underline"
                          >
                            Program
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                        <p className="mt-2 text-xs font-semibold text-[#141C24]">{note.headline}</p>
                        <p className="mt-1 text-[11px] text-[#64748B]">
                          <strong>Partners:</strong> {note.keyPartners}
                        </p>
                        <ul className="mt-2 space-y-1 text-[11px] leading-relaxed text-[#334155]">
                          {note.perks.map((perk) => (
                            <li key={perk} className="flex items-start gap-1.5">
                              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                              <span>{perk}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Pro Tip */}
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#DCE1E7] bg-white/80 px-3.5 py-2.5 text-xs text-[#52606D]">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#006FCF]" />
                <span>
                  <strong className="text-[#141C24]">Tip:</strong> {info.tip}
                </span>
              </div>
            </section>
          );
        })()
      )}

      {/* Table */}
      <div className="mt-4 overflow-hidden rounded-2xl border border-[#DCE1E7] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E5EA] bg-[#FAF9F6] font-mono text-[10px] font-semibold uppercase tracking-wider text-[#52606D]">
                <th className="px-3.5 py-3">Airline &amp; Program</th>
                <th className="px-3 py-3">MR Ratio</th>
                <th className="hidden px-3 py-3 lg:table-cell">Min / Inc.</th>
                <th className="hidden px-3 py-3 sm:table-cell">Transfer Time</th>
                <th className="hidden px-3 py-3 md:table-cell">Alliance</th>
                <th className="hidden px-3 py-3 xl:table-cell">Major Hubs</th>
                <th className="px-3 py-3 text-right">Routes</th>
                <th className="px-3.5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF0F3]">
              {filtered.map((p) => {
                const loaded = routeCountByAirline[p.code] ?? 0;
                const isBoosted = p.ratioMultiplier > 1;
                const isReduced = p.ratioMultiplier < 1;
                return (
                  <tr key={p.code} className="transition-colors hover:bg-[#FAF9F6]">
                    <td className="px-3.5 py-3">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-[11px] font-bold text-white"
                          style={{ backgroundColor: p.color }}
                        >
                          {p.code}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 font-semibold text-[#141C24]">
                            <span>{p.airline}</span>
                            {p.exciseFee && (
                              <span
                                title="US Excise Tax Offset Fee ($0.0006/pt, max $99)"
                                className="rounded bg-[#FFF1E6] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#9A3412]"
                              >
                                FEE
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#64748B]">{p.program}</div>
                          {p.recentChange && (
                            <div className="mt-0.5 text-[10px] font-medium text-[#B45309]">
                              {p.recentChange}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${
                          isBoosted
                            ? 'bg-[#0A7B5C]/12 text-[#0A7B5C]'
                            : isReduced
                              ? 'bg-[#D97706]/12 text-[#B45309]'
                              : 'bg-[#006FCF]/10 text-[#0058A8]'
                        }`}
                      >
                        {p.ratioLabel}
                      </span>
                      <div className="mt-0.5 text-[10px] text-[#64748B] tabular-nums">
                        1,000 → {Math.round(1000 * p.ratioMultiplier).toLocaleString()}
                      </div>
                    </td>
                    <td className="hidden px-3 py-3 font-mono text-xs text-[#52606D] tabular-nums lg:table-cell">
                      {p.minTransfer.toLocaleString()} / {p.increment.toLocaleString()}
                    </td>
                    <td className="hidden px-3 py-3 text-xs text-[#334155] sm:table-cell">{p.transferTime}</td>
                    <td className="hidden px-3 py-3 md:table-cell">
                      <span className="whitespace-nowrap rounded-full bg-[#F0F2F5] px-2 py-0.5 text-[11px] font-medium text-[#334155]">
                        {p.alliance}
                      </span>
                    </td>
                    <td className="hidden px-3 py-3 font-mono text-[11px] text-[#52606D] xl:table-cell">
                      {p.hubs.slice(0, 4).join(', ')}
                      {p.hubs.length > 4 ? ` +${p.hubs.length - 4}` : ''}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-xs font-semibold text-[#141C24] tabular-nums whitespace-nowrap">
                      {loaded.toLocaleString()}
                      {loaded < p.totalRoutesOnSource && (
                        <div className="text-[10px] font-normal text-[#64748B]">
                          of {p.totalRoutesOnSource.toLocaleString()}
                        </div>
                      )}
                    </td>
                    <td className="px-3.5 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onExploreAirline(p.code)}
                          className="rounded-lg border border-[#D7DCE2] bg-white px-2.5 py-1 text-xs font-medium text-[#141C24] hover:border-[#006FCF] hover:text-[#006FCF] cursor-pointer"
                        >
                          Map
                        </button>
                        <a
                          href={p.rewardsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Learn more about ${p.program}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#006FCF] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#0058A8]"
                        >
                          Rewards
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Removed partners footer */}
      <div className="mt-4 text-xs text-[#64748B]">
        Transfers are irreversible once submitted — always confirm award space directly on the airline site first.
        Route data compiled from{' '}
        <a
          href="https://whatflieswhere.com"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#006FCF] hover:underline"
        >
          WhatFliesWhere
        </a>{' '}
        (schedules checked as of Dec 20, 2026). Note: Points Atlas intentionally excludes fares, award pricing, and booking checkout.
      </div>

      {/* Amex Global Lounge Collection (U.S. Cardholders) Section */}
      <section
        id="lounge-guide"
        ref={loungeGuideRef}
        className="mt-10 scroll-mt-20 border-t border-[#DCE1E7] pt-8"
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#006FCF]">
              U.S. Cardholders Only · Global Lounge Collection
            </p>
            <h2 className="mt-1 flex items-center gap-2.5 font-serif text-3xl tracking-tight text-[#141C24] sm:text-4xl">
              <Armchair className="h-7 w-7 text-[#006FCF]" />
              American Express Airport Lounge Guide
            </h2>
            <p className="mt-1.5 max-w-3xl text-sm text-[#52606D]">
              Explore every lounge network in the U.S. American Express Global Lounge Collection — benefits, cardholder eligibility, guest &amp; visit limits, enrollment/entry process, and worldwide locations compiled from{' '}
              <a
                href="https://airportloungelist.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#006FCF] hover:underline"
              >
                AirportLoungeList
              </a>{' '}
              ({TOTAL_LOUNGES} lounges across {TOTAL_LOUNGE_AIRPORTS} airports; Priority Pass restaurants &amp; spas excluded for U.S. Amex cards).
            </p>
          </div>
          <a
            href={AMEX_GLOBAL_LOUNGE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#006FCF] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0058A8]"
          >
            Official Amex Lounge Finder
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>

        {/* U.S. Card Eligibility Overview */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {AMEX_US_CARDS.map((card) => (
            <div
              key={card.id}
              className="rounded-2xl border p-4"
              style={{ backgroundColor: card.bgTint, borderColor: card.borderTint }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#141C24]">
                  <CreditCard className="h-3.5 w-3.5" style={{ color: card.accent }} />
                  {card.shortName}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
                    card.hasLoungeAccess
                      ? 'bg-[#0A7B5C]/12 text-[#0A7B5C]'
                      : 'bg-[#FEF3C7] text-[#92400E]'
                  }`}
                >
                  {card.hasLoungeAccess ? 'Eligible' : 'No Lounges'}
                </span>
              </div>
              <div className="mt-1 text-[11px] font-medium text-[#475569]">{card.name}</div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[#52606D]">{card.keyNote}</p>
            </div>
          ))}
        </div>

        {/* Lounge Type Selector Tabs */}
        <div className="mt-6 flex flex-wrap gap-2">
          {LOUNGE_TYPE_ORDER.map((typeId) => {
            const meta = LOUNGE_TYPE_INFO[typeId];
            const active = activeLoungeType === typeId;
            const count = globalLoungesByType[typeId]?.length ?? 0;
            return (
              <button
                key={typeId}
                type="button"
                onClick={() => {
                  setActiveLoungeType(typeId);
                  setLoungeSearch('');
                }}
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'border-transparent text-white shadow-sm'
                    : 'border-[#DCE1E7] bg-white text-[#334155] hover:border-[#9AA5B1]'
                }`}
                style={active ? { backgroundColor: meta.color } : undefined}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: active ? '#FFFFFF' : meta.color }}
                />
                <span>{meta.name}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                    active ? 'bg-white/20 text-white' : 'bg-[#F0F2F5] text-[#52606D]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Lounge Type Detail Card */}
        {(() => {
          const info = LOUNGE_TYPE_INFO[activeLoungeType];
          const totalInType = globalLoungesByType[activeLoungeType]?.length ?? 0;
          const uniqueAirports = new Set(
            (globalLoungesByType[activeLoungeType] ?? []).map((l) => l.iata)
          ).size;

          return (
            <div
              className="mt-4 rounded-2xl border p-5 shadow-sm animate-fade-in"
              style={{ backgroundColor: info.bgTint, borderColor: info.borderTint }}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white"
                      style={{ backgroundColor: info.color }}
                    >
                      {info.shortName}
                    </span>
                    <span className="text-xs font-medium text-[#52606D]">
                      {totalInType} tracked locations · {uniqueAirports} airports
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-serif text-2xl text-[#141C24]">{info.name}</h3>
                  <p className="mt-0.5 max-w-3xl text-sm text-[#334155]">{info.tagline}</p>
                </div>
                <a
                  href={info.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border bg-white px-3 py-1.5 text-xs font-semibold text-[#141C24] hover:border-[#006FCF] hover:text-[#006FCF]"
                  style={{ borderColor: info.borderTint }}
                >
                  Official Network Page
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              {/* Benefits + Rules Grid */}
              <div className="mt-5 grid gap-4 lg:grid-cols-3">
                {/* Key Benefits */}
                <div className="rounded-xl border border-white/80 bg-white p-4 shadow-xs">
                  <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#52606D]">
                    <Sparkles className="h-3.5 w-3.5" style={{ color: info.color }} />
                    Key Lounge Benefits
                  </div>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-[#334155]">
                    {info.benefits.map((b) => (
                      <li key={b} className="flex items-start gap-2">
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0"
                          style={{ color: info.color }}
                        />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Overall U.S. Eligibility */}
                <div className="rounded-xl border border-white/80 bg-white p-4 shadow-xs space-y-2.5 text-xs text-[#334155]">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#52606D]">
                    Overall U.S. Eligibility
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {info.eligibleCards.map((cid) => (
                      <span
                        key={cid}
                        className="rounded px-2 py-0.5 font-mono text-[10px] font-bold text-white"
                        style={{ backgroundColor: AMEX_CARD_BY_ID[cid].accent }}
                      >
                        {AMEX_CARD_BY_ID[cid].shortName}
                      </span>
                    ))}
                    <span className="rounded border border-dashed border-[#CBD5E1] px-2 py-0.5 font-mono text-[10px] text-[#94A3B8]">
                      No U.S. Gold
                    </span>
                  </div>
                  <p className="leading-relaxed text-[#52606D]">{info.eligibilitySummary}</p>
                  <div className="border-t border-[#EDF0F3] pt-2 text-[11px] space-y-1">
                    <div>
                      <strong>Arrival window:</strong> {info.arrivalWindow}
                    </div>
                    <div>
                      <strong>Visit limit:</strong> {info.visitLimit}
                    </div>
                    <div>
                      <strong>Guests:</strong> {info.guestPolicy}
                    </div>
                  </div>
                </div>

                {/* Booking / Enrollment Process */}
                <div className="rounded-xl border border-white/80 bg-white p-4 shadow-xs text-xs text-[#334155]">
                  <div className="mb-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#52606D]">
                    Booking &amp; Enrollment Process
                  </div>
                  <p className="leading-relaxed text-[#52606D]">{info.enrollmentOrBooking}</p>
                  <div className="mt-3 rounded-lg bg-[#F6F5F1] px-3 py-2 text-[11px] text-[#64748B]">
                    {info.entryTip}
                  </div>
                </div>
              </div>

              {/* Worldwide Locations Directory */}
              <div className="mt-5 rounded-xl border border-white/80 bg-white p-4 shadow-xs">
                <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#52606D]">
                    <MapPin className="h-3.5 w-3.5" style={{ color: info.color }} />
                    Worldwide {info.name} Locations ({filteredTypeLocations.length}
                    {loungeSearch ? ` of ${totalInType}` : ''})
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                    <input
                      type="text"
                      value={loungeSearch}
                      onChange={(e) => setLoungeSearch(e.target.value)}
                      placeholder="Filter city, airport, country, terminal…"
                      className="w-full rounded-lg border border-[#D7DCE2] bg-[#FAF9F6] py-1.5 pl-8 pr-3 text-xs focus:border-[#006FCF] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {activeLoungeType === 'priority-pass' && (
                  <p className="mb-3 text-[11px] text-[#64748B]">
                    Showing {totalInType} sampled/hub traditional Priority Pass Select lounges compiled in our dataset (Priority Pass covers 1,400+ total partner lounges worldwide — see the official Priority Pass or Amex Lounge Finder for smaller regional airports).
                  </p>
                )}

                <div className="max-h-[340px] overflow-y-auto pr-1">
                  {filteredTypeLocations.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[#64748B]">
                      No locations match “{loungeSearch}”.
                    </div>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {filteredTypeLocations.map((lg) => (
                        <div
                          key={lg.id}
                          className="flex items-start justify-between gap-2 rounded-lg border border-[#EDF0F3] bg-[#FAF9F6] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[11px] font-bold text-[#141C24]">
                                {lg.iata}
                                {lg.notes?.includes('Listed as PBI') ? ' (PBI)' : ''}
                              </span>
                              <span className="truncate font-semibold text-[#141C24]">
                                {lg.city}
                              </span>
                            </div>
                            <div className="truncate text-[11px] text-[#52606D]">{lg.name}</div>
                            <div className="truncate text-[10px] text-[#64748B]">
                              {lg.country} · {lg.terminal}
                              {lg.airside !== undefined ? (lg.airside ? ' · Airside' : ' · Landside') : ''}
                            </div>
                          </div>
                          {lg.url && (
                            <a
                              href={lg.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="shrink-0 text-[#006FCF] hover:text-[#004F96]"
                              title="View lounge details on AirportLoungeList"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
      </section>
    </div>
  );
}
