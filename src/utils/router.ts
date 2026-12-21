import type {
  AirportMeta,
  ComputedItinerary,
  DestinationSummary,
  LocationSelection,
  MultiLegPlan,
  MultiLegSegment,
  RouteEdge,
  RouteLeg,
} from '../types';
import { getAirlineBookingUrl, PARTNER_BY_CODE } from '../data/partners';
import {
  buildWhatFliesWhereRouteUrl,
  estimateFlightMinutes,
  haversineKm,
  LAYOVER_BUFFER_MINUTES,
} from './geo';

export interface RouteGraph {
  // airline -> origin -> list of RouteEdge
  byAirline: Map<string, Map<string, RouteEdge[]>>;
  // origin -> airline -> edge map for fast lookup
  edgeLookup: Map<string, Map<string, Map<string, RouteEdge>>>;
  airports: Record<string, AirportMeta>;
}

export function buildRouteGraph(
  edges: RouteEdge[],
  airports: Record<string, AirportMeta>
): RouteGraph {
  const byAirline = new Map<string, Map<string, RouteEdge[]>>();
  const edgeLookup = new Map<string, Map<string, Map<string, RouteEdge>>>();

  for (const edge of edges) {
    if (!airports[edge.from] || !airports[edge.to]) continue;

    let airlineMap = byAirline.get(edge.airline);
    if (!airlineMap) {
      airlineMap = new Map();
      byAirline.set(edge.airline, airlineMap);
    }
    let list = airlineMap.get(edge.from);
    if (!list) {
      list = [];
      airlineMap.set(edge.from, list);
    }
    list.push(edge);

    let origMap = edgeLookup.get(edge.from);
    if (!origMap) {
      origMap = new Map();
      edgeLookup.set(edge.from, origMap);
    }
    let alMap = origMap.get(edge.airline);
    if (!alMap) {
      alMap = new Map();
      origMap.set(edge.airline, alMap);
    }
    alMap.set(edge.to, edge);
  }

  return { byAirline, edgeLookup, airports };
}

function makeLeg(edge: RouteEdge, airports: Record<string, AirportMeta>): RouteLeg {
  const a = airports[edge.from];
  const b = airports[edge.to];
  const distanceKm = haversineKm(a.lat, a.lon, b.lat, b.lon);
  return {
    from: edge.from,
    to: edge.to,
    airline: edge.airline,
    freqPerWeek: edge.freqPerWeek,
    seasonNote: edge.seasonNote,
    distanceKm,
    estMinutes: estimateFlightMinutes(distanceKm),
  };
}

function makeItinerary(
  airline: string,
  origin: string,
  destination: string,
  edges: RouteEdge[],
  airports: Record<string, AirportMeta>
): ComputedItinerary | null {
  const partner = PARTNER_BY_CODE[airline];
  if (!partner) return null;
  const legs = edges.map((e) => makeLeg(e, airports));
  const totalDistanceKm = legs.reduce((s, l) => s + l.distanceKm, 0);
  const estFlightMinutes = legs.reduce((s, l) => s + l.estMinutes, 0);
  const stops = (edges.length - 1) as 0 | 1 | 2;
  const estTotalMinutes = estFlightMinutes + stops * LAYOVER_BUFFER_MINUTES;
  const via = edges.slice(0, -1).map((e) => e.to);
  const freqs = legs.map((l) => l.freqPerWeek).filter((f): f is number => typeof f === 'number');
  const minFreqPerWeek = freqs.length > 0 ? Math.min(...freqs) : undefined;
  const seasons = legs.map((l) => l.seasonNote).filter((s): s is string => Boolean(s));
  const seasonNote = seasons.length > 0 ? seasons.join(' · ') : undefined;

  return {
    id: `${airline}:${origin}-${via.join('-')}-${destination}`,
    airline,
    partner,
    origin,
    destination,
    stops,
    via,
    legs,
    totalDistanceKm,
    estFlightMinutes,
    estTotalMinutes,
    minFreqPerWeek,
    seasonNote,
    bookingUrl: getAirlineBookingUrl(airline),
    whatFliesWhereUrl: buildWhatFliesWhereRouteUrl(origin, destination),
  };
}

function isReasonableDetour(
  origin: AirportMeta,
  dest: AirportMeta,
  totalDistanceKm: number,
  stops: number
): boolean {
  const directKm = haversineKm(origin.lat, origin.lon, dest.lat, dest.lon);
  if (directKm < 120) return false;
  // Allow slightly larger ratio for short hops via a hub (e.g. Boston -> ATL -> Savannah)
  const maxRatio = directKm < 700 ? 2.8 : directKm < 2000 ? 2.25 : 1.75;
  const extraBuffer = stops === 2 ? 0.35 : 0;
  return totalDistanceKm <= directKm * (maxRatio + extraBuffer) + (directKm < 800 ? 350 : 0);
}

/**
 * Direct Route Builder:
 * Finds all single-airline paths from originCodes -> destCodes.
 * Always prioritizes:
 *   1. Nonstop (0 stops)
 *   2. Single-airline 1-stop layovers (when no nonstop or always shown below nonstops)
 *   3. Single-airline 2-stop layovers (only when requested or when no 0/1-stop exists on that airline)
 */
export function findRoutesBetween(
  graph: RouteGraph,
  originCodes: string[],
  destCodes: string[],
  options?: {
    airlineFilter?: string[];
    includeTwoStop?: boolean;
    maxLayoversPerAirline?: number;
  }
): ComputedItinerary[] {
  const origSet = new Set(originCodes.filter((c) => graph.airports[c]));
  const destSet = new Set(destCodes.filter((c) => graph.airports[c]));
  if (origSet.size === 0 || destSet.size === 0) return [];

  const allowAirlines =
    options?.airlineFilter && options.airlineFilter.length > 0
      ? new Set(options.airlineFilter)
      : null;
  const maxLayovers = options?.maxLayoversPerAirline ?? 6;
  const includeTwoStop = options?.includeTwoStop ?? false;

  const nonstops: ComputedItinerary[] = [];
  const oneStops: ComputedItinerary[] = [];
  const twoStops: ComputedItinerary[] = [];

  for (const [airline, airlineMap] of graph.byAirline.entries()) {
    if (allowAirlines && !allowAirlines.has(airline)) continue;
    const partner = PARTNER_BY_CODE[airline];
    if (!partner) continue;

    // 1. Nonstop (0 stops)
    const airlineNonstopPairs = new Set<string>();
    for (const orig of origSet) {
      const edges = airlineMap.get(orig) ?? [];
      for (const e of edges) {
        if (destSet.has(e.to) && e.to !== orig) {
          const it = makeItinerary(airline, orig, e.to, [e], graph.airports);
          if (it) {
            nonstops.push(it);
            airlineNonstopPairs.add(`${orig}-${e.to}`);
          }
        }
      }
    }

    // 2. Single-airline 1-stop layovers
    const airlineOneStops: ComputedItinerary[] = [];
    const airlineHasDirectPair = new Set<string>();
    for (const orig of origSet) {
      const firstLegs = airlineMap.get(orig) ?? [];
      for (const leg1 of firstLegs) {
        const hub = leg1.to;
        if (origSet.has(hub) || destSet.has(hub)) continue;
        const secondLegs = airlineMap.get(hub) ?? [];
        for (const leg2 of secondLegs) {
          if (!destSet.has(leg2.to) || leg2.to === orig) continue;
          const origMeta = graph.airports[orig];
          const destMeta = graph.airports[leg2.to];
          const totalKm =
            haversineKm(origMeta.lat, origMeta.lon, graph.airports[hub].lat, graph.airports[hub].lon) +
            haversineKm(graph.airports[hub].lat, graph.airports[hub].lon, destMeta.lat, destMeta.lon);
          if (!isReasonableDetour(origMeta, destMeta, totalKm, 1)) continue;
          const it = makeItinerary(airline, orig, leg2.to, [leg1, leg2], graph.airports);
          if (it) {
            airlineOneStops.push(it);
            airlineHasDirectPair.add(`${orig}-${leg2.to}`);
          }
        }
      }
    }

    // Sort 1-stops by total time, preferring hubs with higher frequency, cap per airline
    airlineOneStops.sort((a, b) => a.estTotalMinutes - b.estTotalMinutes || (b.minFreqPerWeek ?? 0) - (a.minFreqPerWeek ?? 0));
    const keptOneStops = airlineOneStops.slice(0, maxLayovers);
    oneStops.push(...keptOneStops);

    // 3. Single-airline 2-stop layovers (only when no 0/1-stop exists on this airline, or explicitly requested)
    if (
      includeTwoStop ||
      (airlineNonstopPairs.size === 0 && airlineOneStops.length === 0)
    ) {
      const hubSet = new Set(partner.hubs);
      const airlineTwoStops: ComputedItinerary[] = [];
      for (const orig of origSet) {
        const firstLegs = airlineMap.get(orig) ?? [];
        for (const leg1 of firstLegs) {
          const h1 = leg1.to;
          if (origSet.has(h1) || destSet.has(h1)) continue;
          // Only explore 2-stops via reasonable gateways/hubs to avoid explosion
          const secondLegs = airlineMap.get(h1) ?? [];
          if (!hubSet.has(h1) && secondLegs.length < 10) continue;
          for (const leg2 of secondLegs) {
            const h2 = leg2.to;
            if (h2 === orig || h2 === h1 || origSet.has(h2) || destSet.has(h2)) continue;
            const thirdEdge = graph.edgeLookup.get(h2)?.get(airline);
            if (!thirdEdge) continue;
            for (const dest of destSet) {
              if (dest === orig) continue;
              const leg3 = thirdEdge.get(dest);
              if (!leg3) continue;
              const origMeta = graph.airports[orig];
              const destMeta = graph.airports[dest];
              const totalKm =
                haversineKm(origMeta.lat, origMeta.lon, graph.airports[h1].lat, graph.airports[h1].lon) +
                haversineKm(graph.airports[h1].lat, graph.airports[h1].lon, graph.airports[h2].lat, graph.airports[h2].lon) +
                haversineKm(graph.airports[h2].lat, graph.airports[h2].lon, destMeta.lat, destMeta.lon);
              if (!isReasonableDetour(origMeta, destMeta, totalKm, 2)) continue;
              const it = makeItinerary(airline, orig, dest, [leg1, leg2, leg3], graph.airports);
              if (it) airlineTwoStops.push(it);
            }
          }
        }
      }
      airlineTwoStops.sort((a, b) => a.estTotalMinutes - b.estTotalMinutes);
      twoStops.push(...airlineTwoStops.slice(0, 4));
    }
  }

  nonstops.sort((a, b) => a.estFlightMinutes - b.estFlightMinutes || (b.minFreqPerWeek ?? 0) - (a.minFreqPerWeek ?? 0));
  oneStops.sort((a, b) => a.estTotalMinutes - b.estTotalMinutes || (b.minFreqPerWeek ?? 0) - (a.minFreqPerWeek ?? 0));
  twoStops.sort((a, b) => a.estTotalMinutes - b.estTotalMinutes);

  return [...nonstops, ...oneStops, ...twoStops];
}

/**
 * Discover mode:
 * Computes every destination reachable from originCodes via Amex partner airlines.
 * Nonstops first, then single-airline 1-stop layovers (and optional 2-stop).
 */
export function discoverDestinations(
  graph: RouteGraph,
  originCodes: string[],
  options?: {
    airlineFilter?: string[];
    includeOneStop?: boolean;
    includeTwoStop?: boolean;
  }
): DestinationSummary[] {
  const origSet = new Set(originCodes.filter((c) => graph.airports[c]));
  if (origSet.size === 0) return [];

  const allowAirlines =
    options?.airlineFilter && options.airlineFilter.length > 0
      ? new Set(options.airlineFilter)
      : null;
  const includeOneStop = options?.includeOneStop ?? true;
  const includeTwoStop = options?.includeTwoStop ?? false;

  // Map destCode -> Map<itineraryKey, best ComputedItinerary>
  const destMap = new Map<string, Map<string, ComputedItinerary>>();

  const addItin = (it: ComputedItinerary) => {
    let bucket = destMap.get(it.destination);
    if (!bucket) {
      bucket = new Map();
      destMap.set(it.destination, bucket);
    }
    // Keep best itinerary per (airline, stops, origin) so discover stays crisp & fast
    const key = it.stops === 0 ? `${it.airline}:0:${it.origin}` : `${it.airline}:${it.stops}`;
    const existing = bucket.get(key);
    if (!existing || it.estTotalMinutes < existing.estTotalMinutes) {
      bucket.set(key, it);
    }
  };

  for (const [airline, airlineMap] of graph.byAirline.entries()) {
    if (allowAirlines && !allowAirlines.has(airline)) continue;
    const partner = PARTNER_BY_CODE[airline];
    if (!partner) continue;

    // 0-stop nonstops
    const nonstopDestForAirline = new Set<string>();
    for (const orig of origSet) {
      const firstLegs = airlineMap.get(orig) ?? [];
      for (const leg1 of firstLegs) {
        if (origSet.has(leg1.to)) continue;
        const it = makeItinerary(airline, orig, leg1.to, [leg1], graph.airports);
        if (it) {
          addItin(it);
          nonstopDestForAirline.add(leg1.to);
        }
      }
    }

    if (!includeOneStop) continue;

    // 1-stop single-airline layovers (only keep if airline doesn't already fly nonstop to that destination,
    // to keep the Discover view super clean & nonstop-first — the Direct Route builder shows alternate layovers too)
    const oneStopDestForAirline = new Set<string>();
    for (const orig of origSet) {
      const firstLegs = airlineMap.get(orig) ?? [];
      for (const leg1 of firstLegs) {
        const hub = leg1.to;
        if (origSet.has(hub)) continue;
        const secondLegs = airlineMap.get(hub) ?? [];
        for (const leg2 of secondLegs) {
          const dest = leg2.to;
          if (origSet.has(dest) || dest === hub) continue;
          if (nonstopDestForAirline.has(dest)) continue;
          const origMeta = graph.airports[orig];
          const destMeta = graph.airports[dest];
          const totalKm =
            haversineKm(origMeta.lat, origMeta.lon, graph.airports[hub].lat, graph.airports[hub].lon) +
            haversineKm(graph.airports[hub].lat, graph.airports[hub].lon, destMeta.lat, destMeta.lon);
          if (!isReasonableDetour(origMeta, destMeta, totalKm, 1)) continue;
          const it = makeItinerary(airline, orig, dest, [leg1, leg2], graph.airports);
          if (it) {
            addItin(it);
            oneStopDestForAirline.add(dest);
          }
        }
      }
    }

    if (!includeTwoStop) continue;

    // 2-stop single-airline layovers (only to destinations not reachable in 0 or 1 stop on this airline)
    const hubSet = new Set(partner.hubs);
    for (const orig of origSet) {
      const firstLegs = airlineMap.get(orig) ?? [];
      for (const leg1 of firstLegs) {
        const h1 = leg1.to;
        if (origSet.has(h1)) continue;
        const secondLegs = airlineMap.get(h1) ?? [];
        if (!hubSet.has(h1) && secondLegs.length < 15) continue;
        for (const leg2 of secondLegs) {
          const h2 = leg2.to;
          if (origSet.has(h2) || h2 === h1) continue;
          if (!hubSet.has(h2)) continue;
          const thirdLegs = airlineMap.get(h2) ?? [];
          for (const leg3 of thirdLegs) {
            const dest = leg3.to;
            if (
              origSet.has(dest) ||
              dest === h1 ||
              dest === h2 ||
              nonstopDestForAirline.has(dest) ||
              oneStopDestForAirline.has(dest)
            ) {
              continue;
            }
            const origMeta = graph.airports[orig];
            const destMeta = graph.airports[dest];
            const totalKm =
              haversineKm(origMeta.lat, origMeta.lon, graph.airports[h1].lat, graph.airports[h1].lon) +
              haversineKm(graph.airports[h1].lat, graph.airports[h1].lon, graph.airports[h2].lat, graph.airports[h2].lon) +
              haversineKm(graph.airports[h2].lat, graph.airports[h2].lon, destMeta.lat, destMeta.lon);
            if (!isReasonableDetour(origMeta, destMeta, totalKm, 2)) continue;
            const it = makeItinerary(airline, orig, dest, [leg1, leg2, leg3], graph.airports);
            if (it) addItin(it);
          }
        }
      }
    }
  }

  const summaries: DestinationSummary[] = [];
  for (const [code, bucket] of destMap.entries()) {
    const airport = graph.airports[code];
    if (!airport) continue;
    const itineraries = Array.from(bucket.values()).sort(
      (a, b) => a.stops - b.stops || a.estTotalMinutes - b.estTotalMinutes
    );
    const best = itineraries[0];
    const nonstopAirlines = Array.from(new Set(itineraries.filter((i) => i.stops === 0).map((i) => i.airline)));
    const layoverAirlines = Array.from(
      new Set(itineraries.filter((i) => i.stops > 0 && !nonstopAirlines.includes(i.airline)).map((i) => i.airline))
    );
    const airlines = Array.from(new Set(itineraries.map((i) => i.airline)));

    summaries.push({
      code,
      airport,
      bestStops: best.stops,
      bestEstTotalMinutes: best.estTotalMinutes,
      bestEstFlightMinutes: best.estFlightMinutes,
      bestDistanceKm: best.totalDistanceKm,
      airlines,
      nonstopAirlines,
      layoverAirlines,
      itineraries,
      bestItinerary: best,
    });
  }

  // Nonstop first, then 1-stop, then 2-stop; within tier sort by estimated flight time
  summaries.sort((a, b) => a.bestStops - b.bestStops || a.bestEstTotalMinutes - b.bestEstTotalMinutes);
  return summaries;
}

export interface MultiLegSearchResult {
  singleAirlinePlans: MultiLegPlan[];
  hackerFarePlans: MultiLegPlan[];
  segmentOptions: ComputedItinerary[][];
  missingLegIndices: number[];
}

function buildMultiLegPlan(
  stops: LocationSelection[],
  itineraries: ComputedItinerary[]
): MultiLegPlan {
  const segments: MultiLegSegment[] = itineraries.map((itinerary, index) => ({
    index,
    fromSelection: stops[index],
    toSelection: stops[index + 1],
    itinerary,
  }));
  const airlinesUsed = Array.from(new Set(itineraries.map((i) => i.airline)));
  const totalStops = itineraries.reduce((s, i) => s + i.stops, 0);
  return {
    id: itineraries.map((i) => i.id).join('||'),
    segments,
    isSingleAirline: airlinesUsed.length === 1,
    airlinesUsed,
    totalStops,
    hasAnyLayover: totalStops > 0,
    totalDistanceKm: itineraries.reduce((s, i) => s + i.totalDistanceKm, 0),
    estFlightMinutes: itineraries.reduce((s, i) => s + i.estFlightMinutes, 0),
    estTotalMinutes: itineraries.reduce((s, i) => s + i.estTotalMinutes, 0),
    hasExciseFee: itineraries.some((i) => i.partner.exciseFee),
  };
}

/**
 * Multi-Leg Pathway Finder:
 * Given an ordered sequence of stops [S0, S1, S2, ...], computes:
 *   1. singleAirlinePlans: every Amex partner airline that can fly ALL legs on its own metal
 *      (nonstop first on each leg, then single-airline layovers).
 *   2. hackerFarePlans: curated multi-airline combinations ("Hacker Fares") mixing different
 *      Amex transfer partners across legs, prioritized by fewest stops & shortest flight time.
 */
export function findMultiLegPlans(
  graph: RouteGraph,
  stops: LocationSelection[],
  options?: {
    airlineFilter?: string[];
    includeTwoStop?: boolean;
    maxHackerPlans?: number;
  }
): MultiLegSearchResult {
  if (stops.length < 2) {
    return { singleAirlinePlans: [], hackerFarePlans: [], segmentOptions: [], missingLegIndices: [] };
  }

  const maxHackerPlans = options?.maxHackerPlans ?? 16;
  const segmentOptions: ComputedItinerary[][] = [];
  const missingLegIndices: number[] = [];

  for (let i = 0; i < stops.length - 1; i++) {
    const legItins = findRoutesBetween(graph, stops[i].codes, stops[i + 1].codes, {
      airlineFilter: options?.airlineFilter,
      includeTwoStop: options?.includeTwoStop,
      maxLayoversPerAirline: 2,
    });
    segmentOptions.push(legItins);
    if (legItins.length === 0) missingLegIndices.push(i);
  }

  if (missingLegIndices.length > 0) {
    return { singleAirlinePlans: [], hackerFarePlans: [], segmentOptions, missingLegIndices };
  }

  // 1. Single-Airline Plans: find every airline present in ALL segments
  const bestByAirlinePerSeg = segmentOptions.map((legList) => {
    const map = new Map<string, ComputedItinerary>();
    for (const it of legList) {
      const existing = map.get(it.airline);
      if (
        !existing ||
        it.stops < existing.stops ||
        (it.stops === existing.stops && it.estTotalMinutes < existing.estTotalMinutes)
      ) {
        map.set(it.airline, it);
      }
    }
    return map;
  });

  const commonAirlines = Array.from(bestByAirlinePerSeg[0].keys()).filter((al) =>
    bestByAirlinePerSeg.slice(1).every((m) => m.has(al))
  );

  const singleAirlinePlans: MultiLegPlan[] = commonAirlines.map((al) => {
    const chain = bestByAirlinePerSeg.map((m) => m.get(al)!);
    return buildMultiLegPlan(stops, chain);
  });

  singleAirlinePlans.sort(
    (a, b) => a.totalStops - b.totalStops || a.estTotalMinutes - b.estTotalMinutes
  );

  // 2. Multi-Airline "Hacker Fare" Plans
  // Keep top distinct airline option per segment so combinations stay diverse and fast
  const topDistinctPerSeg = segmentOptions.map((segList) => {
    const seenAirline = new Set<string>();
    const picked: ComputedItinerary[] = [];
    for (const it of segList) {
      if (seenAirline.has(it.airline)) continue;
      seenAirline.add(it.airline);
      picked.push(it);
      if (picked.length >= 6) break;
    }
    return picked;
  });

  // Beam-search combinations across segments (keeps best combos without explosion even on 5 legs)
  const BEAM = 48;
  let partials: ComputedItinerary[][] = topDistinctPerSeg[0].map((it) => [it]);
  for (let i = 1; i < topDistinctPerSeg.length; i++) {
    const next: ComputedItinerary[][] = [];
    for (const chain of partials) {
      for (const candidate of topDistinctPerSeg[i]) {
        next.push([...chain, candidate]);
      }
    }
    next.sort((a, b) => {
      const stopsA = a.reduce((s, x) => s + x.stops, 0);
      const stopsB = b.reduce((s, x) => s + x.stops, 0);
      if (stopsA !== stopsB) return stopsA - stopsB;
      const timeA = a.reduce((s, x) => s + x.estTotalMinutes, 0);
      const timeB = b.reduce((s, x) => s + x.estTotalMinutes, 0);
      return timeA - timeB;
    });
    partials = next.slice(0, BEAM);
  }

  const seenComboKeys = new Set<string>();
  const hackerFarePlans: MultiLegPlan[] = [];
  for (const chain of partials) {
    const uniqueAirlines = new Set(chain.map((i) => i.airline));
    if (uniqueAirlines.size < 2) continue; // single-airline plans live in singleAirlinePlans
    const comboKey = chain.map((i) => i.airline).join('-');
    if (seenComboKeys.has(comboKey)) continue;
    seenComboKeys.add(comboKey);
    hackerFarePlans.push(buildMultiLegPlan(stops, chain));
    if (hackerFarePlans.length >= maxHackerPlans) break;
  }

  hackerFarePlans.sort(
    (a, b) =>
      a.totalStops - b.totalStops ||
      a.airlinesUsed.length - b.airlinesUsed.length ||
      a.estTotalMinutes - b.estTotalMinutes
  );

  return { singleAirlinePlans, hackerFarePlans, segmentOptions, missingLegIndices: [] };
}
