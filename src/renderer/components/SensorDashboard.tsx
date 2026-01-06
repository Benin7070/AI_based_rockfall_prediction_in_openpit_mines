import React, { useMemo } from 'react';
import { useSensorDataStore } from '../stores/useSensorDataStore';
import { useSensorDeploymentsStore } from '../stores/useSensorDeploymentsStore';
import { EnvironmentalSensorDisplay } from './EnvironmentalSensorDisplay';
import { MotionSensorDisplay } from './MotionSensorDisplay';
import { UltrasonicRadarUI } from './UltrasonicRadarUI';
import { HistoricalTrendCharts } from './HistoricalTrendCharts';
import { ConnectionStatusIndicator } from './ConnectionStatusIndicator';
// Removed HistoricalTrendCharts per UI simplification request

interface SensorDashboardProps {
  zoneId: string;
}

export const SensorDashboard: React.FC<SensorDashboardProps> = ({ zoneId }) => {
  // no-op: remove unused destructured store functions to avoid TS errors
  const { getDeploymentsByZone, connectionStatuses } = useSensorDeploymentsStore();

  // Get all deployments for this zone
  const deployments = useMemo(() => getDeploymentsByZone(zoneId), [zoneId, getDeploymentsByZone]);

  // Separate environmental and radar deployments
  const environmentalDeployment = useMemo(
    () => deployments.find((d) => d.moduleType === 'environmental'),
    [deployments]
  );
  const radarDeployment = useMemo(
    () => deployments.find((d) => d.moduleType === 'radar'),
    [deployments]
  );

  // Get latest data for each module (reactive selectors)
  const environmentalModuleId = environmentalDeployment?.id;
  const radarModuleId = radarDeployment?.id;
  const environmentalData = useSensorDataStore((s) =>
    environmentalModuleId ? s.environmentalData.get(environmentalModuleId) : undefined
  );
  const radarData = useSensorDataStore((s) =>
    radarModuleId ? s.radarData.get(radarModuleId) : undefined
  );

  // Debug logging
  React.useEffect(() => {
    console.log('🔍 SensorDashboard render:', {
      zoneId,
      deployments: deployments.length,
      environmentalDeployment: environmentalDeployment?.id,
      radarDeployment: radarDeployment?.id,
      hasEnvironmentalData: !!environmentalData,
      hasRadarData: !!radarData,
      environmentalDataTimestamp: environmentalData?.timestamp,
      radarDataTimestamp: radarData?.timestamp
    });
  }, [zoneId, deployments.length, environmentalData, radarData]);

  // Historical charts: only for Environmental module per request
  const environmentalHistory = useSensorDataStore((s) =>
    environmentalModuleId ? s.historicalEnvironmental.get(environmentalModuleId) || [] : []
  );

  // Get connection statuses
  const environmentalStatus = environmentalDeployment
    ? connectionStatuses.get(environmentalDeployment.id)
    : undefined;
  const radarStatus = radarDeployment ? connectionStatuses.get(radarDeployment.id) : undefined;

  // Helper function to deploy real ESP32 module
  const deployRealESP32 = async () => {
    const { addDeployment, updateConnectionStatus } = useSensorDeploymentsStore.getState();
    
    // Deploy environmental module with real ESP32 IP
    const envDeployment = {
      id: `env_real_${zoneId}_${Date.now()}`,
      zoneId,
      moduleType: 'environmental' as const,
      ipAddress: '10.193.161.121:80', // Your real ESP32 IP
      status: 'active' as const,
      deployedAt: new Date(),
      lastSeen: new Date(),
      configuration: {
        pollingInterval: 1000,
        thresholds: {},
        calibration: { soilDry: 0, soilWet: 4095 }
      }
    };
    
    // Add deployment
    addDeployment(envDeployment);
    
    // Set initial connection status
    updateConnectionStatus(envDeployment.id, {
      moduleId: envDeployment.id,
      connected: true,
      status: 'connected',
      lastSeen: new Date(),
      latency: 100,
      errorCount: 0
    });
    
    console.log('✅ Real ESP32 module deployed:', envDeployment);
  };

  // Helper function to deploy test modules with mock server
  const deployTestModules = async () => {
    const { addDeployment, updateConnectionStatus } = useSensorDeploymentsStore.getState();
    
    // Deploy environmental module
    const envDeployment = {
      id: `env_${zoneId}_${Date.now()}`,
      zoneId,
      moduleType: 'environmental' as const,
      ipAddress: 'localhost:3001', // Use mock server
      status: 'active' as const,
      deployedAt: new Date(),
      lastSeen: new Date(),
      configuration: {
        pollingInterval: 2000,
        thresholds: {},
        calibration: { soilDry: 0, soilWet: 4095 }
      }
    };
    
    // Deploy radar module  
    const radarDeployment = {
      id: `radar_${zoneId}_${Date.now()}`,
      zoneId,
      moduleType: 'radar' as const,
      ipAddress: 'localhost:3001', // Use mock server
      status: 'active' as const,
      deployedAt: new Date(),
      lastSeen: new Date(),
      configuration: {
        pollingInterval: 2000,
        thresholds: {}
      }
    };
    
    // Add deployments
    addDeployment(envDeployment);
    addDeployment(radarDeployment);
    
    // Set initial connection status
    updateConnectionStatus(envDeployment.id, {
      moduleId: envDeployment.id,
      connected: true,
      status: 'connected',
      lastSeen: new Date(),
      latency: 100,
      errorCount: 0
    });
    
    updateConnectionStatus(radarDeployment.id, {
      moduleId: radarDeployment.id,
      connected: true,
      status: 'connected',
      lastSeen: new Date(),
      latency: 100,
      errorCount: 0
    });
    
    console.log('✅ Test modules deployed:', { envDeployment, radarDeployment });
  };

  if (deployments.length === 0) {
    return (
      <div className="flex items-center justify-center h-full bg-gray-800 rounded-lg">
        <div className="text-center text-gray-400">
          <div className="text-6xl mb-4">📡</div>
          <h3 className="text-xl font-semibold mb-2">No Sensors Deployed</h3>
          <p className="text-sm mb-4">Deploy sensors to this zone to start monitoring</p>
          <div className="space-y-2">
            <button
              onClick={deployRealESP32}
              className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors block mx-auto"
            >
              🔌 Deploy Real ESP32 (10.193.161.121:80)
            </button>
            <button
              onClick={deployTestModules}
              className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors block mx-auto"
            >
              🚀 Deploy Mock Modules
            </button>
          </div>
          <p className="text-xs mt-2 text-gray-500">Choose real ESP32 for actual sensor data</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-gray-900 p-4 space-y-4">
      {/* Environmental Module Section */}
      {environmentalDeployment && (
        <div className="bg-gray-800 rounded-lg p-4 shadow-lg">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <span className="text-2xl">🌡️</span>
              Environmental Module
            </h2>
            <ConnectionStatusIndicator
              status={environmentalStatus}
              moduleType="environmental"
              ipAddress={environmentalDeployment.ipAddress}
            />
          </div>

          {environmentalData ? (
            <div className="space-y-4">
              {/* Debug info */}
              <div className="bg-gray-700 rounded-lg p-3 text-xs text-gray-300">
                <div>Last Update: {new Date(environmentalData.timestamp).toLocaleTimeString()}</div>
                <div>Module ID: {environmentalDeployment.id}</div>
                <div>Temperature: {environmentalData.environmental.temperature_bmp}°C</div>
                <div>Pressure: {environmentalData.environmental.pressure} Pa</div>
                <div>Soil Moisture: {environmentalData.environmental.soil_moisture}</div>
              </div>
              <EnvironmentalSensorDisplay data={environmentalData} />
              <MotionSensorDisplay data={environmentalData} />

              {/* Historical Trends (Environmental only) */}
              <div className="bg-gray-700 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-gray-200 mb-3 flex items-center gap-2">
                  <span>📊</span>
                  Historical Trends
                </h3>
                <HistoricalTrendCharts
                  environmentalHistory={environmentalHistory}
                  radarHistory={[]}
                />
              </div>
            </div>
          ) : (
            <div className="text-center text-gray-400 py-8">
              <p>Waiting for sensor data...</p>
              <p className="text-sm mt-2">Deployment ID: {environmentalDeployment?.id}</p>
              <p className="text-sm">IP Address: {environmentalDeployment?.ipAddress}</p>
            </div>
          )}
        </div>
      )}

      {/* Radar Module Section */}
      {radarDeployment && (
        <div className="bg-gray-800 rounded-lg p-4 shadow-lg">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <span className="text-2xl">📡</span>
              Radar Module
            </h2>
            <ConnectionStatusIndicator
              status={radarStatus}
              moduleType="radar"
              ipAddress={radarDeployment.ipAddress}
            />
          </div>

          {radarData ? (
            <div className="space-y-4">
              {/* Debug info */}
              <div className="bg-gray-700 rounded-lg p-3 text-xs text-gray-300">
                <div>Last Update: {new Date(radarData.timestamp).toLocaleTimeString()}</div>
                <div>Module ID: {radarDeployment.id}</div>
                <div>Current Angle: {radarData.radar.current_angle}°</div>
                <div>Current Distance: {radarData.radar.current_distance} cm</div>
                <div>Rain Status: {radarData.rain.status}</div>
              </div>
              <UltrasonicRadarUI
                liveScan={{ distances: radarData.radar.distances }}
              />
            </div>
          ) : (
            <div className="text-center text-gray-400 py-8">
              <p>Waiting for radar data...</p>
              <p className="text-sm mt-2">Deployment ID: {radarDeployment?.id}</p>
              <p className="text-sm">IP Address: {radarDeployment?.ipAddress}</p>
            </div>
          )}
        </div>
      )}

      {/* Historical Trends removed */}
    </div>
  );
};
