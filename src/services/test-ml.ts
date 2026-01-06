/**
 * Test script for MLService
 * Run with: npm run test:ml
 */

import { MLService } from './MLService';
import { EnvironmentalData, RadarData } from '../shared/types';

async function testMLService() {
  console.log('=== Testing MLService ===\n');

  const mlService = new MLService(true);

  // Test 1: Zone Risk Assessment
  console.log('Test 1: Zone Risk Assessment');
  console.log('----------------------------');
  
  const zoneId = 'zone-001';
  const assessment = await mlService.assessZoneRisk(zoneId);
  
  console.log(`Zone ID: ${assessment.zoneId}`);
  console.log(`Risk Score: ${assessment.riskScore}/100`);
  console.log(`Risk Level: ${assessment.riskLevel}`);
  console.log('Factors:');
  console.log(`  - Geological Stability: ${assessment.factors.geologicalStability}`);
  console.log(`  - Historical Events: ${assessment.factors.historicalEvents}`);
  console.log(`  - Weather Exposure: ${assessment.factors.weatherExposure}`);
  console.log(`  - Structural Integrity: ${assessment.factors.structuralIntegrity}`);
  console.log(`Assessed At: ${assessment.assessedAt.toISOString()}\n`);

  // Test 2: Zone Risk Assessment with Custom Factors
  console.log('Test 2: Zone Risk Assessment with Custom Factors');
  console.log('------------------------------------------------');
  
  const customAssessment = await mlService.assessZoneRisk('zone-002', {
    geologicalStability: 30,
    historicalEvents: 80,
    weatherExposure: 70,
    structuralIntegrity: 40,
  });
  
  console.log(`Zone ID: ${customAssessment.zoneId}`);
  console.log(`Risk Score: ${customAssessment.riskScore}/100`);
  console.log(`Risk Level: ${customAssessment.riskLevel}\n`);

  // Test 3: Risk Categorization
  console.log('Test 3: Risk Categorization');
  console.log('---------------------------');
  
  const testScores = [15, 35, 55, 75, 90];
  testScores.forEach(score => {
    const level = mlService.categorizeRiskByScore(score);
    console.log(`Score ${score} -> Risk Level: ${level}`);
  });
  console.log();

  // Test 4: Risk Categorization with Time Factor
  console.log('Test 4: Risk Categorization with Time Factor');
  console.log('--------------------------------------------');
  
  const testCases = [
    { score: 75, hours: 12 },
    { score: 65, hours: 48 },
    { score: 80, hours: 100 },
    { score: 55, hours: 24 },
  ];
  
  testCases.forEach(({ score, hours }) => {
    const level = mlService.categorizeRisk(score, hours);
    console.log(`Score ${score}, ${hours}h to event -> Risk Level: ${level}`);
  });
  console.log();

  // Test 5: Rockfall Timing Prediction (Simulated)
  console.log('Test 5: Rockfall Timing Prediction (Simulated)');
  console.log('----------------------------------------------');
  
  // Create mock sensor data
  const now = Date.now();
  const environmentalData: EnvironmentalData[] = [
    {
      timestamp: now - 3600000,
      module: 'environmental',
      environmental: {
        temperature_bmp: 22.5,
        temperature_mpu: 22.3,
        pressure: 1013.25,
        soil_moisture: 450,
      },
      motion: {
        accelerometer: [0.1, 0.2, 9.8],
        gyroscope: [0.01, 0.02, 0.01],
      },
      status: {
        bmp_connected: true,
        mpu_connected: true,
      },
      wifi_rssi: -65,
      uptime: 3600,
    },
    {
      timestamp: now,
      module: 'environmental',
      environmental: {
        temperature_bmp: 23.1,
        temperature_mpu: 22.9,
        pressure: 1012.80,
        soil_moisture: 480,
      },
      motion: {
        accelerometer: [0.3, 0.4, 9.7],
        gyroscope: [0.02, 0.03, 0.02],
      },
      status: {
        bmp_connected: true,
        mpu_connected: true,
      },
      wifi_rssi: -67,
      uptime: 7200,
    },
  ];

  const radarData: RadarData[] = [
    {
      timestamp: now - 3600000,
      module: 'radar',
      radar: {
        current_angle: 90,
        current_distance: 150.5,
        distances: [
          { angle: 0, distance: 145.2 },
          { angle: 45, distance: 148.7 },
          { angle: 90, distance: 150.5 },
          { angle: 135, distance: 152.3 },
          { angle: 180, distance: 155.1 },
        ],
        scanning: true,
        servo_connected: true,
        ultrasonic_connected: true,
      },
      rain: {
        raw_value: 800,
        wetness_percent: 25,
        status: 'LIGHT_RAIN',
        connected: true,
      },
      wifi_rssi: -63,
      uptime: 3600,
    },
    {
      timestamp: now,
      module: 'radar',
      radar: {
        current_angle: 90,
        current_distance: 149.8,
        distances: [
          { angle: 0, distance: 144.5 },
          { angle: 45, distance: 147.9 },
          { angle: 90, distance: 149.8 },
          { angle: 135, distance: 151.5 },
          { angle: 180, distance: 154.2 },
        ],
        scanning: true,
        servo_connected: true,
        ultrasonic_connected: true,
      },
      rain: {
        raw_value: 750,
        wetness_percent: 30,
        status: 'LIGHT_RAIN',
        connected: true,
      },
      wifi_rssi: -64,
      uptime: 7200,
    },
  ];

  const sensorTimeSeries = {
    environmentalData,
    radarData,
    timeRange: {
      start: new Date(now - 3600000),
      end: new Date(now),
    },
  };

  const prediction = await mlService.predictRockfallTiming('zone-003', sensorTimeSeries);
  
  console.log(`Prediction ID: ${prediction.id}`);
  console.log(`Zone ID: ${prediction.zoneId}`);
  console.log(`Predicted Date: ${prediction.predictedDate.toISOString()}`);
  console.log(`Confidence Interval:`);
  console.log(`  - Lower: ${prediction.confidenceInterval.lower.toISOString()}`);
  console.log(`  - Upper: ${prediction.confidenceInterval.upper.toISOString()}`);
  console.log(`Risk Level: ${prediction.riskLevel}`);
  console.log(`Confidence: ${(prediction.confidence * 100).toFixed(1)}%`);
  console.log('Contributing Factors:');
  console.log(`  - Deformation: ${prediction.contributingFactors.deformation.toFixed(2)}`);
  console.log(`  - Vibration: ${prediction.contributingFactors.vibration.toFixed(2)}`);
  console.log(`  - Moisture: ${prediction.contributingFactors.moisture.toFixed(2)}`);
  console.log(`  - Weather: ${prediction.contributingFactors.weather.toFixed(2)}`);
  console.log('Recommended Actions:');
  prediction.recommendedActions.forEach((action, idx) => {
    console.log(`  ${idx + 1}. ${action}`);
  });
  console.log(`Model Version: ${prediction.modelVersion}`);
  console.log(`Created At: ${prediction.createdAt.toISOString()}\n`);

  // Test 6: Model Information
  console.log('Test 6: Model Information');
  console.log('------------------------');
  console.log(`Model Version: ${mlService.getModelVersion()}`);
  console.log(`Simulation Mode: ${mlService.isSimulationMode()}`);
  console.log();

  console.log('=== All Tests Completed Successfully ===');
}

// Run tests
testMLService().catch(error => {
  console.error('Test failed:', error);
  process.exit(1);
});
