# Zustand State Management

This directory contains all Zustand stores for managing application state in the renderer process.

## Stores Overview

### 1. useZonesStore
Manages mine zones and their risk assessments.

**State:**
- `zones`: Array of all zones
- `selectedZoneId`: Currently selected zone ID
- `loading`: Loading state
- `error`: Error message

**Actions:**
- `setZones(zones)`: Set all zones
- `addZone(zone)`: Add a new zone
- `updateZone(zoneId, updates)`: Update zone properties
- `removeZone(zoneId)`: Remove a zone
- `selectZone(zoneId)`: Select a zone
- `setLoading(loading)`: Set loading state
- `setError(error)`: Set error message
- `reset()`: Reset to initial state

### 2. useSensorDeploymentsStore
Manages sensor module deployments and their connection statuses.

**State:**
- `deployments`: Array of sensor deployments
- `connectionStatuses`: Map of module IDs to connection statuses
- `loading`: Loading state
- `error`: Error message

**Actions:**
- `setDeployments(deployments)`: Set all deployments
- `addDeployment(deployment)`: Add a new deployment
- `updateDeployment(deploymentId, updates)`: Update deployment properties
- `removeDeployment(deploymentId)`: Remove a deployment
- `updateConnectionStatus(moduleId, status)`: Update connection status
- `getDeploymentsByZone(zoneId)`: Get deployments for a specific zone
- `getDeploymentById(deploymentId)`: Get a specific deployment
- `setLoading(loading)`: Set loading state
- `setError(error)`: Set error message
- `reset()`: Reset to initial state

### 3. useSensorDataStore
Manages real-time sensor data from environmental and radar modules.

**State:**
- `environmentalData`: Map of module IDs to latest environmental data
- `radarData`: Map of module IDs to latest radar data
- `historicalEnvironmental`: Map of module IDs to historical environmental data
- `historicalRadar`: Map of module IDs to historical radar data
- `maxHistorySize`: Maximum number of historical readings to keep (default: 100)

**Actions:**
- `updateEnvironmentalData(moduleId, data)`: Update environmental data for a module
- `updateRadarData(moduleId, data)`: Update radar data for a module
- `getLatestEnvironmentalData(moduleId)`: Get latest environmental data
- `getLatestRadarData(moduleId)`: Get latest radar data
- `getEnvironmentalHistory(moduleId)`: Get historical environmental data
- `getRadarHistory(moduleId)`: Get historical radar data
- `clearModuleData(moduleId)`: Clear all data for a module
- `setMaxHistorySize(size)`: Set maximum history size
- `reset()`: Reset to initial state

### 4. usePredictionsStore
Manages rockfall predictions and alerts.

**State:**
- `predictions`: Array of all predictions
- `alerts`: Array of all alerts
- `unacknowledgedAlertCount`: Count of unacknowledged alerts
- `loading`: Loading state
- `error`: Error message

**Actions:**
- `setPredictions(predictions)`: Set all predictions
- `addPrediction(prediction)`: Add a new prediction
- `updatePrediction(predictionId, updates)`: Update prediction properties
- `removePrediction(predictionId)`: Remove a prediction
- `getPredictionsByZone(zoneId)`: Get predictions for a specific zone
- `getLatestPredictionForZone(zoneId)`: Get latest prediction for a zone
- `setAlerts(alerts)`: Set all alerts
- `addAlert(alert)`: Add a new alert
- `acknowledgeAlert(alertId)`: Acknowledge an alert
- `removeAlert(alertId)`: Remove an alert
- `getAlertsByZone(zoneId)`: Get alerts for a specific zone
- `getUnacknowledgedAlerts()`: Get all unacknowledged alerts
- `setLoading(loading)`: Set loading state
- `setError(error)`: Set error message
- `reset()`: Reset to initial state

### 5. useConfigStore
Manages system configuration.

**State:**
- `config`: System configuration object
- `loading`: Loading state
- `error`: Error message
- `isDirty`: Whether config has unsaved changes

**Actions:**
- `setConfig(config)`: Set entire configuration
- `updateMineConfig(updates)`: Update mine configuration
- `updateHardwareConfig(updates)`: Update hardware configuration
- `updateMLConfig(updates)`: Update ML configuration
- `updateAlertsConfig(updates)`: Update alerts configuration
- `updateDatabaseConfig(updates)`: Update database configuration
- `setLoading(loading)`: Set loading state
- `setError(error)`: Set error message
- `markClean()`: Mark configuration as saved
- `reset()`: Reset to initial state

## Usage Examples

### Basic Usage

```typescript
import { useZonesStore } from './stores';

function MyComponent() {
  const zones = useZonesStore((state) => state.zones);
  const selectedZoneId = useZonesStore((state) => state.selectedZoneId);
  const selectZone = useZonesStore((state) => state.selectZone);

  return (
    <div>
      {zones.map((zone) => (
        <div key={zone.id} onClick={() => selectZone(zone.id)}>
          {zone.name} - {zone.riskLevel}
        </div>
      ))}
    </div>
  );
}
```

### Using Multiple Stores

```typescript
import { useZonesStore, useSensorDeploymentsStore, useSensorDataStore } from './stores';

function ZoneDetails({ zoneId }: { zoneId: string }) {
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
      <p>Deployments: {deployments.length}</p>
      {environmentalData && (
        <div>
          <p>Temperature: {environmentalData.environmental.temperature_bmp}°C</p>
          <p>Pressure: {environmentalData.environmental.pressure} hPa</p>
        </div>
      )}
    </div>
  );
}
```

### Optimizing Re-renders

Use selectors to only subscribe to specific parts of the state:

```typescript
// Bad - subscribes to entire store
const store = useZonesStore();

// Good - only subscribes to zones array
const zones = useZonesStore((state) => state.zones);

// Better - use shallow equality for objects/arrays
import { shallow } from 'zustand/shallow';

const { zones, selectedZoneId } = useZonesStore(
  (state) => ({ zones: state.zones, selectedZoneId: state.selectedZoneId }),
  shallow
);
```

## IPC Integration

The stores are automatically updated via IPC events from the main process. The `ipcListeners.ts` module sets up listeners for:

- `zone-risk-updated`: Updates zone risk levels
- `sensor-data-received`: Updates sensor data
- `prediction-generated`: Adds new predictions
- `connection-status-changed`: Updates connection statuses
- `alert-triggered`: Adds new alerts

To initialize IPC listeners in your app:

```typescript
import { initializeIPCListeners, cleanupIPCListeners } from './stores/ipcListeners';

function App() {
  useEffect(() => {
    initializeIPCListeners();
    return () => cleanupIPCListeners();
  }, []);

  return <YourApp />;
}
```

## Best Practices

1. **Use Selectors**: Always use selectors to subscribe to specific state slices
2. **Avoid Mutations**: Never mutate state directly; use the provided actions
3. **Type Safety**: TypeScript types are provided for all stores
4. **Performance**: Use `shallow` comparison for objects/arrays to prevent unnecessary re-renders
5. **Cleanup**: Call `reset()` when appropriate (e.g., user logout, app reset)
6. **Error Handling**: Check `error` state and handle appropriately in UI

## Testing

Stores can be tested by importing them directly:

```typescript
import { useZonesStore } from './stores';

describe('useZonesStore', () => {
  beforeEach(() => {
    useZonesStore.getState().reset();
  });

  it('should add a zone', () => {
    const zone = { id: '1', name: 'Zone 1', /* ... */ };
    useZonesStore.getState().addZone(zone);
    expect(useZonesStore.getState().zones).toHaveLength(1);
  });
});
```
