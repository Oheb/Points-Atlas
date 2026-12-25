import type { AirportLounge, AmexCardId, LoungeType } from '../types';
import { LOUNGES_BY_AIRPORT } from '../data/lounges';
import { LOUNGE_TYPE_ORDER } from '../data/loungeInfo';
import { AIRLINE_TERMINALS, AIRSIDE_CONNECTED_AIRPORTS } from '../data/terminals';

export type TerminalCompatStatus = 'same' | 'connected' | 'different' | 'unknown';

export interface TerminalCompatibility {
  status: TerminalCompatStatus;
  airlineTerminals: string[];
  loungeTerminal: string;
}

/**
 * Extract normalized terminal token(s) from a free-text terminal string.
 * e.g. "Terminal 4, Concourse B" -> ["4", "b"]
 *      "Tom Bradley International Terminal (TBIT)" -> ["tbit"]
 *      "Terminal B, Concourse B-C" -> ["b", "c"]
 */
function extractTokens(label: string): string[] {
  const low = label.toLowerCase();
  const tokens = new Set<string>();

  if (low.includes('tbit') || low.includes('tom bradley') || low.includes('terminal b (tbit)')) {
    tokens.add('tbit');
  }
  if (low.includes('north terminal')) tokens.add('north');
  if (low.includes('south terminal')) tokens.add('south');
  if (low.includes('mcnamara')) tokens.add('mcnamara');
  if (low.includes('central terminal')) tokens.add('central');
  if (low.includes('north satellite')) tokens.add('north satellite');
  if (low.includes('south satellite')) tokens.add('south satellite');
  if (low.includes('international terminal a') || (low.includes('intl') && low.includes('area a'))) {
    tokens.add('intl-a');
  }
  if (low.includes('international terminal g')) {
    tokens.add('intl-g');
  }
  if (low.includes('main terminal') || low.includes('single terminal')) {
    tokens.add('main');
  }
  if (low.includes('4s')) tokens.add('4s');

  // Capture "Terminal 4", "T4", "Terminal B", "Concourse E", etc.
  for (const m of low.matchAll(/\b(?:terminal|t)\s*([0-9][a-z]?|[a-z])\b/g)) {
    const val = m[1];
    // Avoid capturing "Terminal varies" -> "v" or "Terminal to" -> "t"
    if (['v', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'j'].includes(val) || /^[0-9]/.test(val)) {
      if (val !== 'v') tokens.add(val);
    }
  }
  for (const m of low.matchAll(/\bconcourse\s*([a-z]|[0-9])\b/g)) {
    tokens.add(m[1]);
  }
  for (const m of low.matchAll(/\b(?:area|boarding area|dock|pier)\s*([a-z])\b/g)) {
    tokens.add(m[1]);
  }
  // Bare terminal label like "2" (SAN)
  if (/^\s*[0-9][a-z]?\s*$/.test(low)) {
    tokens.add(low.trim());
  }

  return Array.from(tokens);
}

/**
 * Determine whether an airline's operating terminal at `iata` matches a given lounge's terminal.
 */
export function getTerminalCompatibility(
  iata: string,
  airlineCode: string | undefined,
  loungeTerminal: string
): TerminalCompatibility {
  const code = iata.toUpperCase();
  const airlineTerminals = airlineCode ? AIRLINE_TERMINALS[code]?.[airlineCode.toUpperCase()] ?? [] : [];

  if (!airlineCode || airlineTerminals.length === 0) {
    return { status: 'unknown', airlineTerminals: [], loungeTerminal };
  }

  const lt = loungeTerminal.toLowerCase();
  if (lt.includes('varies') || lt.includes('unknown')) {
    return { status: 'unknown', airlineTerminals, loungeTerminal };
  }

  const lTokens = extractTokens(loungeTerminal);
  const aTokens = airlineTerminals.flatMap((t) => extractTokens(t));

  // Direct exact match
  for (const a of aTokens) {
    if (lTokens.includes(a)) {
      // Special check: Terminal 1 domestic vs Intl A at SFO
      if (code === 'SFO' && ((a === 'intl-a' && !lt.includes('international')) || (a === '1' && lt.includes('international')))) {
        continue;
      }
      // Special check: Terminal 4 vs Terminal 4S at MAD are connected via train
      return { status: 'same', airlineTerminals, loungeTerminal };
    }
  }

  // Handle "SFO International Terminal A" <-> "International Terminal A, Level 4"
  if (code === 'SFO') {
    const aIntlA = airlineTerminals.some((t) => t.toLowerCase().includes('international terminal a'));
    const lIntlA = lt.includes('international terminal a');
    if (aIntlA && lIntlA) return { status: 'same', airlineTerminals, loungeTerminal };
  }

  // Handle "Main Terminal" matching single-building airports
  if (aTokens.includes('main') && lTokens.includes('main')) {
    return { status: 'same', airlineTerminals, loungeTerminal };
  }

  // Handle "Terminals 1, 2 & 3" (e.g. MAN Escape Lounge)
  if (lt.includes('1, 2 & 3')) {
    return { status: 'same', airlineTerminals, loungeTerminal };
  }

  // Check airside-connected groups
  const groups = AIRSIDE_CONNECTED_AIRPORTS[code] ?? [];
  for (const grp of groups) {
    const grpSet = new Set(grp);
    const aInGrp = aTokens.some((t) => grpSet.has(t));
    const lInGrp = lTokens.some((t) => grpSet.has(t));
    if (aInGrp && lInGrp) {
      return { status: 'connected', airlineTerminals, loungeTerminal };
    }
  }

  return { status: 'different', airlineTerminals, loungeTerminal };
}

/**
 * Summarize terminal compatibility across all lounges at an airport for one airline.
 */
export function summarizeAirportCompatibility(
  iata: string,
  airlineCode: string
): {
  total: number;
  sameCount: number;
  connectedCount: number;
  differentCount: number;
  airlineTerminals: string[];
  overallStatus: TerminalCompatStatus;
} {
  const lounges = getLoungesAtAirport(iata);
  if (lounges.length === 0) {
    return { total: 0, sameCount: 0, connectedCount: 0, differentCount: 0, airlineTerminals: [], overallStatus: 'unknown' };
  }
  const airlineTerminals = AIRLINE_TERMINALS[iata.toUpperCase()]?.[airlineCode.toUpperCase()] ?? [];
  let sameCount = 0;
  let connectedCount = 0;
  let differentCount = 0;
  for (const l of lounges) {
    const res = getTerminalCompatibility(iata, airlineCode, l.terminal);
    if (res.status === 'same') sameCount++;
    else if (res.status === 'connected') connectedCount++;
    else if (res.status === 'different') differentCount++;
  }
  let overallStatus: TerminalCompatStatus = 'unknown';
  if (sameCount > 0) overallStatus = 'same';
  else if (connectedCount > 0) overallStatus = 'connected';
  else if (differentCount > 0) overallStatus = 'different';

  return {
    total: lounges.length,
    sameCount,
    connectedCount,
    differentCount,
    airlineTerminals,
    overallStatus,
  };
}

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
