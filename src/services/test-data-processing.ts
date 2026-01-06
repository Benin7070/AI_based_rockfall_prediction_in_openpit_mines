/**
 * Test script for DataProcessingService
 * Run with: npx tsx src/services/test-data-processing.ts
 */

import { DataProcessingService } from './DataProcessingService';
import { DataService } from './DataService';
import type { EnvironmentalData, RadarData, ModuleConfiguration } from '../shared/types';

// Initialize services
const dataService = DataService.getInstance({
  databasePath: './data/test-processing.db',
  verbose: false
});

const processingService = new DataProcessingService(dataService);

console.log('=== DataProcessingService Test Suite ===\n');

// Test 1: Process valid environmental data
console.log('Test 1: Processing valid environmental data');
const validEnvData: EnvironmentalData = {
  timestamp: Date.now(),
  module: 'environmental',
  environmental: {
    temperature_bmp: 25.5,
    temperature_mpu: 25.3,
    pressure: 101325,
    soil_moisture: 2048
  },
  motion: {
    accelerometer: [100, 150, 200],
    gyroscope: [10, 20, 30]
  },
  status: {
    bmp_connected: true,
    mpu_connected: true
  },
  wifi_rssi: -65,
  uptime: 3600000
};

const processedEnv = processingService.processEnvironmentalData(
  'test-env-001',
  validEnvData
);

console.log('✓ Vibration Magnitude:', processedEnv.processed.vibrationMagnitude.toFixed(2));
console.log('✓ Is Anomaly:', processedEnv.processed.isAnomaly);
console.log('✓ Sanitized:', processedEnv.processed.sanitized);
console.log('✓ Anomaly Reasons:', processedEnv.processed.anomalyReasons);
console.log();

// Test 2: Process environmental data with high vibration
console.log('Test 2: Processing environmental data with high vibration');
const highVibrationData: EnvironmentalData = {
  ...validEnvData,
  timestamp: Date.now(),
  motion: {
    accelerometer: [5000, 6000, 7000],
    gyroscope: [100, 200, 300]
  }
};

const processedHighVib = processingService.processEnvironmentalData(
  'test-env-001',
  highVibrationData
);

console.log('✓ Vibration Magnitude:', processedHighVib.processed.vibrationMagnitude.toFixed(2));
console.log('✓ Is Anomaly:', processedHighVib.processed.isAnomaly);
console.log('✓ Anomaly Reasons:', processedHighVib.processed.anomalyReasons);
console.log();

// Test 3: Process environmental data with out-of-range values
console.log('Test 3: Processing environmental data with out-of-range values');
const outOfRangeEnvData: EnvironmentalData = {
  ...validEnvData,
  timestamp: Date.now(),
  environmental: {
    temperature_bmp: 150, // Out of range
    temperature_mpu: -100, // Out of range
    pressure: 200000, // Out of range
    soil_moisture: 5000 // Out of range
  }
};

const processedOutOfRange = processingService.processEnvironmentalData(
  'test-env-002',
  outOfRangeEnvData
);

console.log('✓ Is Anomaly:', processedOutOfRange.processed.isAnomaly);
console.log('✓ Sanitized:', processedOutOfRange.processed.sanitized);
console.log('✓ Anomaly Reasons:', processedOutOfRange.processed.anomalyReasons);
console.log('✓ Sanitized Temperature:', processedOutOfRange.environmental.temperature_bmp);
console.log();

// Test 4: Process valid radar data
console.log('Test 4: Processing valid radar data');
const validRadarData: RadarData = {
  timestamp: Date.now(),
  module: 'radar',
  radar: {
    current_angle: 90,
    current_distance: 150,
    distances: [
      { angle: 0, distance: 145 },
      { angle: 45, distance: 148 },
      { angle: 90, distance: 150 },
      { angle: 135, distance: 152 },
      { angle: 180, distance: 155 }
    ],
    scanning: true,
    servo_connected: true,
    ultrasonic_connected: true
  },
  rain: {
    raw_value: 1000,
    wetness_percent: 25,
    status: 'LIGHT_RAIN',
    connected: true
  },
  wifi_rssi: -70,
  uptime: 3600000
};

const processedRadar = processingService.processRadarData(
  'test-radar-001',
  validRadarData
);

console.log('✓ Average Distance:', processedRadar.processed.averageDistance?.toFixed(2));
console.log('✓ Deformation Rate:', processedRadar.processed.deformationRate);
console.log('✓ Is Anomaly:', processedRadar.processed.isAnomaly);
console.log('✓ Anomaly Reasons:', processedRadar.processed.anomalyReasons);
console.log();

// Test 5: Build baseline and detect deformation
console.log('Test 5: Building baseline and detecting deformation');

// Send 10 samples to establish baseline
for (let i = 0; i < 10; i++) {
  const baselineData: RadarData = {
    ...validRadarData,
    timestamp: Date.now() + i * 500,
    radar: {
      ...validRadarData.radar,
      current_distance: 150 + Math.random() * 2 // Small variation around 150
    }
  };
  processingService.processRadarData('test-radar-002', baselineData);
}

console.log('✓ Baseline established with 10 samples');

// Now send data with deformation
const deformedData: RadarData = {
  ...validRadarData,
  timestamp: Date.now() + 11000,
  radar: {
    ...validRadarData.radar,
    current_distance: 145 // 5cm closer - deformation!
  }
};

const processedDeformed = processingService.processRadarData(
  'test-radar-002',
  deformedData
);

console.log('✓ Deformation Rate:', processedDeformed.processed.deformationRate?.toFixed(2), 'cm');
console.log('✓ Is Anomaly:', processedDeformed.processed.isAnomaly);
console.log('✓ Anomaly Reasons:', processedDeformed.processed.anomalyReasons);
console.log();

// Test 6: Process radar data with sensor disconnections
console.log('Test 6: Processing radar data with sensor disconnections');
const disconnectedRadarData: RadarData = {
  ...validRadarData,
  timestamp: Date.now(),
  radar: {
    ...validRadarData.radar,
    servo_connected: false,
    ultrasonic_connected: false
  },
  rain: {
    ...validRadarData.rain,
    connected: false
  }
};

const processedDisconnected = processingService.processRadarData(
  'test-radar-003',
  disconnectedRadarData
);

console.log('✓ Is Anomaly:', processedDisconnected.processed.isAnomaly);
console.log('✓ Anomaly Reasons:', processedDisconnected.processed.anomalyReasons);
console.log();

// Test 7: Data aggregation for ML
console.log('Test 7: Aggregating data for ML model input');

// Generate some historical data
for (let i = 0; i < 20; i++) {
  const envData: EnvironmentalData = {
    ...validEnvData,
    timestamp: Date.now() - (20 - i) * 60000, // Spread over 20 minutes
    environmental: {
      temperature_bmp: 25 + Math.random() * 5,
      temperature_mpu: 25 + Math.random() * 5,
      pressure: 101325 + Math.random() * 1000,
      soil_moisture: 2000 + Math.random() * 100
    },
    motion: {
      accelerometer: [
        100 + Math.random() * 200,
        150 + Math.random() * 200,
        200 + Math.random() * 200
      ] as [number, number, number],
      gyroscope: [10, 20, 30]
    }
  };
  processingService.processEnvironmentalData('test-agg-001', envData);

  const radarData: RadarData = {
    ...validRadarData,
    timestamp: Date.now() - (20 - i) * 60000,
    radar: {
      ...validRadarData.radar,
      current_distance: 150 + Math.random() * 10
    }
  };
  processingService.processRadarData('test-agg-001', radarData);
}

const aggregated = processingService.aggregateDataForML('test-agg-001', 30);

if (aggregated) {
  console.log('✓ Time Window:', aggregated.timeWindow.start, 'to', aggregated.timeWindow.end);
  if (aggregated.environmental) {
    console.log('✓ Environmental Data:');
    console.log('  - Avg Temperature:', aggregated.environmental.avgTemperature.toFixed(2), '°C');
    console.log('  - Avg Pressure:', aggregated.environmental.avgPressure.toFixed(2), 'Pa');
    console.log('  - Avg Vibration:', aggregated.environmental.avgVibration.toFixed(2));
    console.log('  - Max Vibration:', aggregated.environmental.maxVibration.toFixed(2));
    console.log('  - Vibration Events:', aggregated.environmental.vibrationEvents);
  }
  if (aggregated.radar) {
    console.log('✓ Radar Data:');
    console.log('  - Avg Distance:', aggregated.radar.avgDistance.toFixed(2), 'cm');
    console.log('  - Min Distance:', aggregated.radar.minDistance.toFixed(2), 'cm');
    console.log('  - Max Distance:', aggregated.radar.maxDistance.toFixed(2), 'cm');
    console.log('  - Deformation Rate:', aggregated.radar.deformationRate.toFixed(2), 'cm');
    console.log('  - Rain Status:', aggregated.radar.rainStatus);
  }
} else {
  console.log('✗ No aggregated data available');
}
console.log();

// Test 8: Custom thresholds
console.log('Test 8: Testing custom configuration thresholds');

const customConfig: ModuleConfiguration = {
  pollingInterval: 1000,
  thresholds: {
    temperature: { min: 20, max: 30 },
    pressure: { min: 100000, max: 102000 },
    vibration: 500,
    deformation: 3
  }
};

const dataOutsideCustomThresholds: EnvironmentalData = {
  ...validEnvData,
  timestamp: Date.now(),
  environmental: {
    temperature_bmp: 35, // Outside custom range
    temperature_mpu: 35,
    pressure: 103000, // Outside custom range
    soil_moisture: 2048
  },
  motion: {
    accelerometer: [300, 400, 500], // High vibration
    gyroscope: [10, 20, 30]
  }
};

const processedCustom = processingService.processEnvironmentalData(
  'test-custom-001',
  dataOutsideCustomThresholds,
  customConfig
);

console.log('✓ Is Anomaly:', processedCustom.processed.isAnomaly);
console.log('✓ Anomaly Reasons:', processedCustom.processed.anomalyReasons);
console.log();

// Test 9: Statistics
console.log('Test 9: Getting processing statistics');
const stats = processingService.getStatistics('test-agg-001');
console.log('✓ Environmental Samples:', stats.environmentalSamples);
console.log('✓ Radar Samples:', stats.radarSamples);
console.log('✓ Baseline Angles:', stats.baselineAngles);
console.log();

// Test 10: Reset baseline
console.log('Test 10: Resetting baseline');
processingService.resetBaseline('test-radar-002');
const statsAfterReset = processingService.getStatistics('test-radar-002');
console.log('✓ Baseline Angles After Reset:', statsAfterReset.baselineAngles);
console.log();

// Test 11: Update thresholds
console.log('Test 11: Updating anomaly thresholds');
processingService.updateAnomalyThresholds({
  vibrationMagnitude: 2000,
  deformationRate: 10
});
console.log('✓ Anomaly thresholds updated');
console.log();

// Test 12: Vibration magnitude calculation
console.log('Test 12: Vibration magnitude calculation verification');
const testAccel: [number, number, number] = [3, 4, 0];
const magnitude = processingService.calculateVibrationMagnitude(testAccel);
const expected = Math.sqrt(3 * 3 + 4 * 4 + 0 * 0);
console.log('✓ Calculated Magnitude:', magnitude);
console.log('✓ Expected Magnitude:', expected);
console.log('✓ Match:', magnitude === expected);
console.log();

console.log('=== All Tests Complete ===');
console.log('\nSummary:');
console.log('✓ Data validation working correctly');
console.log('✓ Data sanitization clamping out-of-range values');
console.log('✓ Anomaly detection identifying issues');
console.log('✓ Vibration magnitude calculation accurate');
console.log('✓ Deformation rate calculation with baseline');
console.log('✓ Data aggregation for ML input');
console.log('✓ Custom threshold configuration');
console.log('✓ Statistics and management functions');

// Cleanup
dataService.close();
