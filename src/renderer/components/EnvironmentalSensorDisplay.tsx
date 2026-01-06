import React from 'react';
import { EnvironmentalData } from '../../shared/types';

interface EnvironmentalSensorDisplayProps {
  data: EnvironmentalData;
}

export const EnvironmentalSensorDisplay: React.FC<EnvironmentalSensorDisplayProps> = ({ data }) => {
  const { environmental, status, wifi_rssi } = data;

  const getWifiSignalStrength = (rssi: number): { label: string; color: string } => {
    if (rssi >= -50) return { label: 'Excellent', color: 'text-green-400' };
    if (rssi >= -60) return { label: 'Good', color: 'text-green-400' };
    if (rssi >= -70) return { label: 'Fair', color: 'text-yellow-400' };
    return { label: 'Weak', color: 'text-red-400' };
  };

  const wifiSignal = getWifiSignalStrength(wifi_rssi);

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-gray-300 border-b border-gray-700 pb-2">
        Environmental Sensors
      </h3>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Temperature */}
        <div className="bg-gray-700 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-400">Temperature</span>
            <span className={status.mpu_connected ? 'text-green-400' : 'text-red-400'}>
              {status.mpu_connected ? '●' : '○'}
            </span>
          </div>
          <div className="text-3xl font-bold text-blue-400">
            {environmental.temperature_mpu.toFixed(1)}°C
          </div>
          <div className="text-xs text-gray-500 mt-1">Motion sensor</div>
        </div>

        {/* Atmospheric Pressure */}
        <div className="bg-gray-700 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-400">Pressure</span>
            <span className={status.bmp_connected ? 'text-green-400' : 'text-red-400'}>
              {status.bmp_connected ? '●' : '○'}
            </span>
          </div>
          <div className="text-3xl font-bold text-purple-400">
            {(environmental.pressure / 100).toFixed(1)}
          </div>
          <div className="text-xs text-gray-500 mt-1">hPa (hectopascals)</div>
        </div>

        {/* Soil Moisture */}
        <div className="bg-gray-700 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-400">Soil Moisture</span>
            <span className="text-green-400">●</span>
          </div>
          <div className="text-3xl font-bold text-green-400">
            {environmental.soil_moisture}
          </div>
          <div className="text-xs text-gray-500 mt-1">Raw ADC value (0-4095)</div>
          <div className="mt-2 bg-gray-600 rounded-full h-2 overflow-hidden">
            <div
              className="bg-green-400 h-full transition-all duration-300"
              style={{ width: `${(environmental.soil_moisture / 4095) * 100}%` }}
            />
          </div>
        </div>

        {/* WiFi Signal */}
        <div className="bg-gray-700 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-400">WiFi Signal</span>
            <span className="text-green-400">●</span>
          </div>
          <div className={`text-3xl font-bold ${wifiSignal.color}`}>
            {wifi_rssi} dBm
          </div>
          <div className="text-xs text-gray-500 mt-1">{wifiSignal.label}</div>
        </div>

      </div>
    </div>
  );
};
