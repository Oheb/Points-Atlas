import { X, ExternalLink, Clock, ArrowRight, AlertCircle, Calendar, Sparkles, Armchair, Info, CheckCircle2, AlertTriangle, Link2 } from 'lucide-react';
import type { AirportMeta, AmexCardId, ComputedItinerary, DestinationSummary } from '../types';
import { AMEX_CARD_BY_ID, LOUNGE_TYPE_INFO } from '../data/loungeInfo';
import { filterLounges, getLoungesAtAirport, getTerminalCompatibility, groupLoungesByType } from '../utils/lounges';
import { formatDistance, formatDuration } from '../utils/geo';

interface DestinationDrawerProps {
  destination: DestinationSummary | null;
  onClose: () => void;
  airports: Record<string, AirportMeta>;
  distanceUnit: 'mi' | 'km';
  onOpenDirectBuilder: (originCode: string, destCode: string) => void;
  amexCardFilter?: AmexCardId | 'all';
}

function ItineraryCard({
  it,
  airports,
  distanceUnit,
}: {
  it: ComputedItinerary;
  airports: Record<string, AirportMeta>;
  distanceUnit: 'mi' | 'km';
}) {
  const isNonstop = it.stops === 0;
  return (
    <div className="rounded-xl border border-[#E2E5EA] bg-white p-3.5 transition-all hover:border-[#006FCF]/35 hover:shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold text-white shadow-xs"
            style={{ backgroundColor: it.partner.color }}
          >
            {it.airline}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-semibold text-[#141C24]">{it.partner.airline}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  isNonstop
                    ? 'bg-[#0A7B5C]/12 text-[#0A7B5C]'
                    : it.stops === 1
                      ? 'bg-[#D97706]/12 text-[#B45309]'
                      : 'bg-[#64748B]/12 text-[#475569]'
                }`}
              >
                {isNonstop ? 'Nonstop' : `${it.stops} stop`}
              </span>
            </div>
            <div className="truncate text-xs text-[#52606D]">
              {it.partner.program} · <span className="font-mono font-semibold text-[#0058A8]">{it.partner.ratioLabel}</span>
              {' '}MR ratio · {it.partner.transferTime}
            </div>
          </div>
        </div>

        <a
          href={it.bookingUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#006FCF] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0058A8]"
        >
          <span>Book</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      {/* Path visualization */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-lg bg-[#F6F5F1] px-2.5 py-2 text-xs">
        <span className="font-mono font-bold text-[#141C24]">{it.origin}</span>
        {it.via.map((hub) => (
          <span key={hub} className="inline-flex items-center gap-1.5">
            <ArrowRight className="h-3 w-3 text-[#94A3B8]" />
            <span
              className="rounded bg-[#D97706]/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#92400E]"
              title={airports[hub]?.name}
            >
              {hub}
            </span>
          </span>
        ))}
        <ArrowRight className="h-3 w-3 text-[#94A3B8]" />
        <span className="font-mono font-bold text-[#141C24]">{it.destination}</span>

        <span className="ml-auto flex items-center gap-2 font-mono text-[11px] text-[#52606D] tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            ~{formatDuration(it.estTotalMinutes)}
          </span>
          <span className="text-[#CBD5E1]">|</span>
          <span>{formatDistance(it.totalDistanceKm, distanceUnit)}</span>
        </span>
      </div>

      {/* Meta details */}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#64748B]">
        {it.minFreqPerWeek && (
          <span className="tabular-nums">
            {isNonstop ? `${it.minFreqPerWeek} flights/wk` : `Min ${it.minFreqPerWeek}/wk per leg`}
          </span>
        )}
        {!isNonstop && (
          <span>
            Flying ~{formatDuration(it.estFlightMinutes)} + {it.stops * 95}m est. layover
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
          className="ml-auto text-[#006FCF] hover:underline"
        >
          Schedules ↗
        </a>
      </div>
    </div>
  );
}

export function DestinationDrawer({
  destination,
  onClose,
  airports,
  distanceUnit,
  onOpenDirectBuilder,
  amexCardFilter = 'all',
}: DestinationDrawerProps) {
  if (!destination) return null;

  const nonstops = destination.itineraries.filter((i) => i.stops === 0);
  const oneStops = destination.itineraries.filter((i) => i.stops === 1);
  const twoStops = destination.itineraries.filter((i) => i.stops === 2);

  const allLounges = getLoungesAtAirport(destination.code);
  const eligibleLounges = filterLounges(allLounges, amexCardFilter, []);
  const groupedLounges = groupLoungesByType(allLounges);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#141C24]/30 backdrop-blur-[2px]" onClick={onClose}>
      <aside
        className="flex h-full w-full max-w-lg flex-col bg-[#F6F5F1] shadow-2xl animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="border-b border-[#E2E5EA] bg-white px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-[#006FCF]/10 px-2 py-0.5 font-mono text-xs font-bold text-[#0058A8]">
                  {destination.code}
                </span>
                <span className="text-xs font-medium text-[#64748B]">{destination.airport.region}</span>
              </div>
              <h2 className="mt-1 font-serif text-3xl leading-tight text-[#141C24]">
                {destination.airport.city}, {destination.airport.country}
              </h2>
              <p className="text-xs text-[#64748B]">{destination.airport.name}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F0F2F5] hover:text-[#141C24] cursor-pointer"
              aria-label="Close panel"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-[#52606D] tabular-nums">
              <span className="rounded-full bg-[#0A7B5C]/10 px-2.5 py-0.5 font-semibold text-[#0A7B5C]">
                {nonstops.length} nonstop
              </span>
              {oneStops.length > 0 && (
                <span className="rounded-full bg-[#D97706]/10 px-2.5 py-0.5 font-semibold text-[#B45309]">
                  {oneStops.length} one-stop
                </span>
              )}
              {twoStops.length > 0 && (
                <span className="rounded-full bg-[#64748B]/12 px-2.5 py-0.5 font-semibold text-[#475569]">
                  {twoStops.length} two-stop
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                onOpenDirectBuilder(destination.bestItinerary.origin, destination.code);
                onClose();
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#006FCF]/30 bg-[#006FCF]/6 px-2.5 py-1 text-xs font-semibold text-[#0058A8] hover:bg-[#006FCF]/12 cursor-pointer"
            >
              <Sparkles className="h-3 w-3" />
              Compare all layovers
            </button>
          </div>
        </div>

        {/* Scrollable itinerary list */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {nonstops.length > 0 && (
            <section>
              <h3 className="mb-2 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#0A7B5C]">
                <span className="h-2 w-2 rounded-full bg-[#0A7B5C]" />
                Direct / Nonstop Options ({nonstops.length})
              </h3>
              <div className="space-y-2.5">
                {nonstops.map((it) => (
                  <ItineraryCard key={it.id} it={it} airports={airports} distanceUnit={distanceUnit} />
                ))}
              </div>
            </section>
          )}

          {oneStops.length > 0 && (
            <section>
              <h3 className="mb-2 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#B45309]">
                <span className="h-2 w-2 rounded-full bg-[#D97706]" />
                Single-Airline 1-Stop Layovers ({oneStops.length})
              </h3>
              <div className="space-y-2.5">
                {oneStops.map((it) => (
                  <ItineraryCard key={it.id} it={it} airports={airports} distanceUnit={distanceUnit} />
                ))}
              </div>
            </section>
          )}

          {twoStops.length > 0 && (
            <section>
              <h3 className="mb-2 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#475569]">
                <span className="h-2 w-2 rounded-full bg-[#64748B]" />
                Single-Airline 2-Stop Layovers ({twoStops.length})
              </h3>
              <div className="space-y-2.5">
                {twoStops.map((it) => (
                  <ItineraryCard key={it.id} it={it} airports={airports} distanceUnit={distanceUnit} />
                ))}
              </div>
            </section>
          )}

          {/* Amex Global Lounge Collection Section */}
          <section className="border-t border-[#E2E5EA] pt-4">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#0058A8]">
                <Armchair className="h-3.5 w-3.5" />
                Amex Global Lounge Collection · U.S. Cards ({allLounges.length})
              </h3>
              {amexCardFilter !== 'all' && (
                <span className="rounded-full bg-[#F0F2F5] px-2 py-0.5 text-[10px] font-semibold text-[#334155]">
                  Filter: {AMEX_CARD_BY_ID[amexCardFilter].shortName}
                </span>
              )}
            </div>

            {amexCardFilter === 'gold' && (
              <div className="mb-2.5 flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 text-[11px] text-[#92400E]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]" />
                <span>
                  The <strong>U.S. American Express® Gold Card</strong> does not include complimentary access to any airport lounges listed below.
                </span>
              </div>
            )}

            {allLounges.length === 0 ? (
              <div className="rounded-xl border border-[#E2E5EA] bg-white px-3.5 py-3 text-xs text-[#64748B]">
                No U.S. Amex Global Lounge Collection lounges in our compiled directory for {destination.code}. Check the official Amex Lounge Finder before travel for smaller regional Priority Pass partner lounges.
              </div>
            ) : (
              <div className="space-y-3">
                {amexCardFilter !== 'all' && amexCardFilter !== 'gold' && eligibleLounges.length === 0 && (
                  <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-[11px] text-[#475569]">
                    None of the {allLounges.length} lounges at {destination.code} are eligible with{' '}
                    <strong>{AMEX_CARD_BY_ID[amexCardFilter].shortName}</strong>. Showing other U.S. GLC options below for comparison.
                  </div>
                )}

                {groupedLounges.map(({ type, items }) => {
                  const meta = LOUNGE_TYPE_INFO[type];
                  return (
                    <div key={type} className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#141C24]">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: meta.color }}
                        />
                        <span>{meta.name}</span>
                        <span className="font-mono text-[10px] text-[#64748B]">({items.length})</span>
                      </div>

                      {items.map((lg) => {
                        const cardMatches =
                          amexCardFilter === 'all' ||
                          (amexCardFilter !== 'gold' && lg.eligibleCards.includes(amexCardFilter));
                        return (
                          <div
                            key={lg.id}
                            className={`rounded-xl border bg-white p-3 text-xs transition-opacity ${
                              cardMatches ? 'border-[#E2E5EA]' : 'border-[#EDF0F3] opacity-55'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-semibold text-[#141C24]">{lg.name}</div>
                                <div className="mt-0.5 text-[11px] text-[#52606D]">
                                  {lg.terminal}
                                  {lg.airside !== undefined && (
                                    <span className="ml-1.5 rounded bg-[#F0F2F5] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#475569]">
                                      {lg.airside ? 'Airside' : 'Landside'}
                                    </span>
                                  )}
                                </div>
                              </div>
                              {lg.url && (
                                <a
                                  href={lg.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="shrink-0 text-[10px] font-semibold text-[#006FCF] hover:underline"
                                >
                                  Details ↗
                                </a>
                              )}
                            </div>

                            {lg.airlineRule && (
                              <div className="mt-1.5 text-[10px] font-medium text-[#991B1B]">
                                Rule: {lg.airlineRule}
                              </div>
                            )}
                            {lg.notes && (
                              <div className="mt-1 text-[10px] leading-relaxed text-[#64748B]">
                                {lg.notes}
                              </div>
                            )}

                            <div className="mt-2 flex flex-wrap items-center gap-1">
                              {lg.eligibleCards.map((cid) => (
                                <span
                                  key={cid}
                                  className="rounded px-1.5 py-0.5 font-mono text-[9px] font-bold text-white"
                                  style={{ backgroundColor: AMEX_CARD_BY_ID[cid].accent }}
                                  title={AMEX_CARD_BY_ID[cid].name}
                                >
                                  {AMEX_CARD_BY_ID[cid].shortName}
                                </span>
                              ))}
                              <span className="rounded border border-dashed border-[#CBD5E1] px-1.5 py-0.5 font-mono text-[9px] text-[#94A3B8]">
                                No Gold
                              </span>
                            </div>

                            {/* Airline terminal compatibility at this destination */}
                            {(() => {
                              const comps = destination.airlines
                                .map((code) => ({ code, c: getTerminalCompatibility(destination.code, code, lg.terminal) }))
                                .filter((x) => x.c.status !== 'unknown');
                              if (comps.length === 0) return null;
                              return (
                                <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-[#EDF0F3] pt-1.5">
                                  <span className="mr-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-[#64748B]">
                                    Terminals:
                                  </span>
                                  {comps.map(({ code, c }) => (
                                    <span
                                      key={code}
                                      title={`${code}: ${c.airlineTerminals.join('/')} · Lounge: ${lg.terminal}`}
                                      className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                                        c.status === 'same'
                                          ? 'bg-[#0A7B5C]/12 text-[#065F46]'
                                          : c.status === 'connected'
                                            ? 'bg-[#006FCF]/12 text-[#0058A8]'
                                            : 'bg-[#D97706]/15 text-[#92400E]'
                                      }`}
                                    >
                                      {c.status === 'same' ? (
                                        <CheckCircle2 className="h-2.5 w-2.5" />
                                      ) : c.status === 'connected' ? (
                                        <Link2 className="h-2.5 w-2.5" />
                                      ) : (
                                        <AlertTriangle className="h-2.5 w-2.5" />
                                      )}
                                      {code} {c.status === 'same' ? 'same T' : c.status === 'connected' ? 'airside' : `diff T (${c.airlineTerminals.join('/')})`}
                                    </span>
                                  ))}
                                </div>
                              );
                            })()}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <p className="rounded-xl border border-[#E2E5EA] bg-white/70 p-3 text-[11px] leading-relaxed text-[#64748B]">
            Transfer ratios reflect standard U.S. American Express Membership Rewards rates (verify your regional card portal before transferring). Estimated flight times are calculated from great-circle distance and include a typical 95-minute buffer per layover. Points Atlas never displays prices or processes bookings — clicking <strong>Book</strong> opens the airline’s main booking page so you can enter your route, dates, cabin class, and award search option.
          </p>
        </div>
      </aside>
    </div>
  );
}
