# ConfigurationPanel Integration Guide

## Quick Start

### 1. Import the Component

```tsx
import { ConfigurationPanel } from './components/ConfigurationPanel';
```

### 2. Add to Your Application

```tsx
function App() {
  return (
    <div className="app">
      <ConfigurationPanel />
    </div>
  );
}
```

### 3. With Zone Filter (Optional)

```tsx
function ZoneConfiguration({ zoneId }: { zoneId: string }) {
  return (
    <div className="zone-config">
      <h1>Configure Zone: {zoneId}</h1>
      <ConfigurationPanel zoneId={zoneId} />
    </div>
  );
}
```

## Integration with Existing App.tsx

If you want to add the ConfigurationPanel to the existing application, you can add it as a new view/tab:

```tsx
import React, { useState } from 'react';
import { MineMap } from './components/MineMap';
import { SensorDashboard } from './components/SensorDashboard';
import { RiskPrediction } from './components/RiskPrediction';
import { ConfigurationPanel } from './components/ConfigurationPanel';

function App() {
  const [activeView, setActiveView] = useState<'map' | 'sensors' | 'predictions' | 'config'>('map');
  const [selectedZone, setSelectedZone] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Navigation */}
      <nav className="bg-white shadow-lg">
        <div className="container mx-auto px-4">
          <div className="flex space-x-4 py-4">
            <button
              onClick={() => setActiveView('map')}
              className={`px-4 py-2 rounded ${
                activeView === 'map' ? 'bg-blue-500 text-white' : 'bg-gray-200'
              }`}
            >
              Mine Map
            </button>
            <button
              onClick={() => setActiveView('sensors')}
              className={`px-4 py-2 rounded ${
                activeView === 'sensors' ? 'bg-blue-500 text-white' : 'bg-gray-200'
              }`}
            >
              Sensors
            </button>
            <button
              onClick={() => setActiveView('predictions')}
              className={`px-4 py-2 rounded ${
                activeView === 'predictions' ? 'bg-blue-500 text-white' : 'bg-gray-200'
              }`}
            >
              Predictions
            </button>
            <button
              onClick={() => setActiveView('config')}
              className={`px-4 py-2 rounded ${
                activeView === 'config' ? 'bg-blue-500 text-white' : 'bg-gray-200'
              }`}
            >
              Configuration
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {activeView === 'map' && (
          <MineMap
            zones={[]}
            selectedZone={selectedZone}
            onZoneSelect={setSelectedZone}
            deployedSensors={[]}
          />
        )}

        {activeView === 'sensors' && selectedZone && (
          <SensorDashboard
            zoneId={selectedZone}
            environmentalData={null}
            radarData={null}
            connectionStatus={{
              moduleId: '',
              connected: false,
              lastSeen: new Date(),
              latency: 0,
              errorCount: 0,
              status: 'disconnected'
            }}
          />
        )}

        {activeView === 'predictions' && selectedZone && (
          <RiskPrediction
            zoneId={selectedZone}
            prediction={null}
            historicalPredictions={[]}
          />
        )}

        {activeView === 'config' && (
          <ConfigurationPanel zoneId={selectedZone || undefined} />
        )}
      </main>
    </div>
  );
}

export default App;
```

## Testing the Component

### 1. Start the Mock ESP32 Server

```bash
npm run mock-esp32
```

This starts two mock ESP32 modules:
- Environmental module: http://localhost:3001
- Radar module: http://localhost:3002

### 2. Start the Application

```bash
npm run dev
```

### 3. Test Module Connection

1. Navigate to Configuration view
2. Click "Add Module"
3. Select "Environmental Sensor"
4. Enter IP: `localhost:3001`
5. Click "Test" - should show success
6. Enter Zone ID: `zone-1`
7. Click "Connect Module"
8. Verify module appears in the list

### 4. Test Calibration

1. Find the connected environmental module
2. Click "Cal. Dry" - should show success
3. Click "Cal. Wet" - should show success

### 5. Test Configuration Changes

1. Switch to "Thresholds" tab
2. Change vibration threshold to 60
3. Click "Save Configuration"
4. Verify "✓ Saved" appears
5. Check `config.json` file for changes

## Styling Customization

The component uses TailwindCSS. To customize colors:

```tsx
// Change primary color from blue to purple
className="bg-blue-500" → className="bg-purple-500"
className="text-blue-600" → className="text-purple-600"
```

## Event Handling

The component automatically listens to IPC events:
- `connection-status-changed`: Updates module status
- `sensor-data-received`: Updates module health

No additional setup required - events are handled by Zustand stores.

## Troubleshooting

### Module Won't Connect
- Verify IP address is correct
- Check ESP32 module is running
- Test connection first before connecting
- Check network connectivity

### Calibration Fails
- Ensure module is environmental type
- Verify module is connected
- Check module is responding to requests

### Configuration Won't Save
- Check file permissions for config.json
- Verify Electron main process is running
- Check console for error messages

## Advanced Usage

### Custom Validation

Add custom validation for IP addresses:

```tsx
const validateCustomIP = (ip: string): boolean => {
  // Add your custom validation logic
  return validateIP(ip) && ip.startsWith('192.168.');
};
```

### Custom Thresholds

Add additional threshold types in ThresholdsTab component.

### Network Scanning

Future enhancement: Add network scanning to discover modules automatically.

## API Reference

### Props

| Prop | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| zoneId | string | No | undefined | Filter modules by zone |

### IPC Methods Used

- `connectModule(config)` - Connect to module
- `disconnectModule(moduleId)` - Disconnect module
- `calibrateSoilSensor(moduleId, type)` - Calibrate sensor
- `updateConfiguration(config)` - Save configuration

### Store Methods Used

- `useSensorDeploymentsStore.deployments` - Get all deployments
- `useSensorDeploymentsStore.connectionStatuses` - Get connection statuses
- `useConfigStore.config` - Get current configuration
- `useConfigStore.updateHardwareConfig()` - Update hardware settings
- `useConfigStore.updateAlertsConfig()` - Update alert settings
- `useConfigStore.markClean()` - Mark config as saved

## Support

For issues or questions:
1. Check TASK-10-VERIFICATION.md for detailed testing steps
2. Review ConfigurationPanel.README.md for feature documentation
3. Check console for error messages
4. Verify IPC handlers are properly set up in main process
