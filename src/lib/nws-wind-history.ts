import { STALE_THRESHOLD_MS } from './cache';
import { buildReportedWindHistory } from './reported-wind-history';

interface NwsQuantity {
  unitCode?: string;
  value?: number | null;
  qualityControl?: string;
}

interface NwsObservation {
  stationId?: string;
  timestamp?: string;
  rawMessage?: string;
  windDirection?: NwsQuantity;
  windSpeed?: NwsQuantity;
  windGust?: NwsQuantity;
}

function quantity(input: NwsQuantity | undefined, unit: string): number | null {
  if (input?.unitCode !== unit || typeof input.value !== 'number' ||
      !Number.isFinite(input.value) || input.value < 0 || input.qualityControl === 'X' ||
      input.qualityControl === 'Q') return null;
  return input.value;
}

function knots(input?: NwsQuantity): number | null {
  const kmh = quantity(input, 'wmoUnit:km_h-1');
  // Keep one decimal place: the NOAA upstream conversion is not consistent
  // between five-minute and routine products, and the source is not exact.
  return kmh === null ? null : Math.round(kmh / 1.852 * 10) / 10;
}

/** NWS includes routine METARs in this endpoint; they are not five-minute samples. */
export function buildNwsWindHistory(
  entries: Array<{ properties?: NwsObservation }>,
  icao: string,
  hours: number,
  timeZone: string,
  nowMs = Date.now(),
) {
  const reports = entries.flatMap(({ properties: entry }) => {
    if (!entry || entry.stationId !== icao || entry.rawMessage !== '' || !entry.timestamp) {
      return [];
    }
    const obsTime = Date.parse(entry.timestamp) / 1000;
    if (!Number.isFinite(obsTime) || obsTime % 300 !== 0) return [];
    return [{
      obsTime,
      wspd: knots(entry.windSpeed),
      wgst: knots(entry.windGust),
      wdir: quantity(entry.windDirection, 'wmoUnit:degree_(angle)'),
    }];
  });
  const observations = buildReportedWindHistory(reports, hours, timeZone, nowMs);
  // NWS sometimes stores a routine METAR without rawMessage. Grid alignment
  // alone is not enough (e.g. an AWOS can report every 20 minutes at :15/:35/:55).
  // Require multiple actual five-minute spacings, at least one recent.
  const fiveMinuteEnds = observations.filter((point, i) =>
    i > 0 && point.timestamp - observations[i - 1].timestamp === 300,
  );
  const newestFiveMinuteEnd = fiveMinuteEnds.at(-1);
  return fiveMinuteEnds.length >= 2 && newestFiveMinuteEnd &&
    nowMs - newestFiveMinuteEnd.timestamp * 1000 <= STALE_THRESHOLD_MS
    ? observations
    : [];
}
