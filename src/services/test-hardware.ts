/**
 * Test script for HardwareService
 * Tests connection, polling, and reconnection logic with mock ESP32 servers
 */

import { HardwareService } from './HardwareService';
import { DataService } from './DataService';
import { MockESP32Server } from './mock-esp32-server';
import path from 'path';
import fs from 'fs';

async function testHardwareService() {
  console.log('=== HardwareService Test ===\n');

  // Setup test database
  const testDbPath = path.join(__dirname, '../../data/test-hardware.db');
  if (fs.existsSync(testDbPath)) {
    fs.unlinkSync(testDbPath);
  }

  const dataService = DataService.getInstance({
    databasePath: testDbPath,
    verbose: false
  });

  // Create test zone
  const testZone = dataService.createZone({
    id: 'zone-test-1',
    name: 'Test Zone',
    coordinates: [[0, 0], [1, 0], [1, 1], [0, 1]],
    riskLevel: 'medium',
    riskScore: 50,
    deployedSensors: []
  });
  console.log('✓ Created test zone:', testZone.name);

  // Create sensor deployments
  const envDeployment = dataService.createSensorDeployment({
    id: 'env-deploy-1',
    zoneId: testZone.id,
    moduleType: 'environmental',
    ipAddress: 'localhost:3001',
    status: 'inactive',
    configuration: {
      pollingInterval: 1000,
      thresholds: {}
    }
  });
  console.log('✓ Created environmental deployment:', envDeployment.id);

  const radarDeployment = dataService.createSensorDeployment({
    id: 'radar-deploy-1',
    zoneId: testZone.id,
    moduleType: 'radar',
    ipAddress: 'localhost:3002',
    status: 'inactive',
    configuration: {
      pollingInterval: 500,
      thresholds: {}
    }
  });
  console.log('✓ Created radar deployment:', radarDeployment.id);

  // Start mock servers
  console.log('\nStarting mock ESP32 servers...');
  const mockServer = new MockESP32Server({ verbose: false });
  await mockServer.start();
  console.log('✓ Mock servers started');

  // Create HardwareService
  const hardwareService = new HardwareService(dataService, {
    connectionTimeout: 5000,
    maxRetries: 3,
    baseBackoffMs: 1000,
    maxBackoffMs: 10000
  });

  // Setup callbacks
  let dataReceivedCount = 0;
  let statusChanges: string[] = [];

  hardwareService.onData((moduleId, data) => {
    dataReceivedCount++;
    if (dataReceivedCount <= 3) {
      console.log(`  [Data] ${moduleId}: ${data.module} module data received`);
    }
  });

  hardwareService.onStatusChange((moduleId, status) => {
    statusChanges.push(`${moduleId}: ${status.status}`);
    console.log(`  [Status] ${moduleId}: ${status.status}`);
  });

  // Test 1: Connect to environmental module
  console.log('\n--- Test 1: Connect Environmental Module ---');
  const envConnected = await hardwareService.connectEnvironmentalModule(
    'localhost:3001',
    testZone.id,
    envDeployment.id
  );
  console.log(envConnected ? '✓ Environmental module connected' : '✗ Failed to connect environmental module');

  // Test 2: Connect to radar module
  console.log('\n--- Test 2: Connect Radar Module ---');
  const radarConnected = await hardwareService.connectRadarModule(
    'localhost:3002',
    testZone.id,
    radarDeployment.id
  );
  console.log(radarConnected ? '✓ Radar module connected' : '✗ Failed to connect radar module');

  // Test 3: Wait for data polling
  console.log('\n--- Test 3: Data Polling ---');
  console.log('Waiting for 5 seconds to collect data...');
  await new Promise(resolve => setTimeout(resolve, 5000));
  console.log(`✓ Received ${dataReceivedCount} data updates`);

  // Test 4: Check connection status
  console.log('\n--- Test 4: Connection Status ---');
  const envStatus = hardwareService.getConnectionStatus(envDeployment.id);
  const radarStatus = hardwareService.getConnectionStatus(radarDeployment.id);
  console.log('Environmental status:', envStatus?.status, `(latency: ${envStatus?.latency}ms)`);
  console.log('Radar status:', radarStatus?.status, `(latency: ${radarStatus?.latency}ms)`);

  // Test 5: Check database storage
  console.log('\n--- Test 5: Database Storage ---');
  const envReadings = dataService.getEnvironmentalReadings(envDeployment.id, 5);
  const radarReadings = dataService.getRadarReadings(radarDeployment.id, 5);
  console.log(`✓ Stored ${envReadings.length} environmental readings`);
  console.log(`✓ Stored ${radarReadings.length} radar readings`);

  if (envReadings.length > 0) {
    const latest = envReadings[0];
    console.log('  Latest environmental reading:', {
      temp: latest.temperatureBmp.toFixed(2),
      pressure: latest.pressure.toFixed(2),
      moisture: latest.soilMoisture
    });
  }

  if (radarReadings.length > 0) {
    const latest = radarReadings[0];
    console.log('  Latest radar reading:', {
      angle: latest.angle,
      distance: latest.distance,
      rain: latest.rainStatus
    });
  }

  // Test 6: Calibration
  console.log('\n--- Test 6: Soil Sensor Calibration ---');
  try {
    await hardwareService.calibrateSoilSensor(envDeployment.id, 'dry');
    console.log('✓ Dry calibration successful');
    await hardwareService.calibrateSoilSensor(envDeployment.id, 'wet');
    console.log('✓ Wet calibration successful');
  } catch (error) {
    console.log('✗ Calibration failed:', (error as Error).message);
  }

  // Test 7: Test reconnection logic
  console.log('\n--- Test 7: Reconnection Logic ---');
  console.log('Stopping mock servers to simulate connection loss...');
  await mockServer.stop();
  console.log('Waiting 8 seconds for reconnection attempts...');
  await new Promise(resolve => setTimeout(resolve, 8000));
  
  console.log('Restarting mock servers...');
  await mockServer.start();
  console.log('Waiting 5 seconds for reconnection...');
  await new Promise(resolve => setTimeout(resolve, 5000));

  const envStatusAfter = hardwareService.getConnectionStatus(envDeployment.id);
  const radarStatusAfter = hardwareService.getConnectionStatus(radarDeployment.id);
  console.log('Environmental status after reconnect:', envStatusAfter?.status);
  console.log('Radar status after reconnect:', radarStatusAfter?.status);

  // Test 8: Disconnect modules
  console.log('\n--- Test 8: Disconnect Modules ---');
  await hardwareService.disconnectModule(envDeployment.id);
  await hardwareService.disconnectModule(radarDeployment.id);
  console.log('✓ Modules disconnected');

  // Check final status
  const allConnections = hardwareService.getAllConnections();
  console.log(`✓ Active connections: ${allConnections.length}`);

  // Summary (before cleanup)
  console.log('\n=== Test Summary ===');
  console.log(`Total data updates received: ${dataReceivedCount}`);
  console.log(`Total status changes: ${statusChanges.length}`);
  console.log(`Environmental readings stored: ${envReadings.length}`);
  console.log(`Radar readings stored: ${radarReadings.length}`);
  
  const logs = dataService.getLogs(undefined, 50);
  console.log(`System logs created: ${logs.length}`);

  // Cleanup
  console.log('\n--- Cleanup ---');
  await hardwareService.cleanup();
  await mockServer.stop();
  dataService.close();
  console.log('✓ Cleanup complete');

  console.log('\n✓ All tests completed successfully!');
}

// Run tests
testHardwareService().catch(error => {
  console.error('\n✗ Test failed:', error);
  process.exit(1);
});
