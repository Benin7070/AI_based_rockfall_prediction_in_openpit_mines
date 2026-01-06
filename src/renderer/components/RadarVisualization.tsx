import React, { useMemo } from 'react';
import { RadarData } from '../../shared/types';

interface RadarVisualizationProps {
  data: RadarData;
}

export const RadarVisualization: React.FC<RadarVisualizationProps> = ({ data }) => {
  const { radar, rain, wifi_rssi } = data;

  // uptime display removed per UI request

  const getWifiSignalStrength = (rssi: number): { label: string; color: string } => {
    if (rssi >= -50) return { label: 'Excellent', color: 'text-green-400' };
    if (rssi >= -60) return { label: 'Good', color: 'text-green-400' };
    if (rssi >= -70) return { label: 'Fair', color: 'text-yellow-400' };
    return { label: 'Weak', color: 'text-red-400' };
  };

  const wifiSignal = getWifiSignalStrength(wifi_rssi);

  // Calculate radar sweep visualization
  const radarPoints = useMemo(() => {
    // Map angles 0..180 to semicircle: 0=left, 90=top, 180=right
    const maxDistance = 400; // cm
    return radar.distances
      .filter((d) => typeof d.angle === 'number' && typeof d.distance === 'number')
      .map(({ angle, distance }) => {
        const a = Math.max(0, Math.min(180, angle));
        const phi = Math.PI - (a * Math.PI) / 180; // convert to screen polar angle
        const normalized = Math.max(0, Math.min(1, distance / maxDistance));
        const r = normalized * 150;
        return {
          angle: a,
          distance,
          x: 200 + r * Math.cos(phi),
          y: 200 - r * Math.sin(phi),
        };
      });
  }, [radar.distances]);

  // Clamp angle 0..180 and compute sweep line endpoint on outer arc
  const clampedAngle = Math.max(0, Math.min(180, Number(radar.current_angle) || 0));
  const sweepPhi = Math.PI - (clampedAngle * Math.PI) / 180;
  const sweepX = 200 + 150 * Math.cos(sweepPhi);
  const sweepY = 200 - 150 * Math.sin(sweepPhi);

  // Current distance point placed along current angle at the measured radius
  const maxDistance = 400; // cm
  const currentRadius = typeof radar.current_distance === 'number'
    ? Math.max(0, Math.min(1, radar.current_distance / maxDistance)) * 150
    : null;
  const currentX = currentRadius !== null ? 200 + currentRadius * Math.cos(sweepPhi) : null;
  const currentY = currentRadius !== null ? 200 - currentRadius * Math.sin(sweepPhi) : null;

  return (
    <div className="space-y-4">
      {/* Radar Sweep Visualization */}
      <div className="bg-gray-700 rounded-lg p-4">
        <h3 className="text-lg font-semibold text-gray-300 mb-4">Radar Sweep (0–180°)</h3>

        <div className="flex flex-col lg:flex-row gap-4">
          {/* Radar Display */}
          <div className="flex-1 flex items-center justify-center">
            <svg
              width="400"
              height="250"
              viewBox="0 0 400 250"
              className="bg-gray-900 rounded-lg"
            >
              {/* Grid circles */}
              <circle cx="200" cy="200" r="50" fill="none" stroke="#374151" strokeWidth="1" />
              <circle cx="200" cy="200" r="100" fill="none" stroke="#374151" strokeWidth="1" />
              <circle cx="200" cy="200" r="150" fill="none" stroke="#374151" strokeWidth="1" />

              {/* Grid lines */}
              <line x1="200" y1="200" x2="200" y2="50" stroke="#374151" strokeWidth="1" />
              <line x1="200" y1="200" x2="50" y2="200" stroke="#374151" strokeWidth="1" />
              <line x1="200" y1="200" x2="350" y2="200" stroke="#374151" strokeWidth="1" />

              {/* Angle markers */}
              <text x="200" y="45" fill="#9CA3AF" fontSize="10" textAnchor="middle">
                90°
              </text>
              <text x="40" y="205" fill="#9CA3AF" fontSize="10" textAnchor="middle">
                0°
              </text>
              <text x="360" y="205" fill="#9CA3AF" fontSize="10" textAnchor="middle">
                180°
              </text>

              {/* Distance markers */}
              <text x="210" y="155" fill="#6B7280" fontSize="9">
                100cm
              </text>
              <text x="210" y="105" fill="#6B7280" fontSize="9">
                200cm
              </text>
              <text x="210" y="55" fill="#6B7280" fontSize="9">
                300cm
              </text>

              {/* Radar points */}
              {radarPoints.map((point, index) => (
                <circle
                  key={index}
                  cx={point.x}
                  cy={point.y}
                  r="3"
                  fill="#10B981"
                  opacity="0.7"
                />
              ))}

              {/* Current angle sweep line */}
              {radar.scanning && (
                <line
                  x1="200"
                  y1="200"
                  x2={sweepX}
                  y2={sweepY}
                  stroke="#3B82F6"
                  strokeWidth="2"
                  opacity="0.8"
                >
                  <animate
                    attributeName="opacity"
                    values="0.8;0.3;0.8"
                    dur="1s"
                    repeatCount="indefinite"
                  />
                </line>
              )}

              {/* Current distance indicator */}
              {currentRadius !== null && (
                <circle
                  cx={currentX as number}
                  cy={currentY as number}
                  r="5"
                  fill="#EF4444"
                  stroke="#FCA5A5"
                  strokeWidth="2"
                >
                  <animate
                    attributeName="r"
                    values="5;8;5"
                    dur="1s"
                    repeatCount="indefinite"
                  />
                </circle>
              )}

              {/* Center point */}
              <circle cx="200" cy="200" r="4" fill="#60A5FA" />
            </svg>
          </div>

          {/* Radar Info */}
          <div className="w-full lg:w-64 space-y-3">
            <div className="bg-gray-600 rounded p-3">
              <div className="text-xs text-gray-400 mb-1">Current Angle</div>
              <div className="text-3xl font-bold text-blue-400">
                {clampedAngle}°
              </div>
            </div>

            <div className="bg-gray-600 rounded p-3">
              <div className="text-xs text-gray-400 mb-1">Current Distance</div>
              <div className="text-3xl font-bold text-green-400">
                {radar.current_distance !== null ? `${radar.current_distance}` : '--'}
              </div>
              <div className="text-xs text-gray-500">cm</div>
            </div>

            <div className="bg-gray-600 rounded p-3">
              <div className="text-xs text-gray-400 mb-1">Scan Status</div>
              <div className="flex items-center gap-2">
                <div
                  className={`w-3 h-3 rounded-full ${
                    radar.scanning ? 'bg-green-400 animate-pulse' : 'bg-gray-500'
                  }`}
                />
                <span className="text-lg font-semibold">
                  {radar.scanning ? 'Scanning' : 'Idle'}
                </span>
              </div>
            </div>

            <div className="bg-gray-600 rounded p-3">
              <div className="text-xs text-gray-400 mb-1">Data Points</div>
              <div className="text-2xl font-bold text-purple-400">
                {radar.distances.length}
              </div>
              <div className="text-xs text-gray-500">measurements</div>
            </div>
          </div>
        </div>
      </div>

      {/* Rain Sensor and System Info (simplified) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Rain Status */}
        <div className="bg-gray-700 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-400">Rain Status</span>
            <span className={rain.connected ? 'text-green-400' : 'text-red-400'}>
              {rain.connected ? '●' : '○'}
            </span>
          </div>
          <div className="text-2xl font-bold text-blue-400 mb-1">{rain.status}</div>
          <div className="text-sm text-gray-500">{rain.wetness_percent.toFixed(1)}% wet</div>
          <div className="mt-2 bg-gray-600 rounded-full h-2 overflow-hidden">
            <div
              className="bg-blue-400 h-full transition-all duration-300"
              style={{ width: `${rain.wetness_percent}%` }}
            />
          </div>
        </div>

        {/* Removed Servo and Ultrasonic status blocks */}

        {/* WiFi Only */}
        <div className="bg-gray-700 rounded-lg p-4">
          <div className="text-sm text-gray-400 mb-2">System Info</div>
          <div className="space-y-2">
            <div>
              <div className="text-xs text-gray-500">WiFi Signal</div>
              <div className={`text-lg font-bold ${wifiSignal.color}`}>
                {wifi_rssi} dBm
              </div>
            </div>
            {/* Uptime removed */}
          </div>
        </div>
      </div>
    </div>
  );
};
