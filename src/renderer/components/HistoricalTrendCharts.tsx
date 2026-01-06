import React, { useMemo, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { EnvironmentalData, RadarData } from '../../shared/types';

interface HistoricalTrendChartsProps {
  environmentalHistory: EnvironmentalData[];
  radarHistory: RadarData[];
}

type ChartType =
  | 'temperature'
  | 'pressure'
  | 'moisture'
  | 'accelerometer'
  | 'gyroscope'
  | 'radar';

export const HistoricalTrendCharts: React.FC<HistoricalTrendChartsProps> = ({
  environmentalHistory,
  radarHistory,
}) => {
  const [selectedChart, setSelectedChart] = useState<ChartType>('temperature');

  // Format timestamp for display
  const formatTime = (timestamp: number): string => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  // Prepare temperature data
  const temperatureData = useMemo(() => {
    return environmentalHistory.slice(-50).map((data) => ({
      time: formatTime(data.timestamp),
      timestamp: data.timestamp,
      BMP280: data.environmental.temperature_bmp,
      MPU6500: data.environmental.temperature_mpu,
    }));
  }, [environmentalHistory]);

  // Prepare pressure data
  const pressureData = useMemo(() => {
    return environmentalHistory.slice(-50).map((data) => ({
      time: formatTime(data.timestamp),
      timestamp: data.timestamp,
      pressure: data.environmental.pressure / 100, // Convert to hPa
    }));
  }, [environmentalHistory]);

  // Prepare moisture data
  const moistureData = useMemo(() => {
    return environmentalHistory.slice(-50).map((data) => ({
      time: formatTime(data.timestamp),
      timestamp: data.timestamp,
      moisture: data.environmental.soil_moisture,
    }));
  }, [environmentalHistory]);

  // Prepare accelerometer data
  const accelerometerData = useMemo(() => {
    return environmentalHistory.slice(-50).map((data) => ({
      time: formatTime(data.timestamp),
      timestamp: data.timestamp,
      X: data.motion.accelerometer[0],
      Y: data.motion.accelerometer[1],
      Z: data.motion.accelerometer[2],
      magnitude: Math.sqrt(
        data.motion.accelerometer[0] ** 2 +
          data.motion.accelerometer[1] ** 2 +
          data.motion.accelerometer[2] ** 2
      ),
    }));
  }, [environmentalHistory]);

  // Prepare gyroscope data
  const gyroscopeData = useMemo(() => {
    return environmentalHistory.slice(-50).map((data) => ({
      time: formatTime(data.timestamp),
      timestamp: data.timestamp,
      X: data.motion.gyroscope[0],
      Y: data.motion.gyroscope[1],
      Z: data.motion.gyroscope[2],
    }));
  }, [environmentalHistory]);

  // Prepare radar data (average distance per sweep)
  const radarDistanceData = useMemo(() => {
    return radarHistory.slice(-50).map((data) => {
      const validDistances = data.radar.distances
        .map((d) => d.distance)
        .filter((d) => d > 0 && d < 400);
      const avgDistance =
        validDistances.length > 0
          ? validDistances.reduce((a, b) => a + b, 0) / validDistances.length
          : 0;

      return {
        time: formatTime(data.timestamp),
        timestamp: data.timestamp,
        avgDistance: avgDistance,
        currentDistance: data.radar.current_distance || 0,
        rainPercent: data.rain.wetness_percent,
      };
    });
  }, [radarHistory]);

  const chartButtons: { type: ChartType; label: string; available: boolean }[] = [
    { type: 'temperature', label: 'Temperature', available: environmentalHistory.length > 0 },
    { type: 'pressure', label: 'Pressure', available: environmentalHistory.length > 0 },
    { type: 'moisture', label: 'Soil Moisture', available: environmentalHistory.length > 0 },
    { type: 'accelerometer', label: 'Accelerometer', available: environmentalHistory.length > 0 },
    { type: 'gyroscope', label: 'Gyroscope', available: environmentalHistory.length > 0 },
    { type: 'radar', label: 'Radar Distance', available: radarHistory.length > 0 },
  ];

  const renderChart = () => {
    switch (selectedChart) {
      case 'temperature':
        return (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={temperatureData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="time" stroke="#9CA3AF" fontSize={12} />
              <YAxis stroke="#9CA3AF" fontSize={12} label={{ value: '°C', angle: -90 }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151' }}
                labelStyle={{ color: '#F3F4F6' }}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="BMP280"
                stroke="#3B82F6"
                strokeWidth={2}
                dot={false}
                name="BMP280"
              />
              <Line
                type="monotone"
                dataKey="MPU6500"
                stroke="#10B981"
                strokeWidth={2}
                dot={false}
                name="MPU6500"
              />
            </LineChart>
          </ResponsiveContainer>
        );

      case 'pressure':
        return (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={pressureData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="time" stroke="#9CA3AF" fontSize={12} />
              <YAxis stroke="#9CA3AF" fontSize={12} label={{ value: 'hPa', angle: -90 }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151' }}
                labelStyle={{ color: '#F3F4F6' }}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="pressure"
                stroke="#A855F7"
                strokeWidth={2}
                dot={false}
                name="Pressure"
              />
            </LineChart>
          </ResponsiveContainer>
        );

      case 'moisture':
        return (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={moistureData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="time" stroke="#9CA3AF" fontSize={12} />
              <YAxis stroke="#9CA3AF" fontSize={12} label={{ value: 'ADC', angle: -90 }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151' }}
                labelStyle={{ color: '#F3F4F6' }}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="moisture"
                stroke="#10B981"
                strokeWidth={2}
                dot={false}
                name="Soil Moisture"
              />
            </LineChart>
          </ResponsiveContainer>
        );

      case 'accelerometer':
        return (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={accelerometerData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="time" stroke="#9CA3AF" fontSize={12} />
              <YAxis stroke="#9CA3AF" fontSize={12} label={{ value: 'm/s²', angle: -90 }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151' }}
                labelStyle={{ color: '#F3F4F6' }}
              />
              <Legend />
              <Line type="monotone" dataKey="X" stroke="#EF4444" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="Y" stroke="#10B981" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="Z" stroke="#3B82F6" strokeWidth={2} dot={false} />
              <Line
                type="monotone"
                dataKey="magnitude"
                stroke="#F59E0B"
                strokeWidth={2}
                dot={false}
                name="Magnitude"
              />
            </LineChart>
          </ResponsiveContainer>
        );

      case 'gyroscope':
        return (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={gyroscopeData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="time" stroke="#9CA3AF" fontSize={12} />
              <YAxis stroke="#9CA3AF" fontSize={12} label={{ value: '°/s', angle: -90 }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151' }}
                labelStyle={{ color: '#F3F4F6' }}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="X"
                stroke="#EF4444"
                strokeWidth={2}
                dot={false}
                name="Roll"
              />
              <Line
                type="monotone"
                dataKey="Y"
                stroke="#10B981"
                strokeWidth={2}
                dot={false}
                name="Pitch"
              />
              <Line
                type="monotone"
                dataKey="Z"
                stroke="#3B82F6"
                strokeWidth={2}
                dot={false}
                name="Yaw"
              />
            </LineChart>
          </ResponsiveContainer>
        );

      case 'radar':
        return (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={radarDistanceData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="time" stroke="#9CA3AF" fontSize={12} />
              <YAxis stroke="#9CA3AF" fontSize={12} label={{ value: 'cm', angle: -90 }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151' }}
                labelStyle={{ color: '#F3F4F6' }}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="avgDistance"
                stroke="#10B981"
                strokeWidth={2}
                dot={false}
                name="Avg Distance"
              />
              <Line
                type="monotone"
                dataKey="currentDistance"
                stroke="#3B82F6"
                strokeWidth={2}
                dot={false}
                name="Current Distance"
              />
            </LineChart>
          </ResponsiveContainer>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-4">
      {/* Chart Selection Buttons */}
      <div className="flex flex-wrap gap-2">
        {chartButtons.map((button) => (
          <button
            key={button.type}
            onClick={() => button.available && setSelectedChart(button.type)}
            disabled={!button.available}
            className={`px-4 py-2 rounded-lg font-semibold text-sm transition-colors ${
              selectedChart === button.type
                ? 'bg-blue-600 text-white'
                : button.available
                ? 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                : 'bg-gray-800 text-gray-600 cursor-not-allowed'
            }`}
          >
            {button.label}
          </button>
        ))}
      </div>

      {/* Chart Display */}
      <div className="bg-gray-700 rounded-lg p-4">
        {renderChart()}
        <div className="text-xs text-gray-400 text-center mt-2">
          Showing last {selectedChart === 'radar' ? radarHistory.slice(-50).length : environmentalHistory.slice(-50).length} readings
        </div>
      </div>
    </div>
  );
};
