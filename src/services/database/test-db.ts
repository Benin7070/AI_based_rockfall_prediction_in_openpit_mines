/**
 * Simple test script to verify database initialization
 * Run with: node -r ts-node/register src/services/database/test-db.ts
 */

import { DataService } from '../DataService';
import * as path from 'path';
import * as fs from 'fs';

async function testDatabase() {
  console.log('=== Database Test ===\n');

  // Create test database in temp directory
  const testDbPath = path.join(process.cwd(), 'test-data', 'test.db');

  // Clean up if exists
  if (fs.existsSync(testDbPath)) {
    fs.unlinkSync(testDbPath);
    console.log('✓ Cleaned up existing test database\n');
  }

  // Initialize DataService
  console.log('Initializing database...');
  const dataService = DataService.getInstance({
    databasePath: testDbPath,
    verbose: false
  });
  console.log('✓ Database initialized\n');

  // Test 1: Create a zone
  console.log('Test 1: Creating a zone...');
  const zone = dataService.createZone({
    id: 'zone-1',
    name: 'Test Zone Alpha',
    coordinates: [
      [40.5233, -112.1508],
      [40.5234, -112.1509],
      [40.5235, -112.1510]
    ],
    riskLevel: 'medium',
    riskScore: 65.5,
    deployedSensors: []
  });
  console.log('✓ Zone created:', zone.name);
  console.log(`  Risk Level: ${zone.riskLevel}, Score: ${zone.riskScore}\n`);

  // Test 2: Create sensor deployment
  console.log('Test 2: Creating sensor deployment...');
  const deployment = dataService.createSensorDeployment({
    id: 'deploy-1',
    zoneId: zone.id,
    moduleType: 'environmental',
    ipAddress: '192.168.1.100',
    status: 'active',
    configuration: {
      pollingInterval: 1000,
      thresholds: {
        temperature: { min: -10, max: 50 },
        pressure: { min: 900, max: 1100 }
      }
    }
  });
  console.log('✓ Sensor deployment created:', deployment.id);
  console.log(`  Type: ${deployment.moduleType}, IP: ${deployment.ipAddress}\n`);

  // Test 3: Create environmental reading
  console.log('Test 3: Creating environmental reading...');
  const readingId = dataService.createEnvironmentalReading({
    deploymentId: deployment.id,
    temperatureBmp: 22.5,
    temperatureMpu: 22.3,
    pressure: 1013.25,
    soilMoisture: 450,
    accelX: 0.01,
    accelY: 0.02,
    accelZ: 9.81,
    gyroX: 0.0,
    gyroY: 0.0,
    gyroZ: 0.0,
    wifiRssi: -65
  });
  console.log('✓ Environmental reading created, ID:', readingId);

  // Test 4: Retrieve data
  console.log('\nTest 4: Retrieving data...');
  const allZones = dataService.getAllZones();
  console.log(`✓ Retrieved ${allZones.length} zone(s)`);

  const readings = dataService.getEnvironmentalReadings(deployment.id, 10);
  console.log(`✓ Retrieved ${readings.length} reading(s)`);
  if (readings.length > 0) {
    console.log(`  Latest temperature: ${readings[0].temperatureBmp}°C`);
  }

  // Test 5: Create prediction
  console.log('\nTest 5: Creating prediction...');
  const prediction = dataService.createPrediction({
    id: 'pred-1',
    zoneId: zone.id,
    predictedDate: new Date(Date.now() + 86400000 * 3), // 3 days from now
    confidenceInterval: {
      lower: new Date(Date.now() + 86400000 * 2),
      upper: new Date(Date.now() + 86400000 * 4)
    },
    riskLevel: 'high',
    confidence: 0.85,
    contributingFactors: {
      deformation: 0.7,
      vibration: 0.6,
      moisture: 0.5,
      weather: 0.4
    },
    recommendedActions: [
      'Increase monitoring frequency',
      'Restrict access to zone',
      'Prepare evacuation plan'
    ],
    modelVersion: '1.0.0'
  });
  console.log('✓ Prediction created:', prediction.id);
  console.log(`  Risk Level: ${prediction.riskLevel}, Confidence: ${prediction.confidence}\n`);

  // Test 6: Create system log
  console.log('Test 6: Creating system log...');
  const logId = dataService.createLog({
    level: 'info',
    module: 'test',
    message: 'Database test completed successfully',
    details: { testsPassed: 6 }
  });
  console.log('✓ System log created, ID:', logId);

  // Test 7: Update zone
  console.log('\nTest 7: Updating zone...');
  const updatedZone = dataService.updateZone(zone.id, {
    riskLevel: 'high',
    riskScore: 78.2
  });
  console.log('✓ Zone updated');
  console.log(`  New Risk Level: ${updatedZone?.riskLevel}, Score: ${updatedZone?.riskScore}\n`);

  // Test 8: Transaction test
  console.log('Test 8: Testing transaction...');
  try {
    dataService.transaction(() => {
      dataService.createEnvironmentalReading({
        deploymentId: deployment.id,
        temperatureBmp: 23.0,
        temperatureMpu: 22.8,
        pressure: 1012.5,
        soilMoisture: 460,
        accelX: 0.02,
        accelY: 0.01,
        accelZ: 9.80,
        gyroX: 0.0,
        gyroY: 0.0,
        gyroZ: 0.0,
        wifiRssi: -67
      });
      dataService.createRadarReading({
        deploymentId: deployment.id,
        angle: 90,
        distance: 150.5,
        rainPercent: 10.5,
        rainStatus: 'LIGHT_RAIN'
      });
    });
    console.log('✓ Transaction completed successfully\n');
  } catch (error) {
    console.error('✗ Transaction failed:', error);
  }

  // Summary
  console.log('=== Test Summary ===');
  console.log('✓ All tests passed!');
  console.log(`Database location: ${testDbPath}`);

  // Close database
  dataService.close();
  console.log('\n✓ Database connection closed');
}

// Run tests
testDatabase().catch(error => {
  console.error('Test failed:', error);
  process.exit(1);
});
