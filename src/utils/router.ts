import type {
  AirportMeta,
  ComputedItinerary,
  DestinationSummary,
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
    bookingUrl: getAirlineBookingUrl(airline, origin, destination),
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
