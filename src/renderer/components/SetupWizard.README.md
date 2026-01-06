# Setup Wizard Component

## Overview

The Setup Wizard provides a guided first-launch experience for configuring the Rockfall Prediction System. It walks users through mine configuration, zone definition, and sensor module setup.

## Features

### 1. First-Launch Detection
- Automatically detects if the application is being launched for the first time
- Checks for existing configuration file
- Shows wizard only when setup is incomplete

### 2. Multi-Step Wizard Flow

#### Step 1: Welcome
- Introduction to the setup process
- Overview of required information
- Option to skip setup (loads demo data)

#### Step 2: Mine Configuration
- Mine name input
- Map center coordinates (latitude/longitude)
- Input validation

#### Step 3: Zone Definition
- Add/edit monitoring zones
- Define zone boundaries with coordinates
- Load default zones option
- Zone list management

#### Step 4: Module Discovery
- Network scan for ESP32 modules
- Manual module addition
- Module type selection (Environmental/Radar)
- Zone assignment
- Connection testing

#### Step 5: Review
- Summary of all configuration
- Validation before completion
- Final confirmation

#### Step 6: Complete
- Success message
- Automatic redirect to main dashboard

## Usage

```tsx
import { SetupWizard } from './components';

function App() {
  const [showSetup, setShowSetup] = useState(false);
  
  const handleComplete = async (config: SetupConfiguration) => {
    await window.electronAPI.completeSetup(config);
    setShowSetup(false);
  };
  
  return showSetup ? (
    <SetupWizard 
      onComplete={handleComplete}
      onSkip={() => setShowSetup(false)}
    />
  ) : (
    <MainApp />
  );
}
```

## Configuration Service

The `ConfigurationService` manages persistent configuration:

```typescript
// Check first launch
const isFirst = configService.isFirstLaunch();

// Complete setup
configService.completeSetup(mineName, mapCenter);

// Reset (for testing)
configService.resetConfig();
```

## IPC Channels

### `is-first-launch`
Checks if setup has been completed.

**Returns:**
```typescript
{
  success: boolean;
  isFirstLaunch: boolean;
}
```

### `complete-setup`
Saves configuration and initializes system.

**Parameters:**
```typescript
{
  mineName: string;
  mapCenter: [number, number];
  zones: Zone[];
  modules: ModuleSetup[];
}
```

**Returns:**
```typescript
{
  success: boolean;
  connectedModules: number;
  totalModules: number;
}
```

### `test-module-connection`
Tests connection to an ESP32 module.

**Parameters:**
- `ipAddress: string`
- `moduleType: 'environmental' | 'radar'`

**Returns:**
```typescript
{
  success: boolean;
  connected: boolean;
  moduleType: string;
}
```

### `reset-setup`
Resets configuration (for testing).

**Returns:**
```typescript
{
  success: boolean;
}
```

## Zone Definition

Zones are defined with:
- Unique ID
- Name
- Polygon coordinates (minimum 3 points)
- Initial risk level
- Risk score

Example:
```typescript
{
  id: 'zone-1',
  name: 'North Wall Zone A',
  coordinates: [
    [40.5280, -112.1550],
    [40.5290, -112.1530],
    [40.5270, -112.1510],
    [40.5260, -112.1530],
  ],
  riskLevel: 'high',
  riskScore: 72.5,
  lastUpdated: new Date(),
  deployedSensors: [],
}
```

## Module Setup

Modules are configured with:
- IP address
- Module type (environmental or radar)
- Zone assignment
- Polling configuration
- Threshold settings

Example:
```typescript
{
  ipAddress: '192.168.1.100',
  moduleType: 'environmental',
  zoneId: 'zone-1',
  configuration: {
    pollingInterval: 1000,
    thresholds: {
      temperature: { min: -20, max: 60 },
      pressure: { min: 800, max: 1100 },
      vibration: 50,
      deformation: 10,
    },
  },
}
```

## Default Configuration

The wizard provides default zones for Bingham Canyon Mine:
- North Wall Zone A (High Risk)
- East Bench Zone B (Medium Risk)
- South Slope Zone C (Low Risk)

Users can load these defaults or define custom zones.

## Validation

The wizard validates:
- Mine name is not empty
- Coordinates are valid numbers
- Zones have at least 3 coordinate points
- Module IP addresses are properly formatted
- Zone assignments are valid

## Persistence

Configuration is saved to:
- Location: `{userData}/config.json`
- Format: JSON
- Includes: setup status, mine config, version, timestamp

## Testing

To test the setup wizard:

```typescript
// Reset configuration
await window.electronAPI.resetSetup();

// Reload application to trigger first-launch
location.reload();
```

## Styling

The wizard uses:
- TailwindCSS for styling
- Gradient header
- Step indicators with progress
- Color-coded validation states
- Responsive layout
- Smooth transitions

## Error Handling

The wizard handles:
- Network scan failures (graceful degradation)
- Module connection errors (non-blocking)
- Invalid input (inline validation)
- Configuration save errors (user notification)

## Future Enhancements

Potential improvements:
- Interactive map for zone drawing
- Automatic module discovery via mDNS
- Import/export configuration
- Configuration templates
- Multi-mine support
- Advanced validation rules
