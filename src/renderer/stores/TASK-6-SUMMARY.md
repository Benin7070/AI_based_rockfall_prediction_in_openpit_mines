# Task 6: State Management with Zustand - Implementation Summary

## Overview
Implemented comprehensive state management using Zustand for the Rockfall Prediction System. Created five specialized stores to manage different aspects of the application state, along with IPC event listeners to keep stores synchronized with the main process.

## Implemented Stores

### 1. useZonesStore (`useZonesStore.ts`)
Manages mine zones and their risk assessments.

**State:**
- `zones`: Array of all zones with risk levels
- `selectedZoneId`: Currently selected zone
- `loading` and `error`: UI state management

**Key Actions:**
- `setZones`, `addZone`, `updateZone`, `removeZone`
- `selectZone` for zone selection
- `reset` for state cleanup

### 2. useSensorDeploymentsStore (`useSensorDeploymentsStore.ts`)
Manages sensor module deployments and connection statuses.

**State:**
- `deployments`: Array of sensor deployments
- `connectionStatuses`: Map of module IDs to connection statuses
- `loading` and `error`: UI state management

**Key Actions:**
- `setDeployments`, `addDeployment`, `updateDeployment`, `removeDeployment`
- `updateConnectionStatus` for real-time connection tracking
- `getDeploymentsByZone`, `getDeploymentById` for queries
- `reset` for state cleanup

### 3. useSensorDataStore (`useSensorDataStore.ts`)
Manages real-time sensor data from environmental and radar modules.

**State:**
- `environmentalData`: Map of latest environmental readings per module
- `radarData`: Map of latest radar readings per module
- `historicalEnvironmental`: Historical environmental data (last 100 readings)
- `historicalRadar`: Historical radar data (last 100 readings)
- `maxHistorySize`: Configurable history buffer size

**Key Actions:**
- `updateEnvironmentalData`, `updateRadarData` for real-time updates
- `getLatestEnvironmentalData`, `getLatestRadarData` for current readings
- `getEnvironmentalHistory`, `getRadarHistory` for historical data
- `clearModuleData` for cleanup when modules disconnect
- `setMaxHistorySize` for buffer configuration

### 4. usePredictionsStore (`usePredictionsStore.ts`)
Manages rockfall predictions and alerts.

**State:**
- `predictions`: Array of all predictions
- `alerts`: Array of all alerts
- `unacknowledgedAlertCount`: Count of unacknowledged alerts
- `loading` and `error`: UI state management

**Key Actions:**
- `setPredictions`, `addPrediction`, `updatePrediction`, `removePrediction`
- `getPredictionsByZone`, `getLatestPredictionForZone` for queries
- `setAlerts`, `addAlert`, `acknowledgeAlert`, `removeAlert`
- `getAlertsByZone`, `getUnacknowledgedAlerts` for alert management
- `reset` for state cleanup

### 5. useConfigStore (`useConfigStore.ts`)
Manages system configuration.

**State:**
- `config`: Complete system configuration object
  - `mine`: Mine-specific settings (name, map center)
  - `hardware`: Hardware polling intervals and connection settings
  - `ml`: ML model configuration
  - `alerts`: Alert thresholds and notification settings
  - `database`: Database path and backup settings
- `loading` and `error`: UI state management
- `isDirty`: Tracks unsaved configuration changes

**Key Actions:**
- `setConfig` for loading configuration
- `updateMineConfig`, `updateHardwareConfig`, `updateMLConfig`, `updateAlertsConfig`, `updateDatabaseConfig` for granular updates
- `markClean` after saving configuration
- `reset` for state cleanup

## IPC Integration

### IPC Listeners (`ipcListeners.ts`)
Automatically updates stores based on IPC events from the main process.

**Implemented Event Listeners:**
- `zone-risk-updated`: Updates zone risk levels in useZonesStore
- `sensor-data-received`: Updates sensor data in useSensorDataStore
- `prediction-generated`: Adds new predictions to usePredictionsStore
- `connection-status-changed`: Updates connection statuses in useSensorDeploymentsStore
- `alert-triggered`: Adds new alerts to usePredictionsStore

**Functions:**
- `initializeIPCListeners()`: Sets up all event listeners
- `cleanupIPCListeners()`: Removes all event listeners

### Store Initialization Hook (`useStoreInitialization.ts`)
Custom React hooks for initializing stores.

**Hooks:**
- `useStoreInitialization()`: Initializes all stores and IPC listeners on app startup
  - Returns: `{ isInitialized, isLoading, error }`
- `useZoneData(zoneId)`: Loads data for a specific zone
  - Returns: `{ isLoading, error }`

**Note:** Data query methods (getZones, getDeployments, etc.) will be implemented in future tasks. For now, stores are updated via IPC events.

## File Structure

```
src/renderer/stores/
├── index.ts                      # Central export for all stores
├── useZonesStore.ts              # Zone management store
├── useSensorDeploymentsStore.ts  # Sensor deployment store
├── useSensorDataStore.ts         # Real-time sensor data store
├── usePredictionsStore.ts        # Predictions and alerts store
├── useConfigStore.ts             # System configuration store
├── ipcListeners.ts               # IPC event listeners
├── useStoreInitialization.ts     # Initialization hooks
├── README.md                     # Documentation and usage examples
└── TASK-6-SUMMARY.md             # This file
```

## Usage Example

```typescript
import { useStoreInitialization, useZonesStore, useSensorDataStore } from './stores';

function App() {
  // Initialize stores on app startup
  const { isInitialized, isLoading, error } = useStoreInitialization();

  if (isLoading) return <div>Loading...</div>;
  if (error) return <div>Error: {error}</div>;

  return <MainApp />;
}

function ZoneMonitor({ zoneId }: { zoneId: string }) {
  // Use stores in components
  const zone = useZonesStore((state) => 
    state.zones.find((z) => z.id === zoneId)
  );
  
  const deployments = useSensorDeploymentsStore((state) => 
    state.getDeploymentsByZone(zoneId)
  );
  
  const environmentalData = useSensorDataStore((state) => {
    const deployment = deployments.find((d) => d.moduleType === 'environmental');
    return deployment ? state.getLatestEnvironmentalData(deployment.id) : null;
  });

  return (
    <div>
      <h2>{zone?.name}</h2>
      <p>Risk Level: {zone?.riskLevel}</p>
      {environmentalData && (
        <p>Temperature: {environmentalData.environmental.temperature_bmp}°C</p>
      )}
    </div>
  );
}
```

## Integration with Main Process

The stores are designed to work seamlessly with the IPC handlers implemented in Task 5:

1. **Main Process** emits events (e.g., `zone-risk-updated`)
2. **IPC Listeners** catch these events in the renderer process
3. **Zustand Stores** are updated automatically
4. **React Components** re-render with new data

## Testing Considerations

- All stores include `reset()` methods for easy testing
- Stores can be tested independently by importing and calling actions directly
- IPC listeners can be tested by mocking `window.electronAPI`
- Historical data is limited to 100 readings per module to prevent memory issues

## Performance Optimizations

1. **Selective Subscriptions**: Components should use selectors to subscribe only to needed state slices
2. **Shallow Equality**: Use `shallow` from zustand for object/array comparisons
3. **Limited History**: Sensor data history is capped at 100 readings per module
4. **Map-based Storage**: Connection statuses and sensor data use Maps for O(1) lookups

## Future Enhancements

- Implement data query methods (getZones, getDeployments, getPredictions) when backend handlers are ready
- Add persistence layer for offline support
- Implement store middleware for logging/debugging
- Add computed selectors for complex derived state
- Implement optimistic updates for better UX

## Requirements Satisfied

✅ **Requirement 6.1**: Zone state management with risk levels and selection
✅ **Requirement 6.2**: Real-time sensor data management with historical tracking
✅ **Requirement 6.3**: Radar data visualization support with sweep data
✅ **Requirement 6.4**: Predictions and alerts management with acknowledgment

## Verification

All TypeScript diagnostics pass with no errors. The stores are ready to be integrated with React components in future tasks.
