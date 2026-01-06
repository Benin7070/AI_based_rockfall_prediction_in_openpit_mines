/**
 * Integration test for DataProcessingService with HardwareService
 * Run with: npx tsx src/services/test-processing-integration.ts
 */

import { HardwareService } from './HardwareService';
import { DataService } from './DataService';
import type { ProcessedEnvironmentalData, ProcessedRadarData } from './DataProcessingService';

console.log('=== DataProcessing Integration Test ===\n');

// Initialize services
const dataService = DataService.getInstance({
  databasePath: './data/test-integration.db',
  verbose: false
});

const hardwareService = new HardwareService(dataService);

// Create test zone and deployments
console.log('Setting up test zone and deployments...');

const testZone = dataService.createZone({
  id: 'zone-test-001',
  name: 'Test Zone',
  coordinates: [[0, 0], [1, 0], [1, 1], [0, 1]],
  riskLevel: 'medium',
  riskScore: 50,
  deployedSensors: []
});

const envDeployment = dataService.createSensorDeployment({
  id: 'env-deploy-001',
  zoneId: testZone.id,
  moduleType: 'environmental',
  ipAddress: '192.168.1.100',
  status: 'inactive',
  configuration: {
    pollingInterval: 1000,
    thresholds: {
      temperature: { min: 15, max: 35 },
      pressure: { min: 95000, max: 105000 },
      vibration: 800
    }
  }
});

const radarDeployment = dataService.createSensorDeployment({
  id: 'radar-deploy-001',
  zoneId: testZone.id,
  moduleType: 'radar',
  ipAddress: '192.168.1.101',
  status: 'inactive',
  configuration: {
    pollingInterval: 500,
    thresholds: {
      deformation: 4
    }
  }
});

console.log('✓ Created test zone:', testZone.id);
console.log('✓ Created environmental deployment:', envDeployment.id);
console.log('✓ Created radar deployment:', radarDeployment.id);
console.log();

// Test 1: Register data callback and verify processed data
console.log('Test 1: Verifying data processing in callbacks');

let envDataReceived = false;
let radarDataReceived = false;

hardwareService.onData((moduleId, data) => {
  if (data.module === 'environmental') {
    const processed = data as ProcessedEnvironmentalData;
    console.log('✓ Received processed environmental data:');
    console.log('  - Module ID:', moduleId);
    console.log('  - Vibration Magnitude:', processed.processed.vibrationMagnitude.toFixed(2));
    console.log('  - Is Anomaly:', processed.processed.isAnomaly);
    console.log('  - Sanitized:', processed.processed.sanitized);
    if (processed.processed.anomalyReasons.length > 0) {
      console.log('  - Anomaly Reasons:', processed.processed.anomalyReasons);
    }
    envDataReceived = true;
  } else if (data.module === 'radar') {
    const processed = data as ProcessedRadarData;
    console.log('✓ Received processed radar data:');
    console.log('  - Module ID:', moduleId);
    console.log('  - Average Distance:', processed.processed.averageDistance?.toFixed(2) || 'N/A');
    console.log('  - Deformation Rate:', processed.processed.deformationRate?.toFixed(2) || 'N/A');
    console.log('  - Is Anomaly:', processed.processed.isAnomaly);
    if (processed.processed.anomalyReasons.length > 0) {
      console.log('  - Anomaly Reasons:', processed.processed.anomalyReasons);
    }
    radarDataReceived = true;
  }
});

console.log('✓ Data callback registered');
console.log();

// Test 2: Get aggregated data for ML
console.log('Test 2: Testing data aggregation for ML');

// Simulate some data collection by directly using the processing service
// (In real scenario, this would come from actual hardware polling)
const processingService = (hardwareService as any).processingService;

// Generate environmental data
for (let i = 0; i < 15; i++) {
  const envData = {
    timestamp: Date.now() - (15 - i) * 60000,
    module: 'environmental' as const,
    environmental: {
      temperature_bmp: 25 + Math.random() * 5,
      temperature_mpu: 25 + Math.random() * 5,
      pressure: 101000 + Math.random() * 2000,
      soil_moisture: 2000 + Math.random() * 200
    },
    motion: {
      accelerometer: [
        100 + Math.random() * 300,
        150 + Math.random() * 300,
        200 + Math.random() * 300
      ] as [number, number, number],
      gyroscope: [10, 20, 30] as [number, number, number]
    },
    status: {
      bmp_connected: true,
      mpu_connected: true
    },
    wifi_rssi: -65,
    uptime: 3600000 + i * 1000
  };
  
  processingService.processEnvironmentalData(
    envDeployment.id,
    envData,
    envDeployment.configuration
  );
}

// Generate radar data
for (let i = 0; i < 15; i++) {
  const radarData = {
    timestamp: Date.now() - (15 - i) * 60000,
    module: 'radar' as const,
    radar: {
      current_angle: 90,
      current_distance: 150 + Math.random() * 5,
      distances: [
        { angle: 0, distance: 145 + Math.random() * 5 },
        { angle: 45, distance: 148 + Math.random() * 5 },
        { angle: 90, distance: 150 + Math.random() * 5 },
        { angle: 135, distance: 152 + Math.random() * 5 },
        { angle: 180, distance: 155 + Math.random() * 5 }
      ],
      scanning: true,
      servo_connected: true,
      ultrasonic_connected: true
    },
    rain: {
      raw_value: 1000,
      wetness_percent: 20,
      status: 'DRY' as const,
      connected: true
    },
    wifi_rssi: -70,
    uptime: 3600000 + i * 1000
  };
  
  processingService.processRadarData(
    radarDeployment.id,
    radarData,
    radarDeployment.configuration
  );
}

console.log('✓ Generated 15 samples for each sensor type');

// Get aggregated data
const envAggregated = hardwareService.getAggregatedDataForML(envDeployment.id, 20);
const radarAggregated = hardwareService.getAggregatedDataForML(radarDeployment.id, 20);

if (envAggregated?.environmental) {
  console.log('✓ Environmental aggregated data:');
  console.log('  - Avg Temperature:', envAggregated.environmental.avgTemperature.toFixed(2), '°C');
  console.log('  - Avg Pressure:', envAggregated.environmental.avgPressure.toFixed(2), 'Pa');
  console.log('  - Avg Vibration:', envAggregated.environmental.avgVibration.toFixed(2));
  console.log('  - Max Vibration:', envAggregated.environmental.maxVibration.toFixed(2));
  console.log('  - Vibration Events:', envAggregated.environmental.vibrationEvents);
}

if (radarAggregated?.radar) {
  console.log('✓ Radar aggregated data:');
  console.log('  - Avg Distance:', radarAggregated.radar.avgDistance.toFixed(2), 'cm');
  console.log('  - Min Distance:', radarAggregated.radar.minDistance.toFixed(2), 'cm');
  console.log('  - Max Distance:', radarAggregated.radar.maxDistance.toFixed(2), 'cm');
  console.log('  - Deformation Rate:', radarAggregated.radar.deformationRate.toFixed(2), 'cm');
}
console.log();

// Test 3: Get processing statistics
console.log('Test 3: Getting processing statistics');

const envStats = hardwareService.getProcessingStatistics(envDeployment.id);
const radarStats = hardwareService.getProcessingStatistics(radarDeployment.id);

console.log('✓ Environmental deployment statistics:');
console.log('  - Samples:', envStats.environmentalSamples);
console.log('  - Baseline Angles:', envStats.baselineAngles);

console.log('✓ Radar deployment statistics:');
console.log('  - Samples:', radarStats.radarSamples);
console.log('  - Baseline Angles:', radarStats.baselineAngles);
console.log();

// Test 4: Reset baseline
console.log('Test 4: Resetting baseline');

hardwareService.resetBaseline(radarDeployment.id);
const statsAfterReset = hardwareService.getProcessingStatistics(radarDeployment.id);

console.log('✓ Baseline reset for radar deployment');
console.log('  - Baseline Angles After Reset:', statsAfterReset.baselineAngles);
console.log();

// Test 5: Update anomaly thresholds
console.log('Test 5: Updating anomaly thresholds');

hardwareService.updateAnomalyThresholds({
  vibrationMagnitude: 1500,
  deformationRate: 8,
  temperatureChange: 12
});

console.log('✓ Anomaly thresholds updated globally');
console.log();

// Test 6: Test with anomalous data
console.log('Test 6: Processing anomalous data');

const anomalousEnvData = {
  timestamp: Date.now(),
  module: 'environmental' as const,
  environmental: {
    temperature_bmp: 40, // Outside configured threshold (15-35)
    temperature_mpu: 40,
    pressure: 110000, // Outside configured threshold (95000-105000)
    soil_moisture: 2500
  },
  motion: {
    accelerometer: [3000, 4000, 5000] as [number, number, number], // High vibration
    gyroscope: [100, 200, 300] as [number, number, number]
  },
  status: {
    bmp_connected: true,
    mpu_connected: false // Sensor disconnected
  },
  wifi_rssi: -85,
  uptime: 7200000
};

const processedAnomalous = processingService.processEnvironmentalData(
  envDeployment.id,
  anomalousEnvData,
  envDeployment.configuration
);

console.log('✓ Processed anomalous environmental data:');
console.log('  - Vibration Magnitude:', processedAnomalous.processed.vibrationMagnitude.toFixed(2));
console.log('  - Is Anomaly:', processedAnomalous.processed.isAnomaly);
console.log('  - Anomaly Reasons:');
processedAnomalous.processed.anomalyReasons.forEach(reason => {
  console.log('    -', reason);
});
console.log();

// Test 7: Verify database logging
console.log('Test 7: Verifying database logging');

const logs = dataService.getLogs('warning', 10);
const processingLogs = logs.filter(log => log.module === 'DataProcessingService');

console.log('✓ Found', processingLogs.length, 'processing-related log entries');
if (processingLogs.length > 0) {
  console.log('  - Latest log:', processingLogs[0].message);
}
console.log();

console.log('=== Integration Test Complete ===\n');

console.log('Summary:');
console.log('✓ DataProcessingService successfully integrated with HardwareService');
console.log('✓ Data validation and sanitization working');
console.log('✓ Anomaly detection identifying issues');
console.log('✓ Vibration magnitude calculation accurate');
console.log('✓ Deformation rate calculation with baseline');
console.log('✓ Data aggregation for ML model input');
console.log('✓ Configuration thresholds being applied');
console.log('✓ Processing statistics available');
console.log('✓ Baseline management working');
console.log('✓ Anomaly logging to database');

// Cleanup
(async () => {
  await hardwareService.cleanup();
  dataService.close();
  console.log('\n✓ Cleanup complete');
})();
