import { WindData } from './types';

// Stale threshold: 70 minutes in milliseconds
export const STALE_THRESHOLD_MS = 70 * 60 * 1000;

/** Check for a measured wind speed within the last 70 minutes. */
export function isWindDataStale(
  windData: WindData | null,
  now: number = Date.now()
): boolean {
  const age = getWindDataAgeMs(windData, now);
  return age === null || age > STALE_THRESHOLD_MS;
}

/** Age of the newest measured wind speed, not the newest weather row. */
export function getWindDataAgeMs(
  windData: WindData | null,
  now: number = Date.now()
): number | null {
  let latest = -Infinity;
  for (const point of windData?.observations ?? []) {
    const timestamp = point.timestamp * 1000;
    if (typeof point.wspd === 'number' && Number.isFinite(point.wspd) && point.wspd >= 0 &&
        Number.isFinite(timestamp) && timestamp <= now) {
      latest = Math.max(latest, timestamp);
    }
  }
  return latest === -Infinity ? null : now - latest;
}
