/**
 * ESP32 Physical Module Integration Tests
 * 
 * This test suite is designed to test integration with actual ESP32 hardware modules.
 * 
 * PREREQUISITES:
 * 1. Environmental ESP32 module must be powered on and connected to network
 * 2. Radar ESP32 module must be powered on and connected to network
 * 3. Update the IP addresses below to match your modules
 * 4. Ensure modules are accessible from the test machine
 * 
 * USAGE:
 * npm run test:esp32-integration
 * 
 * Or run specific tests:
 * npm run test:esp32-integration -- --grep "environmental"
 * npm run test:esp32-integration -- --grep "radar"
 */

import { HardwareService } from './HardwareService';
import { DataService } from './DataService';
import type { EnvironmentalData, RadarData } from '../shared/types';

// ============================================================================
// CONFIGURATION - UPDATE THESE VALUES FOR YOUR SETUP
// ============================================================================

const TEST_CONFIG = {
  // Update these IP addresses to match your ESP32 modules
  ENVIRONMENTAL_MODULE_IP: '192.168.1.100', // Change this to your environmental module IP
  RADAR_MODULE_IP: '192.168.1.101',         // Change this to your radar module IP
  
  // Test zone configuration
  TEST_ZONE_ID: 'test-zone-1',
  TEST_ZONE_NAME: 'Integration Test Zone',
  
  // Test timeouts
  CONNECTION_TIMEOUT: 10000,      // 10 seconds
  DATA_COLLECTION_TIMEOUT: 30000, // 30 seconds
  STABILITY_TEST_DURATION: 60000, // 1 minute (use 86400000 for 24 hours)
  
  // Polling intervals
  ENVIRONMENTAL_POLL_INTERVAL: 1000, // 1 second
  RADAR_POLL_INTERVAL: 500,          // 500ms
  
  // Reconnection test
  RECONNECTION_WAIT_TIME: 5000,  // 5 seconds to wait after power cycle
  
  // Multiple module test
  MULTIPLE_MODULE_COUNT: 2,
  
  // Enable/disable specific tests
  ENABLE_LONG_RUNNING_TEST: false,  // Set to true for 24+ hour stability test
  ENABLE_RECONNECTION_TEST: false,  // Set to true for power cycle test (requires manual intervention)
  ENABLE_MULTIPLE_MODULE_TEST: false, // Set to true if you have multiple modules
};

// ============================================================================
// TEST UTILITIES
// ============================================================================

class IntegrationTestRunner {
  private dataService: DataService;
  private hardwareService: HardwareService;
  private testResults: Map<string, TestResult> = new Map();
  
  constructor() {
    this.dataService = DataService.getInstance({
      databasePath: ':memory:',
      verbose: false
    });
    this.hardwareService = new HardwareService(this.dataService, {
      connectionTimeout: TEST_CONFIG.CONNECTION_TIMEOUT,
      maxRetries: 3,
      baseBackoffMs: 1000,
      maxBackoffMs: 30000
    });
  }

  async runAllTests(): Promise<void> {
    console.log('\n========================================');
    console.log('ESP32 Physical Module Integration Tests');
    console.log('========================================\n');
    
    // Test 1: Environmental Module Connection
    await this.testEnvironmentalConnection();
    
    // Test 2: Radar Module Connection
    await this.testRadarConnection();
    
    // Test 3: Environmental Data Retrieval
    await this.testEnvironmentalDataRetrieval();
    
    // Test 4: Radar Data Retrieval
    await this.testRadarDataRetrieval();
    
    // Test 5: Sensor Calibration
    await this.testSensorCalibration();
    
    // Test 6: Long-running Stability (optional)
    if (TEST_CONFIG.ENABLE_LONG_RUNNING_TEST) {
      await this.testLongRunningStability();
    }
    
    // Test 7: Reconnection Logic (optional)
    if (TEST_CONFIG.ENABLE_RECONNECTION_TEST) {
      await this.testReconnectionLogic();
    }
    
    // Test 8: Multiple Module Deployments (optional)
    if (TEST_CONFIG.ENABLE_MULTIPLE_MODULE_TEST) {
      await this.testMultipleModules();
    }
    
    // Print summary
    this.printTestSummary();
    
    // Cleanup
    await this.cleanup();
  }

  // Test 1: Environmental Module Connection
  async testEnvironmentalConnection(): Promise<void> {
    const testName = 'Environmental Module Connection';
    console.log(`\n[TEST] ${testName}`);
    console.log(`Connecting to: ${TEST_CONFIG.ENVIRONMENTAL_MODULE_IP}`);
    
    try {
      const deploymentId = 'env-test-1';
      
      // Create deployment record
      this.dataService.createSensorDeployment({
        id: deploymentId,
        zoneId: TEST_CONFIG.TEST_ZONE_ID,
        moduleType: 'environmental',
        ipAddress: TEST_CONFIG.ENVIRONMENTAL_MODULE_IP,
        status: 'inactive',
        configuration: {
          pollingInterval: TEST_CONFIG.ENVIRONMENTAL_POLL_INTERVAL,
          thresholds: {}
        }
      });
      
      const connected = await this.hardwareService.connectEnvironmentalModule(
        TEST_CONFIG.ENVIRONMENTAL_MODULE_IP,
        TEST_CONFIG.TEST_ZONE_ID,
        deploymentId
      );
      
      if (connected) {
        const status = this.hardwareService.getConnectionStatus(deploymentId);
        console.log(`✓ Connected successfully`);
        console.log(`  Status: ${status?.status}`);
        console.log(`  Latency: ${status?.latency}ms`);
        this.recordTestResult(testName, true, 'Connection established');
      } else {
        throw new Error('Connection failed');
      }
    } catch (error) {
      console.log(`✗ Failed: ${(error as Error).message}`);
      this.recordTestResult(testName, false, (error as Error).message);
    }
  }

  // Test 2: Radar Module Connection
  async testRadarConnection(): Promise<void> {
    const testName = 'Radar Module Connection';
    console.log(`\n[TEST] ${testName}`);
    console.log(`Connecting to: ${TEST_CONFIG.RADAR_MODULE_IP}`);
    
    try {
      const deploymentId = 'radar-test-1';
      
      // Create deployment record
      this.dataService.createSensorDeployment({
        id: deploymentId,
        zoneId: TEST_CONFIG.TEST_ZONE_ID,
        moduleType: 'radar',
        ipAddress: TEST_CONFIG.RADAR_MODULE_IP,
        status: 'inactive',
        configuration: {
          pollingInterval: TEST_CONFIG.RADAR_POLL_INTERVAL,
          thresholds: {}
        }
      });
      
      const connected = await this.hardwareService.connectRadarModule(
        TEST_CONFIG.RADAR_MODULE_IP,
        TEST_CONFIG.TEST_ZONE_ID,
        deploymentId
      );
      
      if (connected) {
        const status = this.hardwareService.getConnectionStatus(deploymentId);
        console.log(`✓ Connected successfully`);
        console.log(`  Status: ${status?.status}`);
        console.log(`  Latency: ${status?.latency}ms`);
        this.recordTestResult(testName, true, 'Connection established');
      } else {
        throw new Error('Connection failed');
      }
    } catch (error) {
      console.log(`✗ Failed: ${(error as Error).message}`);
      this.recordTestResult(testName, false, (error as Error).message);
    }
  }

  // Test 3: Environmental Data Retrieval
  async testEnvironmentalDataRetrieval(): Promise<void> {
    const testName = 'Environmental Data Retrieval';
    console.log(`\n[TEST] ${testName}`);
    
    try {
      const deploymentId = 'env-test-1';
      const dataPoints: EnvironmentalData[] = [];
      const targetSamples = 10;
      
      console.log(`Collecting ${targetSamples} data samples...`);
      
      for (let i = 0; i < targetSamples; i++) {
        const data = await this.hardwareService.fetchEnvironmentalData(deploymentId);
        
        if (data) {
          dataPoints.push(data);
          console.log(`  Sample ${i + 1}/${targetSamples}: Temp=${data.environmental.temperature_bmp.toFixed(1)}°C, Pressure=${data.environmental.pressure.toFixed(1)}hPa, Moisture=${data.environmental.soil_moisture}`);
        } else {
          throw new Error(`Failed to fetch data at sample ${i + 1}`);
        }
        
        // Wait for next polling interval
        await this.sleep(TEST_CONFIG.ENVIRONMENTAL_POLL_INTERVAL);
      }
      
      // Validate data consistency
      this.validateEnvironmentalData(dataPoints);
      
      console.log(`✓ Successfully collected and validated ${dataPoints.length} samples`);
      this.recordTestResult(testName, true, `Collected ${dataPoints.length} valid samples`);
    } catch (error) {
      console.log(`✗ Failed: ${(error as Error).message}`);
      this.recordTestResult(testName, false, (error as Error).message);
    }
  }

  // Test 4: Radar Data Retrieval
  async testRadarDataRetrieval(): Promise<void> {
    const testName = 'Radar Data Retrieval';
    console.log(`\n[TEST] ${testName}`);
    
    try {
      const deploymentId = 'radar-test-1';
      const dataPoints: RadarData[] = [];
      const targetSamples = 20;
      
      console.log(`Collecting ${targetSamples} radar samples...`);
      
      for (let i = 0; i < targetSamples; i++) {
        const data = await this.hardwareService.fetchRadarData(deploymentId);
        
        if (data) {
          dataPoints.push(data);
          const distance = data.radar.current_distance !== null ? `${data.radar.current_distance}cm` : 'N/A';
          console.log(`  Sample ${i + 1}/${targetSamples}: Angle=${data.radar.current_angle}°, Distance=${distance}, Scanning=${data.radar.scanning}`);
        } else {
          throw new Error(`Failed to fetch data at sample ${i + 1}`);
        }
        
        // Wait for next polling interval
        await this.sleep(TEST_CONFIG.RADAR_POLL_INTERVAL);
      }
      
      // Validate radar data
      this.validateRadarData(dataPoints);
      
      console.log(`✓ Successfully collected and validated ${dataPoints.length} samples`);
      this.recordTestResult(testName, true, `Collected ${dataPoints.length} valid samples`);
    } catch (error) {
      console.log(`✗ Failed: ${(error as Error).message}`);
      this.recordTestResult(testName, false, (error as Error).message);
    }
  }

  // Test 5: Sensor Calibration
  async testSensorCalibration(): Promise<void> {
    const testName = 'Sensor Calibration';
    console.log(`\n[TEST] ${testName}`);
    
    try {
      const deploymentId = 'env-test-1';
      
      console.log('Testing dry calibration...');
      await this.hardwareService.calibrateSoilSensor(deploymentId, 'dry');
      console.log('✓ Dry calibration successful');
      
      await this.sleep(2000);
      
      console.log('Testing wet calibration...');
      await this.hardwareService.calibrateSoilSensor(deploymentId, 'wet');
      console.log('✓ Wet calibration successful');
      
      // Verify calibration by checking data
      await this.sleep(2000);
      const data = await this.hardwareService.fetchEnvironmentalData(deploymentId);
      
      if (data) {
        console.log(`  Current moisture reading: ${data.environmental.soil_moisture}`);
        console.log(`✓ Calibration completed and verified`);
        this.recordTestResult(testName, true, 'Calibration successful');
      } else {
        throw new Error('Failed to verify calibration');
      }
    } catch (error) {
      console.log(`✗ Failed: ${(error as Error).message}`);
      this.recordTestResult(testName, false, (error as Error).message);
    }
  }

  // Test 6: Long-running Stability Test
  async testLongRunningStability(): Promise<void> {
    const testName = 'Long-running Stability Test';
    console.log(`\n[TEST] ${testName}`);
    console.log(`Duration: ${TEST_CONFIG.STABILITY_TEST_DURATION / 1000} seconds`);
    
    try {
      const deploymentIds = ['env-test-1', 'radar-test-1'];
      const startTime = Date.now();
      const stats = {
        env: { success: 0, failures: 0, totalLatency: 0 },
        radar: { success: 0, failures: 0, totalLatency: 0 }
      };
      
      console.log('Starting stability test...');
      console.log('Press Ctrl+C to stop early\n');
      
      while (Date.now() - startTime < TEST_CONFIG.STABILITY_TEST_DURATION) {
        // Test environmental module
        try {
          const envData = await this.hardwareService.fetchEnvironmentalData(deploymentIds[0]);
          if (envData) {
            stats.env.success++;
            const status = this.hardwareService.getConnectionStatus(deploymentIds[0]);
            stats.env.totalLatency += status?.latency || 0;
          } else {
            stats.env.failures++;
          }
        } catch (error) {
          stats.env.failures++;
        }
        
        // Test radar module
        try {
          const radarData = await this.hardwareService.fetchRadarData(deploymentIds[1]);
          if (radarData) {
            stats.radar.success++;
            const status = this.hardwareService.getConnectionStatus(deploymentIds[1]);
            stats.radar.totalLatency += status?.latency || 0;
          } else {
            stats.radar.failures++;
          }
        } catch (error) {
          stats.radar.failures++;
        }
        
        // Print progress every 60 seconds
        const elapsed = Date.now() - startTime;
        if (elapsed % 60000 < 1000) {
          const minutes = Math.floor(elapsed / 60000);
          console.log(`[${minutes}m] Env: ${stats.env.success} success, ${stats.env.failures} failures | Radar: ${stats.radar.success} success, ${stats.radar.failures} failures`);
        }
        
        await this.sleep(1000);
      }
      
      // Calculate statistics
      const envAvgLatency = stats.env.success > 0 ? stats.env.totalLatency / stats.env.success : 0;
      const radarAvgLatency = stats.radar.success > 0 ? stats.radar.totalLatency / stats.radar.success : 0;
      const envSuccessRate = (stats.env.success / (stats.env.success + stats.env.failures)) * 100;
      const radarSuccessRate = (stats.radar.success / (stats.radar.success + stats.radar.failures)) * 100;
      
      console.log('\n--- Stability Test Results ---');
      console.log(`Environmental Module:`);
      console.log(`  Success: ${stats.env.success}, Failures: ${stats.env.failures}`);
      console.log(`  Success Rate: ${envSuccessRate.toFixed(2)}%`);
      console.log(`  Avg Latency: ${envAvgLatency.toFixed(2)}ms`);
      console.log(`Radar Module:`);
      console.log(`  Success: ${stats.radar.success}, Failures: ${stats.radar.failures}`);
      console.log(`  Success Rate: ${radarSuccessRate.toFixed(2)}%`);
      console.log(`  Avg Latency: ${radarAvgLatency.toFixed(2)}ms`);
      
      if (envSuccessRate >= 95 && radarSuccessRate >= 95) {
        console.log(`✓ Stability test passed (>95% success rate)`);
        this.recordTestResult(testName, true, `Env: ${envSuccessRate.toFixed(2)}%, Radar: ${radarSuccessRate.toFixed(2)}%`);
      } else {
        throw new Error(`Success rate below threshold: Env=${envSuccessRate.toFixed(2)}%, Radar=${radarSuccessRate.toFixed(2)}%`);
      }
    } catch (error) {
      console.log(`✗ Failed: ${(error as Error).message}`);
      this.recordTestResult(testName, false, (error as Error).message);
    }
  }

  // Test 7: Reconnection Logic
  async testReconnectionLogic(): Promise<void> {
    const testName = 'Reconnection Logic (Power Cycle)';
    console.log(`\n[TEST] ${testName}`);
    console.log('⚠️  This test requires manual intervention');
    
    try {
      const deploymentId = 'env-test-1';
      
      // Verify initial connection
      console.log('1. Verifying initial connection...');
      const initialData = await this.hardwareService.fetchEnvironmentalData(deploymentId);
      if (!initialData) {
        throw new Error('Module not connected initially');
      }
      console.log('✓ Initial connection verified');
      
      // Prompt for power cycle
      console.log('\n2. Please POWER OFF the environmental module now');
      console.log('   Waiting 10 seconds for you to disconnect power...');
      await this.sleep(10000);
      
      // Verify disconnection
      console.log('3. Verifying disconnection...');
      let disconnected = false;
      for (let i = 0; i < 5; i++) {
        const data = await this.hardwareService.fetchEnvironmentalData(deploymentId);
        if (!data) {
          disconnected = true;
          break;
        }
        await this.sleep(1000);
      }
      
      if (!disconnected) {
        throw new Error('Module still responding - please ensure it is powered off');
      }
      console.log('✓ Disconnection detected');
      
      // Prompt for power on
      console.log('\n4. Please POWER ON the environmental module now');
      console.log('   Waiting for automatic reconnection...');
      
      // Wait for reconnection (up to 60 seconds)
      let reconnected = false;
      const maxWaitTime = 60000;
      const startTime = Date.now();
      
      while (Date.now() - startTime < maxWaitTime) {
        const status = this.hardwareService.getConnectionStatus(deploymentId);
        if (status?.connected) {
          reconnected = true;
          console.log(`✓ Reconnection successful after ${((Date.now() - startTime) / 1000).toFixed(1)}s`);
          break;
        }
        await this.sleep(2000);
        process.stdout.write('.');
      }
      
      if (!reconnected) {
        throw new Error('Reconnection failed within timeout period');
      }
      
      // Verify data flow resumed
      console.log('5. Verifying data flow...');
      const resumedData = await this.hardwareService.fetchEnvironmentalData(deploymentId);
      if (!resumedData) {
        throw new Error('Data flow not resumed after reconnection');
      }
      console.log('✓ Data flow resumed successfully');
      
      console.log(`✓ Reconnection test passed`);
      this.recordTestResult(testName, true, 'Automatic reconnection successful');
    } catch (error) {
      console.log(`✗ Failed: ${(error as Error).message}`);
      this.recordTestResult(testName, false, (error as Error).message);
    }
  }

  // Test 8: Multiple Module Deployments
  async testMultipleModules(): Promise<void> {
    const testName = 'Multiple Module Deployments';
    console.log(`\n[TEST] ${testName}`);
    console.log(`Testing ${TEST_CONFIG.MULTIPLE_MODULE_COUNT} modules simultaneously`);
    
    try {
      // Note: This test assumes you have multiple modules available
      // Update the configuration with additional module IPs
      
      const modules = [
        { id: 'env-multi-1', type: 'environmental' as const, ip: TEST_CONFIG.ENVIRONMENTAL_MODULE_IP },
        { id: 'radar-multi-1', type: 'radar' as const, ip: TEST_CONFIG.RADAR_MODULE_IP }
      ];
      
      // Connect all modules
      console.log('Connecting all modules...');
      for (const module of modules) {
        this.dataService.createSensorDeployment({
          id: module.id,
          zoneId: TEST_CONFIG.TEST_ZONE_ID,
          moduleType: module.type,
          ipAddress: module.ip,
          status: 'inactive',
          configuration: {
            pollingInterval: module.type === 'environmental' ? 1000 : 500,
            thresholds: {}
          }
        });
        
        if (module.type === 'environmental') {
          await this.hardwareService.connectEnvironmentalModule(module.ip, TEST_CONFIG.TEST_ZONE_ID, module.id);
        } else {
          await this.hardwareService.connectRadarModule(module.ip, TEST_CONFIG.TEST_ZONE_ID, module.id);
        }
        
        console.log(`  ✓ Connected ${module.type} module: ${module.id}`);
      }
      
      // Collect data from all modules simultaneously
      console.log('\nCollecting data from all modules...');
      const iterations = 10;
      
      for (let i = 0; i < iterations; i++) {
        const results = await Promise.all(
          modules.map(async (module) => {
            if (module.type === 'environmental') {
              return this.hardwareService.fetchEnvironmentalData(module.id);
            } else {
              return this.hardwareService.fetchRadarData(module.id);
            }
          })
        );
        
        const allSuccess = results.every(r => r !== null);
        if (!allSuccess) {
          throw new Error(`Failed to fetch data from all modules at iteration ${i + 1}`);
        }
        
        console.log(`  Iteration ${i + 1}/${iterations}: All modules responding`);
        await this.sleep(1000);
      }
      
      console.log(`✓ Multiple module test passed`);
      this.recordTestResult(testName, true, `${modules.length} modules working simultaneously`);
    } catch (error) {
      console.log(`✗ Failed: ${(error as Error).message}`);
      this.recordTestResult(testName, false, (error as Error).message);
    }
  }

  // Validation Methods
  private validateEnvironmentalData(dataPoints: EnvironmentalData[]): void {
    if (dataPoints.length === 0) {
      throw new Error('No data points to validate');
    }
    
    // Check for reasonable value ranges
    for (const data of dataPoints) {
      if (data.environmental.temperature_bmp < -40 || data.environmental.temperature_bmp > 85) {
        throw new Error(`Temperature out of range: ${data.environmental.temperature_bmp}°C`);
      }
      
      if (data.environmental.pressure < 300 || data.environmental.pressure > 1100) {
        throw new Error(`Pressure out of range: ${data.environmental.pressure}hPa`);
      }
      
      if (data.environmental.soil_moisture < 0 || data.environmental.soil_moisture > 4095) {
        throw new Error(`Soil moisture out of range: ${data.environmental.soil_moisture}`);
      }
      
      // Check sensor status
      if (!data.status.bmp_connected) {
        throw new Error('BMP280 sensor not connected');
      }
      
      if (!data.status.mpu_connected) {
        throw new Error('MPU6500 sensor not connected');
      }
    }
    
    // Check for data variation (not stuck values)
    const temps = dataPoints.map(d => d.environmental.temperature_bmp);
    const uniqueTemps = new Set(temps);
    if (uniqueTemps.size === 1 && dataPoints.length > 5) {
      console.warn('⚠️  Warning: Temperature values not changing (may be normal in stable environment)');
    }
  }

  private validateRadarData(dataPoints: RadarData[]): void {
    if (dataPoints.length === 0) {
      throw new Error('No data points to validate');
    }
    
    // Check for reasonable value ranges
    for (const data of dataPoints) {
      if (data.radar.current_angle < 0 || data.radar.current_angle > 180) {
        throw new Error(`Angle out of range: ${data.radar.current_angle}°`);
      }
      
      if (data.radar.current_distance !== null) {
        if (data.radar.current_distance < 0 || data.radar.current_distance > 400) {
          throw new Error(`Distance out of range: ${data.radar.current_distance}cm`);
        }
      }
      
      // Check sensor status
      if (!data.radar.servo_connected) {
        throw new Error('Servo not connected');
      }
      
      if (!data.radar.ultrasonic_connected) {
        throw new Error('Ultrasonic sensor not connected');
      }
      
      if (!data.rain.connected) {
        throw new Error('Rain sensor not connected');
      }
    }
    
    // Check for angle variation (servo should be moving)
    const angles = dataPoints.map(d => d.radar.current_angle);
    const uniqueAngles = new Set(angles);
    if (uniqueAngles.size < 3 && dataPoints.length > 10) {
      console.warn('⚠️  Warning: Limited angle variation detected (servo may not be scanning)');
    }
  }

  // Utility Methods
  private recordTestResult(testName: string, passed: boolean, details: string): void {
    this.testResults.set(testName, { passed, details });
  }

  private printTestSummary(): void {
    console.log('\n========================================');
    console.log('Test Summary');
    console.log('========================================\n');
    
    let passedCount = 0;
    let failedCount = 0;
    
    this.testResults.forEach((result, testName) => {
      const status = result.passed ? '✓ PASS' : '✗ FAIL';
      console.log(`${status}: ${testName}`);
      console.log(`       ${result.details}`);
      
      if (result.passed) {
        passedCount++;
      } else {
        failedCount++;
      }
    });
    
    console.log(`\nTotal: ${this.testResults.size} tests`);
    console.log(`Passed: ${passedCount}`);
    console.log(`Failed: ${failedCount}`);
    console.log(`Success Rate: ${((passedCount / this.testResults.size) * 100).toFixed(1)}%`);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private async cleanup(): Promise<void> {
    console.log('\nCleaning up...');
    await this.hardwareService.cleanup();
    console.log('Cleanup complete');
  }
}

interface TestResult {
  passed: boolean;
  details: string;
}

// ============================================================================
// MAIN EXECUTION
// ============================================================================

async function main() {
  console.log('ESP32 Physical Module Integration Test Suite');
  console.log('==============================================\n');
  console.log('Configuration:');
  console.log(`  Environmental Module IP: ${TEST_CONFIG.ENVIRONMENTAL_MODULE_IP}`);
  console.log(`  Radar Module IP: ${TEST_CONFIG.RADAR_MODULE_IP}`);
  console.log(`  Long-running test: ${TEST_CONFIG.ENABLE_LONG_RUNNING_TEST ? 'ENABLED' : 'DISABLED'}`);
  console.log(`  Reconnection test: ${TEST_CONFIG.ENABLE_RECONNECTION_TEST ? 'ENABLED' : 'DISABLED'}`);
  console.log(`  Multiple module test: ${TEST_CONFIG.ENABLE_MULTIPLE_MODULE_TEST ? 'ENABLED' : 'DISABLED'}`);
  console.log('\n⚠️  Make sure your ESP32 modules are powered on and accessible!\n');
  
  const runner = new IntegrationTestRunner();
  
  try {
    await runner.runAllTests();
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Test suite failed:', error);
    process.exit(1);
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  main();
}

export { IntegrationTestRunner, TEST_CONFIG };
