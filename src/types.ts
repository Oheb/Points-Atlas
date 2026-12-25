export type Alliance = 'Star Alliance' | 'oneworld' | 'SkyTeam' | 'Independent';

export type WorldRegion =
  | 'United States'
  | 'Canada'
  | 'Mexico and Central America'
  | 'Caribbean'
  | 'South America'
  | 'Europe'
  | 'Middle East'
  | 'Africa'
  | 'Asia'
  | 'Oceania';

export interface TransferPartner {
  code: string; // IATA 2-letter airline code
  airline: string;
  program: string;
  programGroup: string; // e.g. 'Avios', 'Flying Blue', etc.
  ratioLabel: string; // e.g. '1:1', '5:4', '1:1.6'
  ratioMultiplier: number; // points received per 1 Amex MR point
  minTransfer: number;
  increment: number;
  transferTime: string;
  alliance: Alliance;
  currency: string;
  exciseFee: boolean; // US excise tax offset fee ($0.0006/pt, max $99)
  bookingUrl: string; // blank official airline booking homepage
  rewardsUrl: string; // official loyalty/rewards program page
  awardNote: string;
  color: string;
  hubs: string[];
  recentChange?: string;
  whatFliesWhereSlug: string;
  totalRoutesOnSource: number;
}

export interface AirportMeta {
  code: string;
  name: string;
  city: string;
  country: string;
  region: WorldRegion;
  lat: number;
  lon: number;
  cityCode?: string; // e.g. NYC, LON, PAR, TYO
}

export interface RouteEdge {
  from: string;
  to: string;
  airline: string;
  freqPerWeek?: number;
  seasonNote?: string;
  isDirectWithStop?: boolean;
}

export interface RouteLeg {
  from: string;
  to: string;
  airline: string;
  freqPerWeek?: number;
  seasonNote?: string;
  distanceKm: number;
  estMinutes: number;
}

export interface ComputedItinerary {
  id: string;
  airline: string;
  partner: TransferPartner;
  origin: string;
  destination: string;
  stops: 0 | 1 | 2;
  via: string[]; // hub airport code(s)
  legs: RouteLeg[];
  totalDistanceKm: number;
  estFlightMinutes: number; // flying time only
  estTotalMinutes: number; // includes layover estimate
  minFreqPerWeek?: number;
  seasonNote?: string;
  bookingUrl: string;
  whatFliesWhereUrl: string;
}

export interface DestinationSummary {
  code: string;
  airport: AirportMeta;
  bestStops: 0 | 1 | 2;
  bestEstTotalMinutes: number;
  bestEstFlightMinutes: number;
  bestDistanceKm: number;
  airlines: string[];
  nonstopAirlines: string[];
  layoverAirlines: string[];
  itineraries: ComputedItinerary[];
  bestItinerary: ComputedItinerary;
}

export interface LocationSelection {
  id: string; // airport code (JFK) or city code (city:NYC)
  label: string;
  sublabel: string;
  codes: string[];
  isCity: boolean;
}

export interface MultiLegSegment {
  index: number;
  fromSelection: LocationSelection;
  toSelection: LocationSelection;
  itinerary: ComputedItinerary;
}

export interface MultiLegPlan {
  id: string;
  segments: MultiLegSegment[];
  isSingleAirline: boolean;
  airlinesUsed: string[]; // unique airline IATA codes
  totalStops: number; // total intermediate layovers inside legs
  hasAnyLayover: boolean;
  totalDistanceKm: number;
  estFlightMinutes: number;
  estTotalMinutes: number; // includes layovers inside legs (excludes stay between legs)
  hasExciseFee: boolean;
}

export type LoungeType =
  | 'centurion'
  | 'escape'
  | 'delta-sky-club'
  | 'plaza-premium'
  | 'aspire'
  | 'priority-pass';

export type AmexCardId = 'platinum' | 'delta-reserve' | 'centurion' | 'gold';

export interface AirportLounge {
  id: string;
  name: string;
  iata: string;
  city: string;
  country: string;
  type: LoungeType;
  terminal: string;
  airside?: boolean;
  airlineRule?: string;
  eligibleCards: AmexCardId[]; // U.S.-issued cards only
  notes?: string;
  url?: string;
}
