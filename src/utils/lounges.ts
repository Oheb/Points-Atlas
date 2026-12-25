import type { AirportLounge, AmexCardId, LoungeType } from '../types';
import { LOUNGES_BY_AIRPORT } from '../data/lounges';
import { LOUNGE_TYPE_ORDER } from '../data/loungeInfo';

/** Return all U.S.-GLC-eligible lounges at an airport IATA code. */
export function getLoungesAtAirport(iata: string): AirportLounge[] {
  return LOUNGES_BY_AIRPORT[iata.toUpperCase()] ?? [];
}

/** Return lounges matching optional U.S. Amex card and lounge-type filters. */
export function filterLounges(
  lounges: AirportLounge[],
  cardFilter: AmexCardId | 'all',
  typeFilter: LoungeType[]
): AirportLounge[] {
  if (cardFilter === 'gold') return [];
  return lounges.filter((l) => {
    if (cardFilter !== 'all' && !l.eligibleCards.includes(cardFilter)) return false;
    if (typeFilter.length > 0 && !typeFilter.includes(l.type)) return false;
    return true;
  });
}

/** Get unique lounge types present at an airport (in canonical display order). */
export function getLoungeTypesAtAirport(
  iata: string,
  cardFilter: AmexCardId | 'all' = 'all',
  typeFilter: LoungeType[] = []
): LoungeType[] {
  const matched = filterLounges(getLoungesAtAirport(iata), cardFilter, typeFilter);
  const present = new Set(matched.map((l) => l.type));
  return LOUNGE_TYPE_ORDER.filter((t) => present.has(t));
}

/** Group lounges by LoungeType in canonical order. */
export function groupLoungesByType(lounges: AirportLounge[]): { type: LoungeType; items: AirportLounge[] }[] {
  const map = new Map<LoungeType, AirportLounge[]>();
  for (const l of lounges) {
    const arr = map.get(l.type);
    if (arr) arr.push(l);
    else map.set(l.type, [l]);
  }
  return LOUNGE_TYPE_ORDER.filter((t) => map.has(t)).map((t) => ({
    type: t,
    items: map.get(t)!,
  }));
}

/** Count lounges across all airports grouped by LoungeType (for Amex Partners reference guide). */
export function getGlobalLoungesByType(): Record<LoungeType, AirportLounge[]> {
  const grouped: Record<LoungeType, AirportLounge[]> = {
    centurion: [],
    escape: [],
    'delta-sky-club': [],
    'plaza-premium': [],
    aspire: [],
    'priority-pass': [],
  };
  for (const list of Object.values(LOUNGES_BY_AIRPORT)) {
    for (const l of list) {
      grouped[l.type].push(l);
    }
  }
  for (const t of LOUNGE_TYPE_ORDER) {
    grouped[t].sort((a, b) => a.country.localeCompare(b.country) || a.city.localeCompare(b.city) || a.iata.localeCompare(b.iata));
  }
  return grouped;
}
