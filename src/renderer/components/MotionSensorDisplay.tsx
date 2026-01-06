import React, { useMemo } from 'react';
import { EnvironmentalData } from '../../shared/types';

interface MotionSensorDisplayProps {
  data: EnvironmentalData;
}

export const MotionSensorDisplay: React.FC<MotionSensorDisplayProps> = ({ data }) => {
  const { motion, status } = data;

  // Auto-detect units for accelerometer (g vs m/s²) and convert to m/s² for display
  const ACCEL_G = 9.80665;
  const { accelMps2, gyroMag, vibrationMps2 } = useMemo(() => {
    const [ax, ay, az] = motion.accelerometer.map((n) => Number(n));
    const mag = Math.sqrt(ax * ax + ay * ay + az * az);
    const isLikelyG = mag > 0.5 && mag < 2.5; // ~1g device, typical range
    const toMps2 = (v: number) => (isLikelyG ? v * ACCEL_G : v);
    const ax2 = toMps2(ax);
    const ay2 = toMps2(ay);
    const az2 = toMps2(az);
    const magMps2 = Math.sqrt(ax2 * ax2 + ay2 * ay2 + az2 * az2);
    const vib = Math.abs(magMps2 - ACCEL_G); // deviation from gravity

    const [gx, gy, gz] = motion.gyroscope.map((n) => Number(n));
    const gmag = Math.sqrt(gx * gx + gy * gy + gz * gz);

    return {
      accelMps2: [ax2, ay2, az2] as [number, number, number],
      gyroMag: gmag,
      vibrationMps2: vib,
    };
  }, [motion.accelerometer, motion.gyroscope]);

  const getVibrationLevel = (vibMps2: number): { label: string; color: string } => {
    // Thresholds on deviation from gravity (m/s²)
    if (vibMps2 < 0.5) return { label: 'Stable', color: 'text-green-400' };
    if (vibMps2 < 1.5) return { label: 'Minor', color: 'text-yellow-400' };
    if (vibMps2 < 3.0) return { label: 'Moderate', color: 'text-orange-400' };
    return { label: 'High', color: 'text-red-400' };
  };

  const vibrationLevel = getVibrationLevel(vibrationMps2);

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-gray-300 border-b border-gray-700 pb-2">
        Motion Sensors (MPU6500)
      </h3>

      {/* Accelerometer Section */}
      <div className="bg-gray-700 rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-md font-semibold text-gray-300">Accelerometer</h4>
          <span className={status.mpu_connected ? 'text-green-400' : 'text-red-400'}>
            {status.mpu_connected ? '●' : '○'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          {/* X-Axis */}
          <div className="bg-gray-600 rounded p-3">
            <div className="text-xs text-gray-400 mb-1">X-Axis</div>
            <div className="text-2xl font-bold text-red-400">
              {accelMps2[0].toFixed(3)}
            </div>
            <div className="text-xs text-gray-500">m/s²</div>
          </div>

          {/* Y-Axis */}
          <div className="bg-gray-600 rounded p-3">
            <div className="text-xs text-gray-400 mb-1">Y-Axis</div>
            <div className="text-2xl font-bold text-green-400">
              {accelMps2[1].toFixed(3)}
            </div>
            <div className="text-xs text-gray-500">m/s²</div>
          </div>

          {/* Z-Axis */}
          <div className="bg-gray-600 rounded p-3">
            <div className="text-xs text-gray-400 mb-1">Z-Axis</div>
            <div className="text-2xl font-bold text-blue-400">
              {accelMps2[2].toFixed(3)}
            </div>
            <div className="text-xs text-gray-500">m/s²</div>
          </div>

          {/* Vibration (|a|-g) */}
          <div className="bg-gray-600 rounded p-3">
            <div className="text-xs text-gray-400 mb-1">Vibration (|a|-g)</div>
            <div className={`text-2xl font-bold ${vibrationLevel.color}`}>
              {vibrationMps2.toFixed(3)}
            </div>
            <div className="text-xs text-gray-500">{vibrationLevel.label}</div>
          </div>
        </div>

        {/* Visual representation */}
        <div className="relative h-32 bg-gray-800 rounded-lg overflow-hidden">
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <div className="text-xs text-gray-500 mb-2">Vibration Level</div>
              <div className={`text-4xl font-bold ${vibrationLevel.color}`}>
                {vibrationLevel.label}
              </div>
            </div>
          </div>
          {/* Animated bars for each axis */}
          <div className="absolute bottom-0 left-0 right-0 flex gap-1 p-2">
            <div className="flex-1 bg-gray-700 rounded-t overflow-hidden">
              <div
                className="bg-red-400 transition-all duration-300"
                style={{
                  height: `${Math.min(Math.abs(accelMps2[0]) * 8, 100)}%`,
                }}
              />
            </div>
            <div className="flex-1 bg-gray-700 rounded-t overflow-hidden">
              <div
                className="bg-green-400 transition-all duration-300"
                style={{
                  height: `${Math.min(Math.abs(accelMps2[1]) * 8, 100)}%`,
                }}
              />
            </div>
            <div className="flex-1 bg-gray-700 rounded-t overflow-hidden">
              <div
                className="bg-blue-400 transition-all duration-300"
                style={{
                  height: `${Math.min(Math.abs(accelMps2[2]) * 8, 100)}%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Gyroscope Section */}
      <div className="bg-gray-700 rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-md font-semibold text-gray-300">Gyroscope</h4>
          <span className={status.mpu_connected ? 'text-green-400' : 'text-red-400'}>
            {status.mpu_connected ? '●' : '○'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {/* X-Axis */}
          <div className="bg-gray-600 rounded p-3">
            <div className="text-xs text-gray-400 mb-1">X-Axis (Roll)</div>
            <div className="text-2xl font-bold text-red-400">
              {motion.gyroscope[0].toFixed(2)}
            </div>
            <div className="text-xs text-gray-500">°/s</div>
          </div>

          {/* Y-Axis */}
          <div className="bg-gray-600 rounded p-3">
            <div className="text-xs text-gray-400 mb-1">Y-Axis (Pitch)</div>
            <div className="text-2xl font-bold text-green-400">
              {motion.gyroscope[1].toFixed(2)}
            </div>
            <div className="text-xs text-gray-500">°/s</div>
          </div>

          {/* Z-Axis */}
          <div className="bg-gray-600 rounded p-3">
            <div className="text-xs text-gray-400 mb-1">Z-Axis (Yaw)</div>
            <div className="text-2xl font-bold text-blue-400">
              {motion.gyroscope[2].toFixed(2)}
            </div>
            <div className="text-xs text-gray-500">°/s</div>
          </div>

          {/* Magnitude */}
          <div className="bg-gray-600 rounded p-3">
            <div className="text-xs text-gray-400 mb-1">Magnitude</div>
            <div className="text-2xl font-bold text-purple-400">
              {gyroMag.toFixed(2)}
            </div>
            <div className="text-xs text-gray-500">°/s</div>
          </div>
        </div>
      </div>
    </div>
  );
};
