import { render } from '@testing-library/react';
import type { ChartOptions } from 'chart.js';
import { describe, expect, it, vi } from 'vitest';
import WindSpeedChart from './WindSpeedChart';

const line = vi.hoisted(() => vi.fn<(props: unknown) => null>(() => null));
vi.mock('react-chartjs-2', () => ({ Line: line }));

describe('WindSpeedChart', () => {
  it('uses elapsed time for irregular METAR reports rather than evenly spaced categories', () => {
    const start = 1796482800;
    render(<WindSpeedChart source="metar" observations={[
      { timestamp: start + 3600, time: '11:00', wspd: 8, wgst: 14, wdir: 180 },
      { timestamp: start, time: '10:00', wspd: 5, wgst: null, wdir: 150 },
      { timestamp: start + 300, time: '10:05', wspd: 6, wgst: null, wdir: 160 },
    ]} />);
    const props = line.mock.lastCall?.[0] as unknown as {
      data: { datasets: Array<{ data: Array<{x: number; y: number | null}> }> };
      options: ChartOptions<'line'>;
    };
    expect(props.options.scales?.x?.type).toBe('linear');
    expect(props.data.datasets[0].data).toEqual([
      { x: start, y: 5 },
      { x: start + 300, y: 6 },
      { x: start + 3600, y: 8 },
    ]);
  });
});
