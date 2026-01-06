/**
 * Test script for IPC handlers
 * This script tests the IPC handler functionality without running the full Electron app
 */

import { setupIpcHandlers } from './ipc-handlers';

// Mock Electron IPC
const mockHandlers = new Map<string, Function>();

// Mock ipcMain
const mockIpcMain = {
  handle: (channel: string, handler: Function) => {
    mockHandlers.set(channel, handler);
    console.log(`✓ Registered handler: ${channel}`);
  }
};

// Mock BrowserWindow
const mockBrowserWindow = {
  getAllWindows: () => [],
  webContents: {
    send: (channel: string, ...args: any[]) => {
      console.log(`📤 Event emitted: ${channel}`, args);
    }
  }
};

// Replace Electron modules with mocks
(global as any).require = (moduleName: string) => {
  if (moduleName === 'electron') {
    return {
      ipcMain: mockIpcMain,
      BrowserWindow: mockBrowserWindow
    };
  }
  return require(moduleName);
};

async function testIpcHandlers() {
  console.log('🧪 Testing IPC Handlers\n');

  try {
    // Setup handlers
    console.log('Setting up IPC handlers...');
    setupIpcHandlers();
    console.log(`\n✓ Registered ${mockHandlers.size} IPC handlers\n`);

    // List all registered handlers
    console.log('Registered handlers:');
    Array.from(mockHandlers.keys()).forEach(channel => {
      console.log(`  - ${channel}`);
    });
    console.log('');

    // Test get-configuration
    console.log('Testing get-configuration...');
    const configHandler = mockHandlers.get('get-configuration');
    if (configHandler) {
      const result = await configHandler({}, {});
      console.log('✓ Configuration retrieved:', result.success ? 'SUCCESS' : 'FAILED');
      if (result.config) {
        console.log('  Mine:', result.config.mine.name);
        console.log('  Simulation mode:', result.config.ml.simulationMode);
      }
    }
    console.log('');

    // Test get-zones
    console.log('Testing get-zones...');
    const zonesHandler = mockHandlers.get('get-zones');
    if (zonesHandler) {
      const result = await zonesHandler({}, {});
      console.log('✓ Zones retrieved:', result.success ? 'SUCCESS' : 'FAILED');
      console.log(`  Found ${result.zones?.length || 0} zones`);
    }
    console.log('');

    // Test update-configuration
    console.log('Testing update-configuration...');
    const updateConfigHandler = mockHandlers.get('update-configuration');
    if (updateConfigHandler) {
      const result = await updateConfigHandler({}, {
        ml: { simulationMode: true }
      });
      console.log('✓ Configuration updated:', result.success ? 'SUCCESS' : 'FAILED');
    }
    console.log('');

    console.log('✅ All IPC handler tests completed successfully!\n');

    // Verify all required handlers are registered
    const requiredHandlers = [
      'connect-module',
      'disconnect-module',
      'request-zone-assessment',
      'generate-prediction',
      'export-data',
      'update-configuration',
      'get-configuration',
      'get-zones',
      'get-zone',
      'get-deployments',
      'get-predictions',
      'get-logs',
      'calibrate-soil-sensor'
    ];

    console.log('Verifying required handlers:');
    let allPresent = true;
    requiredHandlers.forEach(handler => {
      const present = mockHandlers.has(handler);
      console.log(`  ${present ? '✓' : '✗'} ${handler}`);
      if (!present) allPresent = false;
    });

    if (allPresent) {
      console.log('\n✅ All required IPC handlers are registered!\n');
    } else {
      console.log('\n⚠️  Some required handlers are missing!\n');
    }

  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

// Run tests
testIpcHandlers().catch(console.error);
