const EARTH_RADIUS_KM = 6371;

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

/**
 * Estimates nonstop scheduled block time (minutes) from great-circle distance.
 * Uses realistic airline block-time curve:
 * - Short-haul (<700 km): slower cruise + proportionally larger taxi/climb/approach overhead
 * - Medium/Long-haul: ~850 km/h cruise + 42 min block buffer
 * - Ultra-long-haul (>8000 km): ~890 km/h cruise + 45 min block buffer
 */
export function estimateFlightMinutes(distanceKm: number): number {
  if (distanceKm <= 0) return 0;
  if (distanceKm < 600) {
    return Math.round((distanceKm / 620) * 60 + 36);
  }
  if (distanceKm < 2500) {
    return Math.round((distanceKm / 810) * 60 + 40);
  }
  if (distanceKm < 8000) {
    return Math.round((distanceKm / 860) * 60 + 42);
  }
  return Math.round((distanceKm / 895) * 60 + 45);
}

/** Estimated typical layover buffer (minutes) per stop for planning */
export const LAYOVER_BUFFER_MINUTES = 95;

export function formatDuration(totalMinutes: number): string {
  const rounded = Math.round(totalMinutes / 5) * 5;
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatDistance(km: number, unit: 'mi' | 'km' = 'mi'): string {
  if (unit === 'km') {
    return `${Math.round(km).toLocaleString()} km`;
  }
  return `${Math.round(km * 0.621371).toLocaleString()} mi`;
}

export function estimateDistanceBand(minutes: number): string {
  if (minutes < 150) return 'Under 2.5 hrs';
  if (minutes < 300) return '2.5–5 hrs';
  if (minutes < 540) return '5–9 hrs';
  if (minutes < 840) return '9–14 hrs';
  return '14+ hrs';
}

export function buildWhatFliesWhereRouteUrl(origin: string, dest: string): string {
  return `https://whatflieswhere.com/from/${origin.toLowerCase()}/to/${dest.toLowerCase()}`;
}
