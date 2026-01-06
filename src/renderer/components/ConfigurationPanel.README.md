# ConfigurationPanel Component

## Overview

The ConfigurationPanel component provides a comprehensive interface for managing hardware modules, configuring system thresholds, and adjusting system settings for the Rockfall Prediction System.

## Features

### 1. Module Management Tab
- **Add New Modules**: Connect environmental sensors and radar modules
- **IP Address Validation**: Real-time validation of IP address format
- **Connection Testing**: Test connectivity before deploying modules
- **Module Health Monitoring**: View connection status, latency, error counts, and last seen time
- **Calibration Controls**: Calibrate soil moisture sensors (dry/wet calibration)
- **Disconnect Modules**: Safely disconnect modules from the system

### 2. Thresholds Tab
- **Critical Alert Thresholds**: Configure vibration, deformation, and time-to-event thresholds
- **Alert Settings**: Enable/disable sound alerts and desktop notifications
- **Real-time Updates**: Changes are immediately reflected in the alert system

### 3. System Settings Tab
- **Polling Intervals**: Configure how often to poll environmental and radar modules
- **Connection Timeout**: Set maximum wait time for module responses
- **Max Retry Attempts**: Configure retry behavior for failed connections
- **Performance Warnings**: Guidance on optimal settings

## Usage

```tsx
import { ConfigurationPanel } from './components/ConfigurationPanel';

// Use without zone filter (shows all modules)
<ConfigurationPanel />

// Use with zone filter (shows only modules for specific zone)
<ConfigurationPanel zoneId="zone-1" />
```

## Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| zoneId | string | No | Filter modules by zone ID |

## Module Connection Flow

1. Click "Add Module" button
2. Select module type (Environmental or Radar)
3. Enter IP address (validated in real-time)
4. Click "Test" to verify connectivity
5. Enter zone ID
6. Adjust polling interval if needed
7. Click "Connect Module"

## IP Address Validation

The component validates IP addresses using the following rules:
- Must match format: `xxx.xxx.xxx.xxx`
- Each octet must be between 0-255
- Invalid addresses are highlighted in red

## Connection Testing

The test connection feature:
- Sends HTTP GET request to `/data` endpoint
- Validates module type matches expected type
- Shows WiFi RSSI signal strength
- Times out after 5 seconds
- Displays success/failure message

## Soil Sensor Calibration

For environmental modules:
1. Click "Cal. Dry" with sensor in dry conditions
2. Click "Cal. Wet" with sensor in wet conditions
3. System stores calibration values for accurate moisture readings

## Module Health Indicators

Each module card displays:
- **Connection Status**: Connected, Connecting, Disconnected, Error
- **IP Address**: Module network address
- **Zone**: Associated monitoring zone
- **Polling Interval**: Data collection frequency
- **Last Seen**: Time since last successful communication
- **Latency**: Response time (color-coded: green < 100ms, yellow < 500ms, red >= 500ms)
- **Error Count**: Number of failed connection attempts

## Configuration Persistence

- Click "Save Configuration" to persist changes to disk
- Configuration is saved to `config.json`
- Changes are applied immediately to running services
- Save status indicator shows: Saving... → ✓ Saved

## State Management

The component uses Zustand stores:
- `useSensorDeploymentsStore`: Manages module deployments and connection statuses
- `useConfigStore`: Manages system configuration and settings

## IPC Communication

The component communicates with the Electron main process via:
- `connectModule`: Deploy and connect to a new module
- `disconnectModule`: Disconnect from a module
- `calibrateSoilSensor`: Calibrate soil moisture sensor
- `updateConfiguration`: Save configuration changes
- `getConfiguration`: Load current configuration

## Styling

Uses TailwindCSS utility classes for:
- Responsive grid layouts
- Color-coded status indicators
- Hover effects and transitions
- Form validation feedback
- Tab navigation

## Requirements Satisfied

This component satisfies the following requirements from the spec:

- **Requirement 2.2**: Module connection and configuration
- **Requirement 3.2**: Radar module deployment
- **Requirement 9.1**: Module IP address configuration
- **Requirement 9.2**: Sensor calibration interface
- **Requirement 9.3**: Threshold configuration
- **Requirement 9.4**: Configuration validation and persistence

## Future Enhancements

- Network scanning for automatic module discovery
- Bulk module configuration
- Configuration import/export
- Module firmware update interface
- Advanced diagnostics and troubleshooting tools
