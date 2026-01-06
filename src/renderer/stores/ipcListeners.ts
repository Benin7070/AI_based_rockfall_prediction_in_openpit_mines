/**
 * IPC Event Listeners for Zustand Stores
 * 
 * This module sets up listeners for IPC events from the main process
 * and updates the appropriate Zustand stores when events are received.
 */

import { useZonesStore } from './useZonesStore';
import { useSensorDeploymentsStore } from './useSensorDeploymentsStore';
import { useSensorDataStore } from './useSensorDataStore';
import { usePredictionsStore } from './usePredictionsStore';
import {
  EnvironmentalData,
  RadarData,
  RockfallPrediction,
  Alert,
  ConnectionStatus,
} from '../../shared/types';

// Store cleanup functions for event listeners
let cleanupFunctions: Array<() => void> = [];
// Track consecutive failures per module in browser mode to avoid status flapping
const browserFailureCounts = new Map<string, number>();

/**
 * Initialize all IPC event listeners
 * Should be called once when the application starts
 */
export function initializeIPCListeners() {
  // Check if window.electronAPI is available (do not return; allow browser fallbacks below)
  const electronAvailable = !!(window as any).electronAPI;
  if (!electronAvailable) {
    console.warn('Electron API not available. Initializing browser-mode fallbacks...');
  }

  // Clean up any existing listeners first
  cleanupIPCListeners();

  // Zone risk updates
  try {
    const unsubscribeZoneRisk = window.electronAPI.onZoneRiskUpdated((zoneId: string, riskData: any) => {
      const { updateZone } = useZonesStore.getState();
      updateZone(zoneId, {
        riskLevel: riskData.riskLevel,
        riskScore: riskData.riskScore,
        lastUpdated: new Date(),
      });
    }) as unknown as () => void;
    cleanupFunctions.push(unsubscribeZoneRisk);
  } catch (e) {
    console.warn('Failed to subscribe to zone-risk-updated events');
  }

  // Sensor data received
  try {
    const unsubscribeSensorData = window.electronAPI.onSensorDataReceived((moduleId: string, data: any) => {
      const { updateEnvironmentalData, updateRadarData } = useSensorDataStore.getState();
      
      if (data.module === 'environmental') {
        updateEnvironmentalData(moduleId, data as EnvironmentalData);
      } else if (data.module === 'radar') {
        updateRadarData(moduleId, data as RadarData);
      }
    }) as unknown as () => void;
    cleanupFunctions.push(unsubscribeSensorData);
  } catch (e) {
    console.warn('Failed to subscribe to sensor-data-received events');
    
    // Browser mode fallback - start polling for sensor data
    if (!(window as any).electronAPI) {
      console.log('Starting browser mode sensor data polling...');
      startBrowserSensorPolling();
    }
  }

  // Note: Mock fallback removed for real ESP32-only operation

  // Browser mode sensor data polling
  function startBrowserSensorPolling() {
    console.log('🔄 Browser mode sensor polling initialized');
    
    const pollInterval = setInterval(async () => {
      try {
        const { deployments } = useSensorDeploymentsStore.getState();
        const { updateEnvironmentalData, updateRadarData } = useSensorDataStore.getState();
        
        console.log(`📊 [${new Date().toLocaleTimeString()}] Polling ${deployments.length} deployed modules...`);
        
        if (deployments.length === 0) {
          console.log('⚠️ No deployments found for polling');
          return;
        }
        
        // Debug: Show all deployments
        deployments.forEach(dep => {
          console.log(`   📋 Module: ${dep.id} (${dep.moduleType}) at ${dep.ipAddress} - Status: ${dep.status}`);
        });
        
        for (const deployment of deployments) {
          try {
            console.log(`📡 Polling module ${deployment.id} (${deployment.moduleType}) at ${deployment.ipAddress}`);
            
            // Try real ESP32 first, fallback to mock server
            let moduleUrl = deployment.ipAddress;
            let fullUrl;
            
            // Check if it's a localhost/mock deployment
            if (moduleUrl.includes('localhost') || moduleUrl.includes('127.0.0.1') || moduleUrl.includes('3001')) {
              // Use mock server directly
              const endpoint = deployment.moduleType === 'radar' ? '/api/radar' : '/api/data';
              fullUrl = `http://localhost:3001${endpoint}`;
            } else {
              // Real ESP32 base URL
              if (!moduleUrl.startsWith('http')) {
                moduleUrl = `http://${moduleUrl}`;
              }
              fullUrl = `${moduleUrl}`; // base; endpoint will be chosen below
            }
            
            console.log(`🔄 Fetching from ${deployment.ipAddress.includes('localhost') ? 'Mock Server' : 'ESP32'}: ${fullUrl}`);

            // In browser mode, use proxy for non-local addresses to avoid CORS
            let rawData: any | null = null;
            if (!(window as any).electronAPI && !(moduleUrl.includes('localhost') || moduleUrl.includes('127.0.0.1') || moduleUrl.includes('3001'))) {
              try {
                console.log(`🛡️ Using Browser API proxy for ${deployment.ipAddress}`);
                const proxyRes = await fetch('http://localhost:3001/api/modules/fetch-data', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ address: deployment.ipAddress, type: deployment.moduleType }) as any,
                  signal: AbortSignal.timeout(2000)
                });
                const proxyJson = await proxyRes.json();
                if (proxyRes.ok && proxyJson?.success) {
                  rawData = proxyJson.data;
                  console.log(`📡 Proxy response OK for ${deployment.id}:`, { triedUrl: proxyJson.triedUrl, status: proxyJson.status });
                } else {
                  console.warn(`⚠️ Proxy fetch failed for ${deployment.id}:`, proxyJson?.error || proxyRes.status);
                }
              } catch (proxyErr) {
                console.warn(`⚠️ Proxy error for ${deployment.id}:`, proxyErr);
              }
            }

            // Direct fetch when local or if proxy did not return data
            if (!rawData) {
              if (fullUrl.startsWith('http://localhost:3001')) {
                // Already the mock base; we won't fetch here because proxy path is for real device
              } else {
                const endpointsToTry = deployment.moduleType === 'radar'
                  ? ['/api/data', '/api/system', '/api/radar', '/data']
                  : ['/api/data', '/api/system', '/data'];
                for (const ep of endpointsToTry) {
                  const url = `${moduleUrl}${ep}`;
                  try {
                    console.log(`🔁 Direct fetch attempt: ${url}`);
                    const res = await fetch(url, {
                      method: 'GET',
                      headers: { 'Accept': 'application/json' },
                      signal: AbortSignal.timeout(2000)
                    });
                    console.log(`📡 Response from ${url}: ${res.status}`);
                    if (res.ok) {
                      rawData = await res.json();
                      break;
                    }
                  } catch (e) {
                    // ignore and try next
                  }
                }
              }
            }

            if (!rawData) {
              // Increment failure count and only mark error after threshold
              const failures = (browserFailureCounts.get(deployment.id) || 0) + 1;
              browserFailureCounts.set(deployment.id, failures);
              if (failures >= 3) {
                const { updateConnectionStatus, updateDeployment } = useSensorDeploymentsStore.getState();
                updateConnectionStatus(deployment.id, {
                  moduleId: deployment.id,
                  connected: false,
                  status: 'error',
                  lastSeen: new Date(),
                  latency: 0,
                  errorCount: failures
                });
                updateDeployment(deployment.id, { status: 'error', lastSeen: new Date() });
              } else {
                console.warn(`Transient fetch failure for ${deployment.id} (attempt ${failures}/3)`);
              }
              continue;
            } else {
              console.log(`📊 Raw ESP32 data for ${deployment.id} from ${deployment.ipAddress}:`, rawData);
              console.log(`📊 Data type: ${typeof rawData}, Keys:`, Object.keys(rawData || {}));
              
              if (deployment.moduleType === 'environmental') {
                const sensorData: EnvironmentalData = {
                  module: 'environmental',
                  timestamp: Date.now(),
                  environmental: {
                    temperature_bmp: (rawData.environmental?.temperature_bmp ?? rawData.temperature ?? 25),
                    temperature_mpu: (rawData.environmental?.temperature_mpu ?? rawData.temperature ?? 25),
                    pressure: (() => {
                      const p = (rawData.environmental?.pressure ?? rawData.pressure ?? 1013.25);
                      const num = Number(p);
                      return num < 2000 ? Math.round(num * 100) : num;
                    })(),
                    soil_moisture: (rawData.environmental?.soil_moisture ?? rawData.soilMoisture ?? rawData.soil_moisture ?? 0)
                  },
                  motion: {
                    accelerometer: (() => {
                      if (Array.isArray(rawData.motion?.accelerometer) && rawData.motion?.accelerometer.length === 3) {
                        return [
                          Number(rawData.motion.accelerometer[0] ?? 0),
                          Number(rawData.motion.accelerometer[1] ?? 0),
                          Number(rawData.motion.accelerometer[2] ?? 9.8)
                        ] as [number, number, number];
                      }
                      if (rawData.accelerometer && typeof rawData.accelerometer === 'object') {
                        return [
                          Number(rawData.accelerometer.x ?? 0),
                          Number(rawData.accelerometer.y ?? 0),
                          Number(rawData.accelerometer.z ?? 9.8)
                        ] as [number, number, number];
                      }
                      return [0, 0, 9.8] as [number, number, number];
                    })(),
                    gyroscope: (() => {
                      if (Array.isArray(rawData.motion?.gyroscope) && rawData.motion?.gyroscope.length === 3) {
                        return [
                          Number(rawData.motion.gyroscope[0] ?? 0),
                          Number(rawData.motion.gyroscope[1] ?? 0),
                          Number(rawData.motion.gyroscope[2] ?? 0)
                        ] as [number, number, number];
                      }
                      if (rawData.gyroscope && typeof rawData.gyroscope === 'object') {
                        return [
                          Number(rawData.gyroscope.x ?? 0),
                          Number(rawData.gyroscope.y ?? 0),
                          Number(rawData.gyroscope.z ?? 0)
                        ] as [number, number, number];
                      }
                      return [0, 0, 0] as [number, number, number];
                    })()
                  },
                  status: {
                    bmp_connected: rawData.status?.bmp_connected !== false,
                    mpu_connected: rawData.status?.mpu_connected !== false
                  },
                  wifi_rssi: rawData.wifi_rssi || -50,
                  uptime: rawData.uptime || 0
                };

                updateEnvironmentalData(deployment.id, sensorData);
                console.log(`✅ Applied environmental data for ${deployment.id}:`, {
                  ts: sensorData.timestamp,
                  accel: sensorData.motion.accelerometer,
                  gyro: sensorData.motion.gyroscope,
                  temp_bmp: sensorData.environmental.temperature_bmp,
                  pressure: sensorData.environmental.pressure,
                  soil: sensorData.environmental.soil_moisture
                });
                // Reset failure count on success
                browserFailureCounts.set(deployment.id, 0);
                const { updateConnectionStatus, updateDeployment } = useSensorDeploymentsStore.getState();
                updateConnectionStatus(deployment.id, {
                  moduleId: deployment.id,
                  connected: true,
                  status: 'connected',
                  lastSeen: new Date(),
                  latency: 100,
                  errorCount: 0
                });
                updateDeployment(deployment.id, { status: 'active', lastSeen: new Date() });

              } else if (deployment.moduleType === 'radar') {
                const rd = rawData?.radar || {};
                const distancesArr = Array.isArray(rd.distances)
                  ? rd.distances.map((d: any) => ({ angle: Number(d.angle), distance: Number(d.distance) }))
                  : (typeof rd.angle === 'number' && typeof rd.distance === 'number')
                    ? [{ angle: Number(rd.angle), distance: Number(rd.distance) }]
                    : [];
                const angleVal = Number(rd.current_angle ?? rd.angle ?? 0);
                const currentDist = typeof rd.current_distance === 'number'
                  ? Number(rd.current_distance)
                  : (() => {
                      const match = distancesArr.find((d: { angle: number; distance: number }) => d.angle === angleVal);
                      if (match) return match.distance;
                      return distancesArr.length ? distancesArr[0].distance : null;
                    })();

                const sensorData: RadarData = {
                  module: 'radar',
                  timestamp: Date.now(),
                  radar: {
                    current_angle: angleVal,
                    current_distance: currentDist,
                    distances: distancesArr,
                    scanning: Boolean(rd.scanning),
                    servo_connected: rd.servo_connected !== false,
                    ultrasonic_connected: rd.ultrasonic_connected !== false
                  },
                  rain: {
                    raw_value: Number(rawData?.rain?.raw_value ?? 0),
                    wetness_percent: Number(rawData?.rain?.wetness_percent ?? 0),
                    status: (rawData?.rain?.status ?? 'DRY') as any,
                    connected: rawData?.rain?.connected !== false
                  },
                  wifi_rssi: Number(rawData?.wifi_rssi ?? rawData?.wifiRSSI ?? -50),
                  uptime: Number(rawData?.uptime ?? 0)
                };

                updateRadarData(deployment.id, sensorData);
                // Reset failure count on success
                browserFailureCounts.set(deployment.id, 0);
                const { updateConnectionStatus, updateDeployment } = useSensorDeploymentsStore.getState();
                updateConnectionStatus(deployment.id, {
                  moduleId: deployment.id,
                  connected: true,
                  status: 'connected',
                  lastSeen: new Date(),
                  latency: 100,
                  errorCount: 0
                });
                updateDeployment(deployment.id, { status: 'active', lastSeen: new Date() });
              }
            }

            
          } catch (moduleError) {
            console.warn(`⚠️ ESP32 connection failed for ${deployment.ipAddress}:`, moduleError);
            const failures = (browserFailureCounts.get(deployment.id) || 0) + 1;
            browserFailureCounts.set(deployment.id, failures);
            if (failures >= 3) {
              const { updateConnectionStatus, updateDeployment } = useSensorDeploymentsStore.getState();
              updateConnectionStatus(deployment.id, {
                moduleId: deployment.id,
                connected: false,
                status: 'error',
                lastSeen: new Date(),
                latency: 0,
                errorCount: failures
              });
              updateDeployment(deployment.id, { status: 'error', lastSeen: new Date() });
            } else {
              console.warn(`Transient error for ${deployment.id} (attempt ${failures}/3)`);
            }
          }
        }
      } catch (error) {
        console.error('Browser sensor polling error:', error);
      }
    }, 1000); // Poll every 1 second for faster updates
    
    // Add cleanup function
    cleanupFunctions.push(() => {
      clearInterval(pollInterval);
      console.log('Stopped browser mode sensor data polling');
    });
  }

  // Prediction generated
  try {
    const unsubscribePrediction = window.electronAPI.onPredictionGenerated((prediction: RockfallPrediction) => {
      const { addPrediction } = usePredictionsStore.getState();
      
      // Convert date strings to Date objects if needed
      const processedPrediction = {
        ...prediction,
        predictedDate: new Date(prediction.predictedDate),
        confidenceInterval: {
          lower: new Date(prediction.confidenceInterval.lower),
          upper: new Date(prediction.confidenceInterval.upper),
        },
        createdAt: new Date(prediction.createdAt),
      };
      
      addPrediction(processedPrediction);
    }) as unknown as () => void;
    cleanupFunctions.push(unsubscribePrediction);
  } catch (e) {
    console.warn('Failed to subscribe to prediction-generated events');
  }

  // Connection status changed
  try {
    const unsubscribeConnectionStatus = window.electronAPI.onConnectionStatusChanged((moduleId: string, status: ConnectionStatus) => {
      const { updateConnectionStatus, updateDeployment } = useSensorDeploymentsStore.getState();
      
      // Convert date strings to Date objects if needed
      const processedStatus = {
        ...status,
        lastSeen: new Date(status.lastSeen),
      };
      
      updateConnectionStatus(moduleId, processedStatus);
      
      // Update deployment status based on connection status
      const deploymentStatus = status.connected ? 'active' : 
                              status.status === 'error' ? 'error' : 'inactive';
      updateDeployment(moduleId, { 
        status: deploymentStatus,
        lastSeen: processedStatus.lastSeen,
      });
    }) as unknown as () => void;
    cleanupFunctions.push(unsubscribeConnectionStatus);
  } catch (e) {
    console.warn('Failed to subscribe to connection-status-changed events');
  }

  // Alert triggered
  try {
    const unsubscribeAlert = window.electronAPI.onAlertTriggered((alert: Alert) => {
      const { addAlert } = usePredictionsStore.getState();
      
      // Convert date strings to Date objects if needed
      const processedAlert = {
        ...alert,
        timestamp: new Date(alert.timestamp),
      };
      
      addAlert(processedAlert);
    }) as unknown as () => void;
    cleanupFunctions.push(unsubscribeAlert);
  } catch (e) {
    console.warn('Failed to subscribe to alert-triggered events');
  }

  // Alert acknowledged
  try {
    const unsubscribeAlertAck = window.electronAPI.onAlertAcknowledged((alertId: string) => {
      const { acknowledgeAlert } = usePredictionsStore.getState();
      acknowledgeAlert(alertId);
    }) as unknown as () => void;
    cleanupFunctions.push(unsubscribeAlertAck);
  } catch (e) {
    console.warn('Failed to subscribe to alert-acknowledged events');
  }

  console.log('IPC listeners initialized successfully');
}

/**
 * Clean up IPC event listeners
 * Should be called when the application is unmounting
 */
export function cleanupIPCListeners() {
  cleanupFunctions.forEach((cleanup) => cleanup());
  cleanupFunctions = [];
  console.log('IPC listeners cleaned up');
}
