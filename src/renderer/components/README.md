# MineMap Component

## Overview

The `MineMap` component is a Leaflet-based interactive map visualization for the Rockfall Prediction System. It displays the Bingham Canyon Mine with color-coded risk zones and sensor deployment markers.

## Features

### ✅ Implemented Features

1. **Leaflet Integration**
   - Interactive map with zoom and pan controls
   - OpenStreetMap tile layer as base map
   - Centered on Bingham Canyon Mine coordinates (40.5233, -112.1508)

2. **Zone Polygon Rendering**
   - Color-coded polygons based on risk levels:
     - Safe: Green (#10b981)
     - Low Risk: Lime (#84cc16)
     - Medium Risk: Yellow (#eab308)
     - High Risk: Orange (#f97316)
     - Very High Risk: Red (#ef4444)
   - Interactive hover effects (increased opacity and border weight)
   - Selected zone highlighting with enhanced visual feedback

3. **Zone Selection**
   - Click handlers on zone polygons
   - Automatic map view adjustment to fit selected zone
   - Popup information on click showing:
     - Zone name
     - Risk level with color badge
     - Risk score
     - Number of deployed sensors
     - Last updated timestamp

4. **Sensor Deployment Markers**
   - Custom icon markers for sensors:
     - 🌡️ Environmental sensors
     - 📡 Radar modules
   - Color-coded by status:
     - Blue: Active
     - Red: Error
     - Gray: Inactive
   - Positioned at zone centers with slight offsets for multiple sensors
   - Popup information showing:
     - Module type
     - Zone name
     - IP address
     - Status badge
     - Deployment and last seen timestamps

5. **Map Legend**
   - Bottom-right positioned legend
   - Risk level color guide
   - Sensor type symbols
   - Clean, readable design with white background

6. **Zoom and Pan Controls**
   - Built-in Leaflet zoom controls
   - Mouse wheel zoom
   - Click and drag panning
   - Automatic bounds fitting for selected zones

## Props Interface

```typescript
interface MineMapProps {
  zones: Zone[];                      // Array of zone data
  selectedZone: string | null;        // Currently selected zone ID
  onZoneSelect: (zoneId: string) => void;  // Zone selection callback
  deployedSensors: SensorDeployment[]; // Array of sensor deployments
}
```

## Usage Example

```tsx
import { MineMap } from './components';
import { useZonesStore } from './stores/useZonesStore';
import { useSensorDeploymentsStore } from './stores/useSensorDeploymentsStore';

function App() {
  const { zones, selectedZoneId, selectZone } = useZonesStore();
  const { deployments } = useSensorDeploymentsStore();
  
  return (
    <div style={{ height: '100vh', width: '100vw' }}>
      <MineMap
        zones={zones}
        selectedZone={selectedZoneId}
        onZoneSelect={selectZone}
        deployedSensors={deployments}
      />
    </div>
  );
}
```

## Component Architecture

### Sub-Components

1. **MapLegend**
   - Renders the risk level and sensor type legend
   - Uses Leaflet Control API
   - Automatically positioned in bottom-right corner

2. **MapViewController**
   - Handles automatic map view updates when zone is selected
   - Calculates bounds and fits map to selected zone
   - Provides smooth transitions

### Helper Functions

- `createSensorIcon()`: Creates custom div icons for sensor markers
- `RISK_COLORS`: Maps risk levels to color codes
- `RISK_LABELS`: Maps risk levels to display names

## Styling

The component uses:
- Tailwind CSS for popup content styling
- Inline styles for dynamic colors based on risk levels
- Custom CSS classes for Leaflet customization (defined in `index.css`)

## Integration with Zustand Stores

The component integrates with:
- `useZonesStore`: For zone data and selection state
- `useSensorDeploymentsStore`: For sensor deployment data

## Requirements Satisfied

- ✅ **Requirement 1.1**: Display map of Bingham Canyon Mine divided into zones
- ✅ **Requirement 1.4**: Click on zone to display detailed risk metrics
- ✅ **Requirement 6.1**: Dashboard displays mine map with zones and risk levels

## Future Enhancements

Potential improvements for future tasks:
- Real-time zone risk updates via IPC events
- Drawing tools for creating new zones
- Heatmap overlay for sensor data
- 3D terrain visualization
- Historical risk level animation
- Export map as image
- Custom base map layers (satellite, terrain)
