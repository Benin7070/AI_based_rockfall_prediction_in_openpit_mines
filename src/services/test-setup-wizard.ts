/**
 * Test script for Setup Wizard functionality
 * 
 * This script tests the ConfigurationService and setup wizard flow
 */

import { getConfigurationService } from './ConfigurationService';
import { app } from 'electron';

// Mock app.getPath for testing
if (!app.isReady()) {
  (app as any).getPath = () => './test-data';
}

async function testSetupWizard() {
  console.log('=== Setup Wizard Test ===\n');
  
  const configService = getConfigurationService();
  
  // Test 1: Check first launch
  console.log('Test 1: Check first launch');
  const isFirst = configService.isFirstLaunch();
  console.log(`Is first launch: ${isFirst}`);
  console.log('✓ First launch check completed\n');
  
  // Test 2: Load default configuration
  console.log('Test 2: Load default configuration');
  const defaultConfig = configService.loadConfig();
  console.log('Default configuration:', JSON.stringify(defaultConfig, null, 2));
  console.log('✓ Default configuration loaded\n');
  
  // Test 3: Complete setup
  console.log('Test 3: Complete setup');
  configService.completeSetup('Test Mine', [40.5, -112.15]);
  const updatedConfig = configService.loadConfig();
  console.log('Updated configuration:', JSON.stringify(updatedConfig, null, 2));
  console.log(`Setup completed: ${updatedConfig.setupCompleted}`);
  console.log('✓ Setup completed\n');
  
  // Test 4: Check first launch after setup
  console.log('Test 4: Check first launch after setup');
  const isFirstAfterSetup = configService.isFirstLaunch();
  console.log(`Is first launch after setup: ${isFirstAfterSetup}`);
  console.log('✓ First launch check after setup completed\n');
  
  // Test 5: Export configuration
  console.log('Test 5: Export configuration');
  const exported = configService.exportConfig();
  console.log('Exported configuration:', exported);
  console.log('✓ Configuration exported\n');
  
  // Test 6: Reset configuration
  console.log('Test 6: Reset configuration');
  configService.resetConfig();
  const isFirstAfterReset = configService.isFirstLaunch();
  console.log(`Is first launch after reset: ${isFirstAfterReset}`);
  console.log('✓ Configuration reset\n');
  
  // Test 7: Import configuration
  console.log('Test 7: Import configuration');
  configService.importConfig(exported);
  const importedConfig = configService.loadConfig();
  console.log('Imported configuration:', JSON.stringify(importedConfig, null, 2));
  console.log('✓ Configuration imported\n');
  
  console.log('=== All tests completed successfully ===');
}

// Run tests
testSetupWizard().catch(console.error);
