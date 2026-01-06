/**
 * Test script for Configuration System
 * 
 * This script tests:
 * - Configuration loading and saving
 * - Configuration validation
 * - Configuration backup and restore
 * - Configuration export and import
 * - Configuration migration
 */

import { ConfigurationService, ConfigurationValidationError } from './ConfigurationService';
import * as fs from 'fs';
import * as path from 'path';

// Mock Electron app for testing
const mockApp = {
  getPath: (name: string) => {
    if (name === 'userData') {
      return path.join(__dirname, '../../data/test-config');
    }
    return '';
  }
};

// Replace electron app with mock
jest.mock('electron', () => ({
  app: mockApp
}));

console.log('=== Configuration System Test ===\n');

// Ensure test directory exists
const testDir = path.join(__dirname, '../../data/test-config');
if (!fs.existsSync(testDir)) {
  fs.mkdirSync(testDir, { recursive: true });
}

// Clean up any existing test files
const configPath = path.join(testDir, 'config.json');
const backupPath = path.join(testDir, 'config.backup.json');
if (fs.existsSync(configPath)) fs.unlinkSync(configPath);
if (fs.existsSync(backupPath)) fs.unlinkSync(backupPath);

// Test 1: Load default configuration
console.log('Test 1: Load default configuration');
try {
  const configService = new ConfigurationService();
  const config = configService.loadConfig();
  
  console.log('✓ Default configuration loaded');
  console.log('  Mine name:', config.mine.name);
  console.log('  Version:', config.version);
  console.log('  Setup completed:', config.setupCompleted);
  console.log('  Hardware polling intervals:', config.hardware.pollingIntervals);
} catch (error) {
  console.error('✗ Failed to load default configuration:', error);
}

console.log('\nTest 2: Save configuration');
try {
  const configService = new ConfigurationService();
  
  configService.saveConfig({
    mine: {
      name: 'Test Mine',
      mapCenter: [45.0, -110.0],
      zones: []
    }
  });
  
  const config = configService.loadConfig();
  if (config.mine.name === 'Test Mine') {
    console.log('✓ Configuration saved and loaded successfully');
    console.log('  Mine name:', config.mine.name);
    console.log('  Map center:', config.mine.mapCenter);
  } else {
    console.error('✗ Configuration not saved correctly');
  }
} catch (error) {
  console.error('✗ Failed to save configuration:', error);
}

console.log('\nTest 3: Configuration validation');
try {
  const configService = new ConfigurationService();
  
  // Test invalid polling interval
  try {
    configService.saveConfig({
      hardware: {
        pollingIntervals: {
          environmental: 50, // Too low
          radar: 500
        },
        connectionTimeout: 5000,
        maxRetries: 3
      }
    });
    console.error('✗ Validation should have failed for invalid polling interval');
  } catch (error) {
    if (error instanceof ConfigurationValidationError) {
      console.log('✓ Validation correctly rejected invalid polling interval');
      console.log('  Error:', error.message);
      console.log('  Field:', error.field);
    } else {
      throw error;
    }
  }
  
  // Test invalid confidence threshold
  try {
    configService.saveConfig({
      ml: {
        simulationMode: true,
        modelEndpoint: 'http://localhost:5000',
        confidenceThreshold: 1.5 // Too high
      }
    });
    console.error('✗ Validation should have failed for invalid confidence threshold');
  } catch (error) {
    if (error instanceof ConfigurationValidationError) {
      console.log('✓ Validation correctly rejected invalid confidence threshold');
      console.log('  Error:', error.message);
    } else {
      throw error;
    }
  }
  
  // Test valid configuration
  configService.saveConfig({
    hardware: {
      pollingIntervals: {
        environmental: 1000,
        radar: 500
      },
      connectionTimeout: 5000,
      maxRetries: 3
    }
  });
  console.log('✓ Valid configuration accepted');
  
} catch (error) {
  console.error('✗ Validation test failed:', error);
}

console.log('\nTest 4: Configuration backup and restore');
try {
  const configService = new ConfigurationService();
  
  // Save initial config
  configService.saveConfig({
    mine: {
      name: 'Original Mine',
      mapCenter: [40.0, -112.0],
      zones: []
    }
  });
  
  // Create backup
  configService.createBackup();
  console.log('✓ Backup created');
  
  // Modify config
  configService.saveConfig({
    mine: {
      name: 'Modified Mine',
      mapCenter: [41.0, -113.0],
      zones: []
    }
  });
  
  let config = configService.loadConfig();
  console.log('  Modified mine name:', config.mine.name);
  
  // Restore from backup
  configService.restoreFromBackup();
  config = configService.loadConfig();
  
  if (config.mine.name === 'Original Mine') {
    console.log('✓ Configuration restored from backup');
    console.log('  Restored mine name:', config.mine.name);
  } else {
    console.error('✗ Restore failed');
  }
  
} catch (error) {
  console.error('✗ Backup/restore test failed:', error);
}

console.log('\nTest 5: Configuration export and import');
try {
  const configService = new ConfigurationService();
  const exportPath = path.join(testDir, 'export-test.json');
  
  // Save config
  configService.saveConfig({
    mine: {
      name: 'Export Test Mine',
      mapCenter: [42.0, -114.0],
      zones: []
    },
    alerts: {
      enableSound: false,
      enableNotifications: true,
      criticalThresholds: {
        vibration: 75,
        deformation: 15,
        timeToEvent: 48
      }
    }
  });
  
  // Export
  configService.exportConfigToFile(exportPath);
  console.log('✓ Configuration exported');
  
  // Modify config
  configService.saveConfig({
    mine: {
      name: 'Different Mine',
      mapCenter: [43.0, -115.0],
      zones: []
    }
  });
  
  // Import
  configService.importConfigFromFile(exportPath);
  const config = configService.loadConfig();
  
  if (config.mine.name === 'Export Test Mine' && config.alerts.criticalThresholds.vibration === 75) {
    console.log('✓ Configuration imported successfully');
    console.log('  Imported mine name:', config.mine.name);
    console.log('  Imported vibration threshold:', config.alerts.criticalThresholds.vibration);
  } else {
    console.error('✗ Import failed');
  }
  
  // Clean up export file
  if (fs.existsSync(exportPath)) {
    fs.unlinkSync(exportPath);
  }
  
} catch (error) {
  console.error('✗ Export/import test failed:', error);
}

console.log('\nTest 6: Configuration migration');
try {
  const configService = new ConfigurationService();
  
  // Create legacy format config
  const legacyConfig = {
    setupCompleted: true,
    mineName: 'Legacy Mine', // Old format
    mapCenter: [44.0, -116.0], // Old format
    version: '0.0.0'
  };
  
  // Write legacy config directly
  fs.writeFileSync(configPath, JSON.stringify(legacyConfig, null, 2));
  
  // Load config (should trigger migration)
  const migratedConfig = configService.loadConfig();
  
  if (migratedConfig.mine && migratedConfig.mine.name === 'Legacy Mine' && migratedConfig.version === '1.0.0') {
    console.log('✓ Configuration migrated successfully');
    console.log('  Migrated to version:', migratedConfig.version);
    console.log('  Mine config structure:', migratedConfig.mine);
  } else {
    console.error('✗ Migration failed');
    console.log('  Config:', migratedConfig);
  }
  
} catch (error) {
  console.error('✗ Migration test failed:', error);
}

console.log('\nTest 7: System configuration methods');
try {
  const configService = new ConfigurationService();
  
  // Update system config
  configService.updateSystemConfig({
    hardware: {
      pollingIntervals: {
        environmental: 2000,
        radar: 1000
      },
      connectionTimeout: 10000,
      maxRetries: 5
    }
  });
  
  // Get system config
  const systemConfig = configService.getSystemConfig();
  
  if (systemConfig.hardware.pollingIntervals.environmental === 2000) {
    console.log('✓ System configuration updated');
    console.log('  Environmental interval:', systemConfig.hardware.pollingIntervals.environmental);
    console.log('  Connection timeout:', systemConfig.hardware.connectionTimeout);
  } else {
    console.error('✗ System configuration update failed');
  }
  
} catch (error) {
  console.error('✗ System configuration test failed:', error);
}

console.log('\nTest 8: First launch detection');
try {
  const configService = new ConfigurationService();
  
  // Reset config
  configService.resetConfig();
  
  if (configService.isFirstLaunch()) {
    console.log('✓ First launch detected correctly');
  } else {
    console.error('✗ First launch detection failed');
  }
  
  // Complete setup
  configService.completeSetup('Setup Complete Mine', [45.5, -117.5]);
  
  if (!configService.isFirstLaunch()) {
    console.log('✓ Setup completion detected correctly');
    const config = configService.loadConfig();
    console.log('  Setup completed:', config.setupCompleted);
    console.log('  Mine name:', config.mine.name);
  } else {
    console.error('✗ Setup completion detection failed');
  }
  
} catch (error) {
  console.error('✗ First launch test failed:', error);
}

console.log('\n=== All Configuration Tests Complete ===');

// Clean up test files
try {
  if (fs.existsSync(configPath)) fs.unlinkSync(configPath);
  if (fs.existsSync(backupPath)) fs.unlinkSync(backupPath);
  console.log('\nTest files cleaned up');
} catch (error) {
  console.error('Error cleaning up test files:', error);
}
