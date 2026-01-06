/**
 * Test script for AlertService
 * Run with: npx tsx src/services/test-alert.ts
 */

import { AlertService } from './AlertService';
import { DataService } from './DataService';
import type { EnvironmentalData, RadarData, RockfallPrediction } from '../shared/types';

async function testAlertService() {
  console.log('=== AlertService Test ===\n');

  // Initialize DataService
  const dataService = DataService.getInstance({
    databasePath: './data/test-alert.db',
    verbose: false
  });

  // Initialize AlertService
  const alertService = new AlertService({
    dataService,
    enableAudio: false, // Disable audio for testing
    checkInterval: 2000
  });

  // Listen for alerts
  alertService.on('alert', (alert) => {
    console.log('\n🚨 ALERT TRIGGERED:');
    console.log(`  Type: ${alert.type}`);
    console.log(`  Severity: ${alert.severity}`);
    console.log(`  Message: ${alert.message}`);
    console.log(`  Zone: ${alert.zoneId}`);
    console.log(`  Details:`, JSON.stringify(alert.details, null, 2));
  });

  // Test 1: Environmental threshold violation
  console.log('Test 1: Environmental Threshold Violation');
  const envData: EnvironmentalData = {
    timestamp: Date.now(),
    module: 'environmental',
    environmental: {
      temperature_bmp: 45.5, // High temperature
      temperature_mpu: 44.2,
      pressure: 1013.25,
      soil_moisture: 512
    },
    motion: {
      accelerometer: [15.5, 8.2, 120.0], // High vibration
      gyroscope: [0.1, 0.2, 0.3]
    },
    status: {
      bmp_connected: true,
      mpu_connected: true
    },
    wifi_rssi: -65,
    uptime: 3600
  };

  const config = {
    pollingInterval: 1000,
    thresholds: {
      temperature: { min: 0, max: 40 },
      vibration: 50
    }
  };

  const alert1 = alertService.checkEnvironmentalThresholds(
    envData,
    config,
    'test-deployment-1',
    'zone-1'
  );

  if (alert1) {
    console.log('✓ Environmental threshold alert generated');
    alertService.emitAlert(alert1);
  } else {
    console.log('✗ No alert generated (unexpected)');
  }

  // Test 2: Radar deformation detection
  console.log('\nTest 2: Radar Deformation Detection');
  const radarData1: RadarData = {
    timestamp: Date.now() - 1000,
    module: 'radar',
    radar: {
      current_angle: 90,
      current_distance: 100,
      distances: [
        { angle: 0, distance: 95 },
        { angle: 45, distance: 98 },
        { angle: 90, distance: 100 },
        { angle: 135, distance: 102 },
        { angle: 180, distance: 105 }
      ],
      scanning: true,
      servo_connected: true,
      ultrasonic_connected: true
    },
    rain: {
      raw_value: 1000,
      wetness_percent: 10,
      status: 'DRY',
      connected: true
    },
    wifi_rssi: -60,
    uptime: 7200
  };

  const radarData2: RadarData = {
    timestamp: Date.now(),
    module: 'radar',
    radar: {
      current_angle: 90,
      current_distance: 115, // 15cm deformation
      distances: [
        { angle: 0, distance: 110 },
        { angle: 45, distance: 113 },
        { angle: 90, distance: 115 },
        { angle: 135, distance: 117 },
        { angle: 180, distance: 120 }
      ],
      scanning: true,
      servo_connected: true,
      ultrasonic_connected: true
    },
    rain: {
      raw_value: 1000,
      wetness_percent: 10,
      status: 'DRY',
      connected: true
    },
    wifi_rssi: -60,
    uptime: 7201
  };

  const radarConfig = {
    pollingInterval: 500,
    thresholds: {
      deformation: 10 // 10cm threshold
    }
  };

  const alert2 = alertService.checkRadarThresholds(
    radarData2,
    radarData1,
    radarConfig,
    'test-deployment-2',
    'zone-1'
  );

  if (alert2) {
    console.log('✓ Radar deformation alert generated');
    alertService.emitAlert(alert2);
  } else {
    console.log('✗ No alert generated (unexpected)');
  }

  // Test 3: Critical prediction
  console.log('\nTest 3: Critical Prediction Alert');
  const prediction: RockfallPrediction = {
    id: 'pred-test-1',
    zoneId: 'zone-1',
    predictedDate: new Date(Date.now() + 12 * 60 * 60 * 1000), // 12 hours from now
    confidenceInterval: {
      lower: new Date(Date.now() + 10 * 60 * 60 * 1000),
      upper: new Date(Date.now() + 14 * 60 * 60 * 1000)
    },
    riskLevel: 'very-high',
    confidence: 0.85,
    contributingFactors: {
      deformation: 0.9,
      vibration: 0.8,
      moisture: 0.6,
      weather: 0.7
    },
    recommendedActions: [
      'Evacuate personnel from zone',
      'Establish safety perimeter',
      'Monitor continuously'
    ],
    createdAt: new Date(),
    modelVersion: 'test-v1'
  };

  const alert3 = alertService.checkPredictionCriticality(prediction);

  if (alert3) {
    console.log('✓ Critical prediction alert generated');
    alertService.emitAlert(alert3);
  } else {
    console.log('✗ No alert generated (unexpected)');
  }

  // Test 4: Start monitoring (connection loss detection)
  console.log('\nTest 4: Connection Loss Monitoring');
  console.log('Starting alert monitoring...');
  
  // Create a test deployment with old lastSeen
  dataService.createSensorDeployment({
    id: 'test-deployment-3',
    zoneId: 'zone-2',
    moduleType: 'environmental',
    ipAddress: '192.168.1.100',
    status: 'active',
    configuration: { pollingInterval: 1000, thresholds: {} }
  });

  // Update lastSeen to be old (simulate connection loss)
  dataService.updateSensorDeployment('test-deployment-3', {
    lastSeen: new Date(Date.now() - 15000) // 15 seconds ago
  });

  alertService.start();

  // Wait for monitoring cycle
  await new Promise(resolve => setTimeout(resolve, 3000));

  alertService.stop();
  console.log('✓ Monitoring stopped');

  // Test 5: Audio alert toggle
  console.log('\nTest 5: Audio Alert Toggle');
  console.log('Audio enabled:', alertService['enableAudio']);
  alertService.setAudioEnabled(true);
  console.log('Audio enabled after toggle:', alertService['enableAudio']);
  console.log('✓ Audio toggle working');

  // Test 6: Alert acknowledgment
  console.log('\nTest 6: Alert Acknowledgment');
  alertService.on('alert-acknowledged', (alertId) => {
    console.log(`✓ Alert acknowledged: ${alertId}`);
  });
  alertService.acknowledgeAlert('test-alert-1');

  // Cleanup
  console.log('\n=== Cleanup ===');
  dataService.close();
  console.log('✓ DataService closed');

  console.log('\n=== All Tests Complete ===');
}

// Run tests
testAlertService().catch(console.error);
