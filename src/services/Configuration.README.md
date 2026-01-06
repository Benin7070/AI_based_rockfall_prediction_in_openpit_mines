# Configuration System

## Overview

The Configuration System provides comprehensive management of application settings, including loading, saving, validation, backup/restore, and migration capabilities. It ensures that all configuration changes are validated and safely persisted.

## Features

### 1. Configuration File Management
- **Load Configuration**: Automatically loads configuration from disk or creates default configuration
- **Save Configuration**: Validates and saves configuration changes with automatic backup
- **Deep Merge**: Intelligently merges partial configuration updates with existing settings

### 2. Configuration Validation
- **Type Validation**: Ensures all configuration values are of the correct type
- **Range Validation**: Validates numeric values are within acceptable ranges
- **Required Fields**: Ensures all required configuration fields are present
- **Custom Validation**: Extensible validation for complex configuration rules

### 3. Backup and Restore
- **Automatic Backup**: Creates backup before each save operation
- **Manual Backup**: Create backup on demand
- **Restore from Backup**: Restore configuration from backup file
- **Backup Detection**: Check if backup exists before restore

### 4. Import and Export
- **Export to File**: Export configuration to JSON file with file picker
- **Import from File**: Import configuration from JSON file with validation
- **Export as String**: Get configuration as JSON string
- **Import from String**: Import configuration from JSON string

### 5. Configuration Migration
- **Version Detection**: Automatically detects configuration version
- **Automatic Migration**: Migrates legacy configuration formats to current version
- **Backward Compatibility**: Maintains support for older configuration formats
- **Migration Logging**: Logs all migration operations

### 6. First Launch Detection
- **Setup Detection**: Detects if application is being launched for the first time
- **Setup Completion**: Marks setup as completed with initial configuration
- **Setup Reset**: Reset configuration to trigger setup wizard again

## Configuration Structure

```typescript
interface AppConfiguration {
  setupCompleted: boolean;
  version: string;
  lastUpdated: string;
  
  mine: {
    name: string;
    mapCenter: [number, number];
    zones: any[];
  };
  
  hardware: {
    pollingIntervals: {
      environmental: number;  // 100-10000ms
      radar: number;          // 100-10000ms
    };
    connectionTimeout: number; // 1000-30000ms
    maxRetries: number;        // 1-10
  };
  
  ml: {
    simulationMode: boolean;
    modelEndpoint: string;
    confidenceThreshold: number; // 0-1
  };
  
  alerts: {
    enableSound: boolean;
    enableNotifications: boolean;
    criticalThresholds: {
      vibration: number;      // 0-1000
      deformation: number;    // 0-1000mm
      timeToEvent: number;    // 1-168 hours
    };
  };
  
  database: {
    path: string;
    backupInterval: number;   // 3600000-604800000ms (1 hour - 7 days)
  };
}
```

## Validation Rules

### Mine Configuration
- `name`: Must be a non-empty string
- `mapCenter`: Must be array of [latitude, longitude] with numeric values

### Hardware Configuration
- `pollingIntervals.environmental`: 100-10000ms
- `pollingIntervals.radar`: 100-10000ms
- `connectionTimeout`: 1000-30000ms
- `maxRetries`: 1-10

### ML Configuration
- `confidenceThreshold`: 0-1
- `modelEndpoint`: Must be a string

### Alerts Configuration
- `criticalThresholds.vibration`: 0-1000
- `criticalThresholds.deformation`: 0-1000mm
- `criticalThresholds.timeToEvent`: 1-168 hours

### Database Configuration
- `path`: Must be a string
- `backupInterval`: 3600000-604800000ms (1 hour - 7 days)

## Usage Examples

### Basic Configuration Management

```typescript
import { getConfigurationService } from './ConfigurationService';

const configService = getConfigurationService();

// Load configuration
const config = configService.loadConfig();
console.log('Current mine:', config.mine.name);

// Update configuration
configService.saveConfig({
  mine: {
    name: 'New Mine Name',
    mapCenter: [40.5, -112.1],
    zones: []
  }
});

// Update system configuration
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
```

### Backup and Restore

```typescript
// Create backup
configService.createBackup();
console.log('Backup created at:', configService.getBackupPath());

// Check if backup exists
if (configService.hasBackup()) {
  // Restore from backup
  configService.restoreFromBackup();
  console.log('Configuration restored');
}
```

### Export and Import

```typescript
// Export to file
configService.exportConfigToFile('/path/to/export.json');

// Import from file
configService.importConfigFromFile('/path/to/import.json');

// Export as string
const configJson = configService.exportConfig();
console.log('Configuration:', configJson);

// Import from string
configService.importConfig(configJson);
```

### First Launch Detection

```typescript
// Check if first launch
if (configService.isFirstLaunch()) {
  console.log('First launch detected - show setup wizard');
  
  // Complete setup
  configService.completeSetup('Bingham Canyon Mine', [40.5233, -112.1508]);
}

// Reset setup (for testing)
configService.resetConfig();
```

### Validation Error Handling

```typescript
import { ConfigurationValidationError } from './ConfigurationService';

try {
  configService.saveConfig({
    hardware: {
      pollingIntervals: {
        environmental: 50, // Invalid: too low
        radar: 500
      },
      connectionTimeout: 5000,
      maxRetries: 3
    }
  });
} catch (error) {
  if (error instanceof ConfigurationValidationError) {
    console.error('Validation error:', error.message);
    console.error('Field:', error.field);
  }
}
```

## IPC Integration

### Renderer Process

```typescript
// Update configuration
await window.electronAPI.updateConfiguration({
  alerts: {
    enableSound: true,
    enableNotifications: true,
    criticalThresholds: {
      vibration: 50,
      deformation: 10,
      timeToEvent: 24
    }
  }
});

// Get configuration
const result = await window.electronAPI.getConfiguration();
console.log('Current config:', result.config);

// Export configuration
const exportResult = await window.electronAPI.exportConfiguration();
if (exportResult.success) {
  console.log('Exported to:', exportResult.path);
}

// Import configuration
const importResult = await window.electronAPI.importConfiguration();
if (importResult.success) {
  console.log('Imported from:', importResult.path);
}

// Backup configuration
const backupResult = await window.electronAPI.backupConfiguration();
if (backupResult.success) {
  console.log('Backup created at:', backupResult.path);
}

// Restore configuration
const restoreResult = await window.electronAPI.restoreConfiguration();
if (restoreResult.success) {
  console.log('Configuration restored');
}
```

## UI Component

The `SystemConfigurationPanel` component provides a comprehensive UI for managing all system settings:

```typescript
import { SystemConfigurationPanel } from './components/SystemConfigurationPanel';

function App() {
  return (
    <SystemConfigurationPanel onClose={() => console.log('Closed')} />
  );
}
```

### Features
- **Tabbed Interface**: Organized by configuration category (Mine, Hardware, ML, Alerts, Database)
- **Real-time Validation**: Validates input as user types
- **Unsaved Changes Indicator**: Shows when configuration has unsaved changes
- **Export/Import**: Built-in export and import functionality
- **Backup/Restore**: One-click backup and restore operations
- **Reset**: Reset form to current saved values

## Configuration Migration

The system automatically migrates legacy configuration formats:

### Version 0.0.0 → 1.0.0

**Legacy Format:**
```json
{
  "setupCompleted": true,
  "mineName": "Bingham Canyon Mine",
  "mapCenter": [40.5233, -112.1508],
  "version": "0.0.0"
}
```

**Migrated Format:**
```json
{
  "setupCompleted": true,
  "version": "1.0.0",
  "lastUpdated": "2025-10-06T...",
  "mine": {
    "name": "Bingham Canyon Mine",
    "mapCenter": [40.5233, -112.1508],
    "zones": []
  },
  "hardware": { ... },
  "ml": { ... },
  "alerts": { ... },
  "database": { ... }
}
```

## Error Handling

### ConfigurationValidationError

Thrown when configuration validation fails:

```typescript
class ConfigurationValidationError extends Error {
  constructor(message: string, field: string);
}
```

**Properties:**
- `message`: Human-readable error message
- `field`: Dot-notation path to invalid field (e.g., 'hardware.pollingIntervals.environmental')

### Error Recovery

The system implements automatic error recovery:

1. **Load Failure**: Falls back to default configuration
2. **Save Failure**: Preserves existing configuration
3. **Validation Failure**: Rejects changes, keeps current configuration
4. **Backup Restoration**: Automatically attempts backup restore on load failure

## File Locations

- **Configuration File**: `{userData}/config.json`
- **Backup File**: `{userData}/config.backup.json`
- **Export Files**: User-selected location

Where `{userData}` is the Electron app user data directory:
- Windows: `%APPDATA%/rockfall-prediction-system`
- macOS: `~/Library/Application Support/rockfall-prediction-system`
- Linux: `~/.config/rockfall-prediction-system`

## Testing

Run the configuration test suite:

```bash
npm run test:config
```

Or manually:

```bash
npx ts-node src/services/test-configuration.ts
```

## Best Practices

1. **Always Validate**: Use the built-in validation before saving configuration
2. **Create Backups**: Create backup before major configuration changes
3. **Handle Errors**: Always catch and handle ConfigurationValidationError
4. **Use Deep Merge**: Use saveConfig() for partial updates to preserve other settings
5. **Test Migrations**: Test configuration migration when updating schema
6. **Log Changes**: Log all configuration changes for audit trail

## Future Enhancements

- **Configuration Profiles**: Support multiple configuration profiles
- **Remote Configuration**: Sync configuration across multiple instances
- **Configuration History**: Track configuration change history
- **Rollback**: Rollback to previous configuration versions
- **Configuration Templates**: Predefined configuration templates for common scenarios
