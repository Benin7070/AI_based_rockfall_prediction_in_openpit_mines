import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
} from 'recharts';

/**
 * UltrasonicRadarUI
 *
 * Visualizes ultrasonic sensor scans (angle, distance) on a polar radar chart.
 * - Maintains a baseline (first scan or manual reset)
 * - Computes Δr per angle for each new scan
 * - Colors per-angle dots based on Δr thresholds
 * - Supports Upload JSON vs Live Data modes
 * - Displays overall status from average Δr
 *
 * Expected JSON formats (upload or live):
 * 1) Array of points: [{ angle: 0, distance: 120 }, ...]
 * 2) Object with distances array: { distances: [{ angle: 0, distance: 120 }, ...] }
 * 3) Map of angle->distance: { "0": 120, "1": 118, ... }
 */

export type ScanPoint = { angle: number; distance: number | null };
export type ScanArray = ScanPoint[];
export type ScanMap = Record<number, number | null>;

export interface UltrasonicRadarUIProps {
  // Optional live data feed (processed when mode === 'live')
  liveScan?: ScanArray | { distances: ScanArray } | Record<string, number | null>;
  // Thresholds for classifying delta (distance units same as input, e.g., cm)
  minorThreshold?: number; // default 5
  majorThreshold?: number; // default 20
  // Max radius to display (auto-computed if not provided)
  maxRadius?: number;
  // Callback when baseline is reset
  onBaselineReset?: () => void;
}

function normalizeScan(input: UltrasonicRadarUIProps['liveScan'] | string): ScanMap | null {
  try {
    let data: any = input;
    if (typeof input === 'string') {
      data = JSON.parse(input);
    }
    // Case 1: Array of points
    if (Array.isArray(data)) {
      const map: ScanMap = {};
      for (const p of data) {
        if (p && typeof p.angle === 'number') {
          map[Math.round(p.angle)] = typeof p.distance === 'number' ? p.distance : (p.distance == null ? null : Number(p.distance));
        }
      }
      return map;
    }
    // Case 2: object with distances array
    if (data && Array.isArray((data as any).distances)) {
      const map: ScanMap = {};
      for (const p of (data as any).distances) {
        if (p && typeof p.angle === 'number') {
          map[Math.round(p.angle)] = typeof p.distance === 'number' ? p.distance : (p.distance == null ? null : Number(p.distance));
        }
      }
      return map;
    }
    // Case 3: map of angle -> distance
    if (data && typeof data === 'object') {
      const map: ScanMap = {};
      for (const k of Object.keys(data)) {
        const a = Number(k);
        if (!Number.isNaN(a)) {
          const v = (data as any)[k];
          map[Math.round(a)] = typeof v === 'number' ? v : (v == null ? null : Number(v));
        }
      }
      return map;
    }
  } catch (e) {
    // ignore
  }
  return null;
}

function toDataRows(baseline: ScanMap | null, current: ScanMap | null) {
  const angles = new Set<number>();
  if (baseline) Object.keys(baseline).forEach(k => angles.add(Number(k)));
  if (current) Object.keys(current).forEach(k => angles.add(Number(k)));
  const sorted = Array.from(angles).sort((a, b) => a - b);
  return sorted.map(angle => {
    const b = baseline ? baseline[angle] ?? null : null;
    const c = current ? current[angle] ?? null : null;
    const delta = b != null && c != null ? Math.abs(c - b) : 0;
    return { angle, baseline: b ?? 0, current: c ?? 0, delta };
  });
}

function statusFromAvgDelta(avgDelta: number, minor: number, major: number) {
  if (avgDelta >= major) return { label: 'Major Deformation', color: '#ef4444' };
  if (avgDelta >= minor) return { label: 'Deforming', color: '#f59e0b' };
  return { label: 'Stable', color: '#10b981' };
}

export const UltrasonicRadarUI: React.FC<UltrasonicRadarUIProps> = ({
  liveScan,
  minorThreshold = 5,
  majorThreshold = 20,
  maxRadius,
  onBaselineReset,
}) => {
  const [mode, setMode] = useState<'upload' | 'live'>('live');
  const [baseline, setBaseline] = useState<ScanMap | null>(null);
  const [current, setCurrent] = useState<ScanMap | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Process live data
  useEffect(() => {
    if (mode !== 'live') return;
    if (liveScan == null) return;
    const scan = normalizeScan(liveScan);
    if (scan) {
      setCurrent(scan);
      if (!baseline) setBaseline(scan);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveScan, mode]);

  const onUploadClick = () => fileInputRef.current?.click();

  const onFileChange: React.ChangeEventHandler<HTMLInputElement> = async (e) => {
    try {
      const file = e.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      const scan = normalizeScan(text);
      if (!scan) {
        alert('Invalid JSON format. Provide array of {angle, distance} or { distances: [...] }');
        return;
      }
      setCurrent(scan);
      if (!baseline) setBaseline(scan);
    } catch (err: any) {
      alert('Failed to read file: ' + (err?.message || 'Unknown error'));
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const onResetBaseline = () => {
    if (current) setBaseline(current);
    if (onBaselineReset) onBaselineReset();
  };

  const rows = useMemo(() => toDataRows(baseline, current), [baseline, current]);

  const { avgDelta, maxDistance } = useMemo(() => {
    const deltas = rows.map(r => r.delta).filter(d => Number.isFinite(d));
    const avg = deltas.length ? deltas.reduce((a, b) => a + b, 0) / deltas.length : 0;
    let maxD = 0;
    rows.forEach(r => {
      maxD = Math.max(maxD, r.baseline || 0, r.current || 0);
    });
    return { avgDelta: avg, maxDistance: maxD };
  }, [rows]);

  const status = statusFromAvgDelta(avgDelta, minorThreshold, majorThreshold);

  // Determine dot color by delta - as a React element (Radar.dot expects element or boolean)
  const DotRenderer: React.FC<any> = (props) => {
    const { cx, cy, payload } = props as any;
    const d = Number(payload?.delta || 0);
    const color = d >= majorThreshold ? '#ef4444' : d >= minorThreshold ? '#f59e0b' : '#10b981';
    const x = Number.isFinite(cx) ? cx : 0;
    const y = Number.isFinite(cy) ? cy : 0;
    return <circle cx={x} cy={y} r={3} fill={color} stroke="none" />;
  };

  const computedMax = useMemo(() => {
    const m = Math.max(10, Math.ceil((maxRadius ?? maxDistance) / 10) * 10);
    return m;
  }, [maxRadius, maxDistance]);

  const angleTickFormatter = (deg: any) => `${deg}°`;

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-md shadow-sm overflow-hidden border border-gray-600">
          <button
            className={`px-3 py-2 text-sm font-medium ${mode === 'live' ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}`}
            onClick={() => setMode('live')}
          >
            Live Data
          </button>
          <button
            className={`px-3 py-2 text-sm font-medium ${mode === 'upload' ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}`}
            onClick={() => setMode('upload')}
          >
            Upload JSON
          </button>
        </div>

        {mode === 'upload' && (
          <>
            <button
              onClick={onUploadClick}
              className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-sm"
            >
              Choose File
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={onFileChange}
              className="hidden"
            />
          </>
        )}

        <button
          onClick={onResetBaseline}
          disabled={!current}
          className="px-3 py-2 bg-gray-700 hover:bg-gray-600 text-gray-200 rounded-md text-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Reset Baseline
        </button>

        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#10b981]"></span> Stable</span>
          <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#f59e0b]"></span> Minor</span>
          <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#ef4444]"></span> Major</span>
        </div>
      </div>

      {/* Status */}
      <div className="flex items-center justify-between bg-gray-800 border border-gray-700 rounded-lg p-3">
        <div className="text-sm text-gray-300">Average Δr</div>
        <div className="text-lg font-semibold text-gray-100">{avgDelta.toFixed(1)}</div>
        <div className="px-2 py-1 rounded-md text-xs font-semibold" style={{ background: status.color + '22', color: status.color }}>
          {status.label}
        </div>
      </div>

      {/* Chart */}
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-2" style={{ height: 380 }}>
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={rows} cx="50%" cy="50%" outerRadius="80%">
            <PolarGrid stroke="#374151" />
            <PolarAngleAxis dataKey="angle" tick={{ fill: '#9CA3AF', fontSize: 11 }} tickFormatter={angleTickFormatter} />
            <PolarRadiusAxis domain={[0, computedMax]} tick={{ fill: '#9CA3AF', fontSize: 11 }} />

            {/* Baseline */}
            <Radar name="Baseline" dataKey="baseline" stroke="#60a5fa" fill="#60a5fa" fillOpacity={0.15} />
            {/* Current polygon */}
            <Radar name="Current" dataKey="current" stroke="#9ca3af" fill="#9ca3af" fillOpacity={0.06} dot={<DotRenderer />} />

            <RechartsTooltip
              contentStyle={{ background: '#1F2937', border: '1px solid #374151', color: '#E5E7EB' }}
              formatter={(value: any, name: any, props: any) => {
                const p = props?.payload;
                if (!p) return [value, name];
                if (name === 'baseline') return [p.baseline?.toFixed?.(1) ?? p.baseline, 'Baseline'];
                if (name === 'current') return [p.current?.toFixed?.(1) ?? p.current, 'Current'];
                return [value, name];
              }}
              labelFormatter={(label: any) => `Angle: ${label}°`}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {/* Helper for expected JSON */}
      {mode === 'upload' && (
        <div className="text-xs text-gray-400">
          Example JSON:
          <pre className="mt-1 bg-gray-900 p-2 rounded border border-gray-700 overflow-auto">{`[
  { "angle": 0, "distance": 120 },
  { "angle": 1, "distance": 121 }
]`}</pre>
        </div>
      )}
    </div>
  );
};

export default UltrasonicRadarUI;
