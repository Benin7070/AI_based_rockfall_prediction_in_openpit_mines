/**
 * Test script for HealthMonitorService
 * Run with: npx tsx src/services/test-health-monitor.ts
 */

import { HealthMonitorService } from './HealthMonitorService';
import { HardwareService } from './HardwareService';
import { DataService } from './DataService';
import * as path from 'path';
import * as fs from 'fs';

// Test database path
const testDbPath = path.resolve('./data/test-health.db');

// Clean up test database if exists
if (fs.existsSync(testDbPath)) {
  fs.unlinkSync(testDbPath);
}

console.log('🧪 Testing HealthMonitorService\n');

// Initialize services
console.log('📦 Initializing services...');
const dataService = DataService.getInstance({
  databasePath: testDbPath,
  verbose: false
});

const hardwareService = new HardwareService(dataService);

const healthMonitor = new HealthMonitorService(dataService, hardwareService, {
  checkInterval: 3000, // 3 seconds for testing
  wifiThresholds: {
    good: -50,
    fair: -70,
    poor: -80
  },
  resourceThresholds: {
    cpuWarning: 70,
    cpuCritical: 90,
    memoryWarning: 80,
    memoryCritical: 95
  },
  reconnectOnFailure: true
});

console.log('✅ Services initialized\n');

// Test 1: Perform manual health check
console.log('Test 1: Manual Health Check');
console.log('─'.repeat(50));

(async () => {
  try {
    const result = await healthMonitor.performHealthCheck();
    
    console.log(`Timestamp: ${result.timestamp.toISOString()}`);
    console.log(`Overall Status: ${result.overallStatus.toUpperCase()}`);
    console.log(`Modules: ${result.modules.length}`);
    console.log(`Issues: ${result.issues.length}`);
    
    console.log('\nSystem Resources:');
    console.log(`  CPU: ${result.systemResources.cpu.usage.toFixed(1)}% (${result.systemResources.cpu.cores} cores)`);
    console.log(`  Memory: ${result.systemResources.memory.usagePercent.toFixed(1)}% (${healthMonitor.formatBytes(result.systemResources.memory.used)} / ${healthMonitor.formatBytes(result.systemResources.memory.total)})`);
    console.log(`  Network: ${result.systemResources.network.activeConnections} active connections`);
    console.log(`  Uptime: ${healthMonitor.formatUptime(result.systemResources.uptime)}`);
    
    if (result.modules.length > 0) {
      console.log('\nModule Health:');
      result.modules.forEach(module => {
        console.log(`  ${module.moduleId}:`);
        console.log(`    Type: ${module.moduleType}`);
        console.log(`    Status: ${module.status}`);
        console.log(`    Connected: ${module.connected}`);
        console.log(`    Latency: ${module.latency}ms`);
        console.log(`    WiFi: ${module.wifiRssi} dBm (${healthMonitor.getWifiQuality(module.wifiRssi)})`);
        console.log(`    Errors: ${module.errorCount}`);
        if (module.issues.length > 0) {
          console.log(`    Issues: ${module.issues.join(', ')}`);
        }
      });
    } else {
      console.log('\nNo modules connected');
    }
    
    if (result.issues.length > 0) {
      console.log('\nIssues Detected:');
      result.issues.forEach(issue => {
        const icon = issue.severity === 'critical' ? '🔴' : issue.severity === 'warning' ? '🟡' : 'ℹ️';
        console.log(`  ${icon} [${issue.severity.toUpperCase()}] ${issue.module}: ${issue.message}`);
      });
    }
    
    console.log('\n✅ Test 1 passed\n');
    
    // Test 2: Start monitoring and listen for updates
    console.log('Test 2: Automatic Health Monitoring');
    console.log('─'.repeat(50));
    
    let updateCount = 0;
    healthMonitor.on('health-check', (result) => {
      updateCount++;
      console.log(`Update ${updateCount}: Status=${result.overallStatus}, Modules=${result.modules.length}, Issues=${result.issues.length}`);
      
      if (updateCount >= 3) {
        console.log('\n✅ Test 2 passed (received 3 updates)\n');
        
        // Test 3: Test utility functions
        console.log('Test 3: Utility Functions');
        console.log('─'.repeat(50));
        
        // Test WiFi quality
        console.log('WiFi Quality Tests:');
        console.log(`  -40 dBm: ${healthMonitor.getWifiQuality(-40)}`);
        console.log(`  -60 dBm: ${healthMonitor.getWifiQuality(-60)}`);
        console.log(`  -75 dBm: ${healthMonitor.getWifiQuality(-75)}`);
        console.log(`  -85 dBm: ${healthMonitor.getWifiQuality(-85)}`);
        
        // Test byte formatting
        console.log('\nByte Formatting Tests:');
        console.log(`  1024 bytes: ${healthMonitor.formatBytes(1024)}`);
        console.log(`  1048576 bytes: ${healthMonitor.formatBytes(1048576)}`);
        console.log(`  1073741824 bytes: ${healthMonitor.formatBytes(1073741824)}`);
        
        // Test uptime formatting
        console.log('\nUptime Formatting Tests:');
        console.log(`  30 seconds: ${healthMonitor.formatUptime(30)}`);
        console.log(`  3600 seconds: ${healthMonitor.formatUptime(3600)}`);
        console.log(`  86400 seconds: ${healthMonitor.formatUptime(86400)}`);
        console.log(`  90061 seconds: ${healthMonitor.formatUptime(90061)}`);
        
        // Test health summary
        console.log('\nHealth Summary:');
        console.log(`  ${healthMonitor.getHealthSummary(result)}`);
        
        console.log('\n✅ Test 3 passed\n');
        
        // Cleanup
        console.log('🧹 Cleaning up...');
        healthMonitor.stop();
        dataService.close();
        
        // Remove test database
        if (fs.existsSync(testDbPath)) {
          fs.unlinkSync(testDbPath);
        }
        
        console.log('✅ All tests passed!\n');
        process.exit(0);
      }
    });
    
    console.log('Starting health monitoring (will run 3 checks)...\n');
    healthMonitor.start();
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
})();

// Handle process termination
process.on('SIGINT', () => {
  console.log('\n\n🛑 Interrupted, cleaning up...');
  healthMonitor.stop();
  dataService.close();
  if (fs.existsSync(testDbPath)) {
    fs.unlinkSync(testDbPath);
  }
  process.exit(0);
});
