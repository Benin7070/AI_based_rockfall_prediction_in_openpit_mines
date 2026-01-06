# AlertService

The AlertService is responsible for monitoring sensor data, predictions, and system health to generate alerts when critical conditions are detected.

## Features

### 1. Threshold Monitoring
- **Environmental Sensors**: Monitors temperature, pressure, and vibration thresholds
- **Radar Sensors**: Detects deformation by comparing consecutive readings
- **Configurable Thresholds**: Each deployment can have custom threshold values

### 2. Prediction Monitoring
- Automatically generates alerts for high-risk predictions
- Escalates alerts based on time proximity to predicted event
- Critical alerts for events within 24 hours

### 3. Connection Monitoring
- Continuously monitors connection status of all active deployments
- Generates alerts when modules become unresponsive
- Prevents alert spam with cooldown periods

### 4. Alert Management
- **Severity Levels**: info, warning, critical
- **Alert Types**: threshold_exceeded, prediction_critical, connection_lost, system_error
- **Acknowledgment System**: Track which alerts have been acknowledged
- **Audio Alerts**: Optional audio notifications for critical alerts

## Usage

### Initialization

```typescript
import { AlertService } from './services/AlertService';
import { DataService } from './services/DataService';

const dataService = DataService.getInstance({ databasePath: './data/rockfall.db' });

const alertService = new AlertService({
  dataService,
  enableAudio: true,
  checkInterval: 5000 // Check every 5 seconds
});

// Listen for alerts
alertService.on('alert', (alert) => {
  console.log('Alert triggered:', alert);
  // Handle alert (e.g., update UI, send notification)
});

// Start monitoring
alertService.start();
```

### Checking Thresholds Manually

```typescript
// Check environmental data
const alert = alertService.checkEnvironmentalThresholds(
  environmentalData,
  moduleConfiguration,
  deploymentId,
  zoneId
);

if (alert) {
  alertService.emitAlert(alert);
}

// Check radar deformation
const alert = alertService.checkRadarThresholds(
  currentRadarData,
  previousRadarData,
  moduleConfiguration,
  deploymentId,
  zoneId
);

if (alert) {
  alertService.emitAlert(alert);
}
```

### Checking Predictions

```typescript
const alert = alertService.checkPredictionCriticality(prediction);

if (alert) {
  alertService.emitAlert(alert);
}
```

### Managing Alerts

```typescript
// Acknowledge an alert
alertService.acknowledgeAlert(alertId);

// Enable/disable audio
alertService.setAudioEnabled(false);

// Stop monitoring
alertService.stop();
```

## Alert Structure

```typescript
interface Alert {
  id: string;
  zoneId: string;
  type: 'threshold_exceeded' | 'prediction_critical' | 'connection_lost' | 'system_error';
  severity: 'info' | 'warning' | 'critical';
  message: string;
  details: Record<string, any>;
  timestamp: Date;
  acknowledged: boolean;
}
```

## Threshold Configuration

Thresholds are configured per deployment in the `ModuleConfiguration`:

```typescript
interface ModuleConfiguration {
  pollingInterval: number;
  thresholds: {
    temperature?: { min: number; max: number };
    pressure?: { min: number; max: number };
    vibration?: number; // Accelerometer magnitude threshold
    deformation?: number; // Distance change threshold in cm
  };
}
```

## Alert Severity Determination

### Environmental Thresholds
- **Critical**: 3+ violations OR single violation >50% over threshold
- **Warning**: 1-2 violations

### Radar Deformation
- **Critical**: Deformation >2x threshold
- **Warning**: Deformation >threshold

### Predictions
- **Critical**: Very-high risk OR event within 24 hours
- **Warning**: High risk with event within 48 hours

## Audio Alerts

The AlertService can play audio alerts for critical events. Audio is implemented using the Web Audio API:

- Frequency: 800Hz sine wave
- Duration: 0.5 seconds
- Volume: 30% with fade in/out
- Only plays for critical severity alerts

## Connection Monitoring

The service automatically monitors all active deployments:

- Checks every `checkInterval` milliseconds (default: 5000ms)
- Triggers alert if no data received for >10 seconds
- Cooldown period of 1 minute between connection loss alerts for same module

## Integration with IPC

The AlertService is integrated with the Electron IPC system:

### Main Process
```typescript
// In ipc-handlers.ts
alertService.on('alert', (alert) => {
  emitToRenderer('alert-triggered', alert);
});
```

### Renderer Process
```typescript
// Listen for alerts
window.electronAPI.onAlertTriggered((alert) => {
  // Update UI, show notification
  usePredictionsStore.getState().addAlert(alert);
});

// Acknowledge alert
await window.electronAPI.acknowledgeAlert(alertId);

// Toggle audio
await window.electronAPI.setAudioAlerts(enabled);
```

## Testing

Run the test script:

```bash
npx tsx src/services/test-alert.ts
```

The test script covers:
1. Environmental threshold violations
2. Radar deformation detection
3. Critical prediction alerts
4. Connection loss monitoring
5. Audio alert toggle
6. Alert acknowledgment

## Best Practices

1. **Configure Appropriate Thresholds**: Set thresholds based on site-specific conditions
2. **Monitor Alert Frequency**: Adjust thresholds if too many false positives
3. **Acknowledge Alerts Promptly**: Keep the alert list manageable
4. **Test Audio Alerts**: Ensure audio works in production environment
5. **Review Alert Logs**: Use system logs to analyze alert patterns

## Future Enhancements

- Email/SMS notifications
- Alert escalation rules
- Custom alert rules engine
- Alert history and analytics
- Integration with external monitoring systems
