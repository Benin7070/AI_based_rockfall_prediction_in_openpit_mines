# IPC Handlers Documentation

This document describes the IPC (Inter-Process Communication) handlers implemented for the Rockfall Prediction System Electron application.

## Overview

The IPC handlers enable communication between the Electron main process (Node.js backend) and the renderer process (React frontend). They provide a secure bridge for:

- Hardware module connection/disconnection
- Zone risk assessment
- Rockfall prediction generation
- Data export functionality
- Configuration management
- Real-time event notifications

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                  Renderer Process (React)                │
│                                                           │
│  Uses window.electronAPI to invoke handlers              │
│  and listen to events                                    │
└─────────────────────┬───────────────────────────────────┘
                      │
                      │ IPC Communication
                      │ (contextBridge)
                      │
┌─────────────────────▼───────────────────────────────────┐
│                  Main Process (Node.js)                  │
│                                                           │
│  ┌─────────────────────────────────────────────────┐   │
│  │           IPC Handlers (ipc-handlers.ts)        │   │
│  │                                                   │   │
│  │  - Receives requests from renderer               │   │
│  │  - Coordinates service calls                     │   │
│  │  - Emits events back to renderer                 │   │
│  └─────────────────────────────────────────────────┘   │
│                      │                                    │
│  ┌──────────────────┼──────────────────────────────┐   │
│  │                  │                                │   │
│  ▼                  ▼                                ▼   │
│  HardwareService   MLService                  DataService│
└─────────────────────────────────────────────────────────┘
```

## IPC Channels

### Module Connection

#### `connect-module`
Connect to an ESP32 hardware module (environmental or radar).

**Request:**
```typescript
{
  type: 'environmental' | 'radar',
  ipAddress: string,
  zoneId: string,
  configuration?: ModuleConfiguration
}
```

**Response:**
```typescript
{
  success: boolean,
  deploymentId?: string,
  error?: string
}
```

**Example:**
```typescript
const result = await window.electronAPI.connectModule({
  type: 'environmental',
  ipAddress: '192.168.1.100',
  zoneId: 'zone-1',
  configuration: {
    pollingInterval: 1000,
    thresholds: {
      temperature: { min: -10, max: 50 }
    }
  }
});
```

#### `disconnect-module`
Disconnect from a hardware module.

**Request:** `moduleId: string`

**Response:**
```typescript
{
  success: boolean,
  error?: string
}
```

### Zone Assessment

#### `request-zone-assessment`
Request ML-based risk assessment for a zone.

**Request:** `zoneId: string`

**Response:**
```typescript
{
  success: boolean,
  assessment?: ZoneRiskAssessment,
  zone?: Zone,
  error?: string
}
```

**Triggers Event:** `zone-risk-updated`

#### `generate-prediction`
Generate rockfall timing prediction for a zone using sensor data.

**Request:** `zoneId: string`

**Response:**
```typescript
{
  success: boolean,
  prediction?: RockfallPrediction,
  error?: string
}
```

**Triggers Events:** 
- `prediction-generated`
- `alert-triggered` (if risk is high/very-high)

### Data Export

#### `export-data`
Export sensor data, predictions, or logs to file.

**Request:**
```typescript
{
  type: 'environmental' | 'radar' | 'predictions' | 'logs' | 'all',
  format: 'csv' | 'json',
  dateRange?: { start: Date, end: Date },
  zoneId?: string,
  outputPath?: string
}
```

**Response:**
```typescript
{
  success: boolean,
  path?: string,
  error?: string
}
```

### Configuration

#### `update-configuration`
Update application configuration.

**Request:** `config: any` (partial configuration object)

**Response:**
```typescript
{
  success: boolean,
  error?: string
}
```

#### `get-configuration`
Get current application configuration.

**Response:**
```typescript
{
  success: boolean,
  config?: any,
  error?: string
}
```

### Data Queries

#### `get-zones`
Get all zones.

**Response:**
```typescript
{
  success: boolean,
  zones?: Zone[],
  error?: string
}
```

#### `get-zone`
Get a specific zone by ID.

**Request:** `zoneId: string`

**Response:**
```typescript
{
  success: boolean,
  zone?: Zone | null,
  error?: string
}
```

#### `get-deployments`
Get sensor deployments, optionally filtered by zone.

**Request:** `zoneId?: string`

**Response:**
```typescript
{
  success: boolean,
  deployments?: SensorDeployment[],
  error?: string
}
```

#### `get-predictions`
Get predictions for a zone.

**Request:** `zoneId: string, limit?: number`

**Response:**
```typescript
{
  success: boolean,
  predictions?: RockfallPrediction[],
  error?: string
}
```

#### `get-logs`
Get system logs.

**Request:** `level?: 'info' | 'warning' | 'error', limit?: number`

**Response:**
```typescript
{
  success: boolean,
  logs?: SystemLog[],
  error?: string
}
```

### Calibration

#### `calibrate-soil-sensor`
Calibrate soil moisture sensor.

**Request:** `moduleId: string, type: 'dry' | 'wet'`

**Response:**
```typescript
{
  success: boolean,
  error?: string
}
```

## Real-Time Events (Main → Renderer)

These events are emitted from the main process to the renderer process for real-time updates.

### `zone-risk-updated`
Emitted when a zone's risk assessment is updated.

**Payload:** `(zoneId: string, risk: ZoneRiskAssessment)`

**Usage:**
```typescript
const unsubscribe = window.electronAPI.onZoneRiskUpdated((zoneId, risk) => {
  console.log(`Zone ${zoneId} risk updated:`, risk);
});

// Cleanup
unsubscribe();
```

### `sensor-data-received`
Emitted when new sensor data is received from a module.

**Payload:** `(moduleId: string, data: EnvironmentalData | RadarData)`

**Usage:**
```typescript
const unsubscribe = window.electronAPI.onSensorDataReceived((moduleId, data) => {
  console.log(`Data from ${moduleId}:`, data);
});
```

### `prediction-generated`
Emitted when a new rockfall prediction is generated.

**Payload:** `(prediction: RockfallPrediction)`

**Usage:**
```typescript
const unsubscribe = window.electronAPI.onPredictionGenerated((prediction) => {
  console.log('New prediction:', prediction);
});
```

### `connection-status-changed`
Emitted when a module's connection status changes.

**Payload:** `(moduleId: string, status: ConnectionStatus)`

**Usage:**
```typescript
const unsubscribe = window.electronAPI.onConnectionStatusChanged((moduleId, status) => {
  console.log(`Module ${moduleId} status:`, status.status);
});
```

### `alert-triggered`
Emitted when an alert is triggered (threshold exceeded, connection lost, etc.).

**Payload:** `(alert: Alert)`

**Usage:**
```typescript
const unsubscribe = window.electronAPI.onAlertTriggered((alert) => {
  console.log(`Alert: ${alert.message}`, alert);
});
```

## Service Integration

The IPC handlers integrate with three main services:

### DataService
- Database operations (CRUD for zones, deployments, readings, predictions, logs)
- Data persistence and retrieval

### HardwareService
- ESP32 module communication
- Connection management
- Data polling
- Automatic reconnection

### MLService
- Zone risk assessment (Random Forest simulation)
- Rockfall timing prediction (Transformer model placeholder)
- Risk categorization

## Error Handling

All IPC handlers follow a consistent error handling pattern:

1. Try-catch blocks around all operations
2. Errors logged to system logs via DataService
3. Errors returned in response with `success: false` and `error` message
4. No exceptions thrown to renderer process

**Example:**
```typescript
try {
  // Operation
  return { success: true, data };
} catch (error) {
  dataService.createLog({
    level: 'error',
    module: 'IPC',
    message: 'Operation failed',
    details: { error: (error as Error).message }
  });
  return { success: false, error: (error as Error).message };
}
```

## Configuration Management

The IPC handlers manage application configuration through:

1. **Default Configuration:** Hardcoded defaults in `ipc-handlers.ts`
2. **File Configuration:** Loaded from `./config.json` on startup
3. **Runtime Updates:** Via `update-configuration` handler
4. **Persistence:** Saved to `./config.json` on updates

**Configuration Structure:**
```typescript
{
  mine: {
    name: string,
    mapCenter: [number, number],
    zones: any[]
  },
  hardware: {
    pollingIntervals: {
      environmental: number,
      radar: number
    },
    connectionTimeout: number,
    maxRetries: number
  },
  ml: {
    simulationMode: boolean,
    modelEndpoint: string,
    confidenceThreshold: number
  },
  alerts: {
    enableSound: boolean,
    enableNotifications: boolean,
    criticalThresholds: {
      vibration: number,
      deformation: number,
      timeToEvent: number
    }
  },
  database: {
    path: string,
    backupInterval: number
  }
}
```

## Cleanup

The `cleanupServices()` function is called when the application quits:

1. Disconnects all hardware modules
2. Closes database connections
3. Cleans up resources

**Usage in main.ts:**
```typescript
app.on('before-quit', async (event) => {
  event.preventDefault();
  await cleanupServices();
  app.exit(0);
});
```

## Security Considerations

1. **Context Isolation:** Enabled in BrowserWindow configuration
2. **Node Integration:** Disabled in renderer process
3. **Preload Script:** Uses contextBridge to expose only specific APIs
4. **Type Safety:** TypeScript types ensure correct usage
5. **Input Validation:** All inputs validated before processing

## Testing

Test the IPC handlers using the test script:

```bash
npm run test:ipc
```

Or manually test individual handlers in the Electron DevTools console:

```javascript
// Test zone assessment
const result = await window.electronAPI.requestZoneAssessment('zone-1');
console.log(result);

// Test configuration
const config = await window.electronAPI.getConfiguration();
console.log(config);
```

## Future Enhancements

1. **Authentication:** Add user authentication for IPC calls
2. **Rate Limiting:** Prevent excessive IPC calls
3. **Caching:** Cache frequently accessed data
4. **Batch Operations:** Support batch updates for efficiency
5. **WebSocket Integration:** Direct WebSocket support for radar modules
6. **Cloud Sync:** Optional cloud backup and sync
