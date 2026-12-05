'use client';

import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Filler,
  ChartOptions,
  Plugin,
} from 'chart.js';
import { WindDataPoint } from '@/lib/types';
import { useHorizontalSwipeLock } from '@/lib/useHorizontalSwipeLock';

ChartJS.register(
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Filler
);

// Custom plugin for vertical crosshair line
const crosshairPlugin: Plugin<'line'> = {
  id: 'crosshair',
  afterDraw: (chart) => {
    const tooltip = chart.tooltip;
    if (tooltip && tooltip.getActiveElements().length > 0) {
      const ctx = chart.ctx;
      const activePoint = tooltip.getActiveElements()[0];
      const x = activePoint.element.x;
      const topY = chart.scales.y.top;
      const bottomY = chart.scales.y.bottom;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, topY);
      ctx.lineTo(x, bottomY);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.restore();
    }
  },
};

interface WindSpeedChartProps {
  observations: WindDataPoint[];
  source?: 'nws' | 'metar';
}

// Format direction as cardinal
const formatDirection = (deg: number | null): string => {
  if (deg === null) return '—';
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return dirs[Math.round(deg / 22.5) % 16];
};

export default function WindSpeedChart({ observations, source }: WindSpeedChartProps) {
  const chartContainerRef = useHorizontalSwipeLock<HTMLDivElement>();
  const reports = observations
    .filter(({ timestamp }) => Number.isFinite(timestamp))
    .sort((a, b) => a.timestamp - b.timestamp);
  const localTimes = new Map(reports.map(({ timestamp, time }) => [timestamp, time]));
  const timestamps = [...localTimes.keys()];
  // Break the line across outages rather than drawing an estimated trend;
  // ordinary METAR stations can report once an hour.
  const gapSeconds = (source === 'metar' ? 70 : 15) * 60;

  const data = {
    datasets: [
      {
        label: 'Wind',
        data: reports.map(({ timestamp, wspd }) => ({ x: timestamp, y: wspd })),
        borderColor: '#1d9bf0',
        backgroundColor: '#1d9bf0',
        spanGaps: gapSeconds,
        pointRadius: 2,
        pointHoverRadius: 6,
        pointHoverBackgroundColor: '#1d9bf0',
        pointHoverBorderColor: '#fff',
        pointHoverBorderWidth: 2,
        borderWidth: 2.5,
      },
      {
        label: 'Gusts',
        data: reports.map(({ timestamp, wgst }) => ({ x: timestamp, y: wgst })),
        backgroundColor: '#f91880',
        showLine: false,
        pointRadius: 4,
        pointHoverRadius: 6,
      },
    ],
  };

  const options: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: {
      mode: 'index',
      intersect: false,
    },
    hover: {
      mode: 'index',
      intersect: false,
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        enabled: true,
        backgroundColor: 'rgba(25, 39, 52, 0.95)',
        titleColor: '#fff',
        titleFont: { size: 13, weight: 'bold' },
        bodyColor: '#e7e9ea',
        bodyFont: { size: 12 },
        borderColor: '#38444d',
        borderWidth: 1,
        padding: 12,
        cornerRadius: 8,
        displayColors: true,
        boxWidth: 10,
        boxHeight: 10,
        boxPadding: 4,
        usePointStyle: true,
        callbacks: {
          title: (items) => {
            if (!items.length) return '';
            const idx = items[0].dataIndex;
            const dir = reports[idx]?.wdir ?? null;
            const dirStr = dir !== null ? `${dir}° (${formatDirection(dir)})` : '—';
            return [reports[idx]?.time ?? '', `Direction: ${dirStr}`];
          },
          label: (context) => {
            const value = context.parsed.y;
            return value === null ? '' : ` ${context.dataset.label}: ${Math.round(value)} kt`;
          },
        },
      },
    },
    scales: {
      x: {
        type: 'linear',
        afterBuildTicks: (scale) => {
          // Label actual reports in airport-local time, but position them by
          // real elapsed seconds, including across a DST transition.
          const last = timestamps.length - 1;
          const intervals = Math.min(7, last);
          scale.ticks = (intervals > 0
            ? Array.from({ length: intervals + 1 }, (_, i) =>
              timestamps[Math.round(i * last / intervals)])
            : timestamps
          ).map((value) => ({ value }));
        },
        ticks: {
          callback: (value) => localTimes.get(Number(value)) ?? '',

          color: '#8899a6',
          font: { size: 10 },
          maxRotation: 0,
          maxTicksLimit: 8,
        },
        grid: { color: 'rgba(255, 255, 255, 0.06)' },
      },
      y: {
        beginAtZero: true,
        ticks: {
          color: '#8899a6',
          font: { size: 10 },
          callback: (value) => `${value}kt`,
        },
        grid: { color: 'rgba(255, 255, 255, 0.06)' },
      },
    },
  };

  return (
    <div className="chart-section w-full overflow-hidden h-full">
      <div className="chart-title">Wind &amp; Gusts</div>
      <div ref={chartContainerRef} className="relative h-[180px] lg:h-[280px] w-full">
        <Line data={data} options={options} plugins={[crosshairPlugin]} />
      </div>
      <div className="legend">
        <div className="legend-item">
          <div className="legend-dot" style={{ backgroundColor: '#1d9bf0' }}></div>
          Wind
        </div>
        <div className="legend-item">
          <div className="legend-dot" style={{ backgroundColor: '#f91880' }}></div>
          Gusts
        </div>
      </div>
    </div>
  );
}
