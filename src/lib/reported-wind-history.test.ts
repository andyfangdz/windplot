import { describe, expect, it } from 'vitest';
import { buildReportedWindHistory } from './reported-wind-history';
import { buildNwsWindHistory } from './nws-wind-history';

const now = Date.parse('2026-12-05T15:30:00Z');
const timestamp = now / 1000;

describe('reported wind history', () => {
  it('uses local time, deduplicates and sorts, and retains calm and variable winds', () => {
    const history = buildReportedWindHistory([
      { obsTime: timestamp, wspd: 0, wdir: 0 },
      { obsTime: timestamp - 300, wspd: 12, wgst: 18, wdir: 'VRB' },
      { obsTime: timestamp - 300, wspd: 4, wdir: 200 },
      { obsTime: timestamp - 3601, wspd: 10, wdir: 200 },
      { obsTime: timestamp + 1, wspd: 10, wdir: 200 },
      { obsTime: timestamp - 100, wspd: null, wdir: 0 },
    ], 1, 'America/New_York', now);

    expect(history).toEqual([
      { timestamp: timestamp - 300, time: '10:25', wspd: 12, wgst: 18, wdir: null },
      { timestamp, time: '10:30', wspd: 0, wgst: null, wdir: 0 },
    ]);
  });
});

describe('NWS five-minute wind history', () => {
  const speed = { value: 18.52, unitCode: 'wmoUnit:km_h-1', qualityControl: 'V' };
  const report = {
    stationId: 'KCDW', timestamp: '2026-12-05T15:25:00Z', rawMessage: '',
    windSpeed: speed, windGust: { ...speed, value: 27.78 },
    windDirection: { value: 290, unitCode: 'wmoUnit:degree_(angle)' },
  };
  it('keeps actual five-minute samples only and converts speed to knots', () => {
    const history = buildNwsWindHistory([
      { properties: { ...report, stationId: 'KEDJ' } },
      { properties: { ...report, rawMessage: 'KCDW 051525Z AUTO' } },
      { properties: { ...report, timestamp: '2026-12-05T15:28:00Z' } },
      { properties: { ...report, windSpeed: { ...speed, qualityControl: 'X' } } },
      { properties: { ...report, timestamp: '2026-12-05T15:15:00Z' } },
      { properties: { ...report, timestamp: '2026-12-05T15:20:00Z' } },
      { properties: report },
    ], 'KCDW', 1, 'America/New_York', now);

    expect(history).toEqual([
      { timestamp: timestamp - 900, time: '10:15', wspd: 10, wgst: 15, wdir: 290 },
      { timestamp: timestamp - 600, time: '10:20', wspd: 10, wgst: 15, wdir: 290 },
      { timestamp: timestamp - 300, time: '10:25', wspd: 10, wgst: 15, wdir: 290 },
    ]);
  });
  it('does not relabel grid-aligned routine reports with no raw METAR string', () => {
    const rows = ['14:45', '15:05', '15:25'].map((time) => ({
      properties: { ...report, timestamp: `2026-12-05T${time}:00Z` },
    }));
    expect(buildNwsWindHistory(rows, 'KCDW', 2, 'America/New_York', now)).toEqual([]);
  });
});
