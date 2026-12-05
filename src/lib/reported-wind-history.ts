import type { WindDataPoint } from './types';

export interface WindReport {
  obsTime?: number;
  wdir?: number | string | null;
  wspd?: number | null;
  wgst?: number | null;
}

/** Plot measured winds only, preserving gaps and unknown directions. */
export function buildReportedWindHistory(
  reports: WindReport[],
  hours: number,
  timeZone: string,
  nowMs = Date.now(),
): WindDataPoint[] {
  const now = nowMs / 1000;
  const formatTime = new Intl.DateTimeFormat('en-GB', {
    timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const points = new Map<number, WindDataPoint>();
  for (const { obsTime: timestamp, wdir, wspd, wgst } of reports) {
    if (typeof timestamp !== 'number' || !Number.isFinite(timestamp) ||
        timestamp < now - hours * 3600 || timestamp > now || points.has(timestamp) ||
        typeof wspd !== 'number' || !Number.isFinite(wspd) || wspd < 0) continue;
    points.set(timestamp, {
      timestamp,
      time: formatTime.format(timestamp * 1000),
      wspd,
      wgst: typeof wgst === 'number' && Number.isFinite(wgst) && wgst >= 0 ? wgst : null,
      wdir: typeof wdir === 'number' && Number.isFinite(wdir) && wdir >= 0 && wdir <= 360 &&
        (wdir !== 0 || wspd === 0) ? wdir : null,
    });
  }
  return [...points.values()].sort((a, b) => a.timestamp - b.timestamp);
}
