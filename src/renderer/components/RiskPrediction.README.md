# RiskPrediction Component

## Overview

The `RiskPrediction` component displays comprehensive rockfall prediction information for a specific mine zone. It visualizes ML model predictions, risk assessments, contributing factors, recommended actions, and historical prediction trends.

## Features

### ✅ Implemented Features (Task 9)

1. **Component Layout**
   - Clean, organized layout with distinct sections
   - Responsive design with proper spacing
   - Professional styling with TailwindCSS

2. **Predicted Rockfall Date and Time**
   - Large, prominent display of predicted event date/time
   - Formatted for easy readability
   - Shows model version and generation timestamp

3. **Confidence Intervals Visualization**
   - Visual representation of confidence interval range
   - Lower and upper bound markers
   - Center prediction line
   - Formatted date labels for bounds

4. **Risk Level Categorization Display**
   - Color-coded risk level badges (Low/Medium/High/Very High)
   - Consistent color scheme:
     - Very High: Red
     - High: Orange
     - Medium: Yellow
     - Low: Blue
     - Safe: Green
   - Confidence percentage display

5. **Contributing Factors Breakdown**
   - Four key factors visualized:
     - Deformation (red)
     - Vibration (orange)
     - Moisture (blue)
     - Weather (purple)
   - Horizontal bar charts showing percentage contribution
   - Smooth animations on value changes

6. **Recommended Actions**
   - Context-aware action list based on risk level
   - Color-coded background matching risk severity
   - Icon indicators for urgency level
   - Bullet-point list format for clarity

7. **Historical Predictions Timeline**
   - Vertical timeline showing up to 10 recent predictions
   - Color-coded dots indicating risk level
   - Compact display with key information:
     - Predicted date
     - Risk level badge
     - Confidence percentage
     - Creation date
   - Visual timeline connector line

## Usage

```tsx
import RiskPrediction from './components/RiskPrediction';

function App() {
  const selectedZoneId = 'zone-1';
  
  return (
    <div>
      <RiskPrediction zoneId={selectedZoneId} />
    </div>
  );
}
```

## Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `zoneId` | `string` | Yes | The ID of the zone to display predictions for |

## Data Dependencies

The component relies on the following Zustand stores:

### usePredictionsStore
- `getLatestPredictionForZone(zoneId)` - Retrieves the most recent prediction
- `getPredictionsByZone(zoneId)` - Retrieves all predictions for historical timeline

### useZonesStore
- `zones` - Array of all zones (used to display zone name)

## Component Structure

```
RiskPrediction (Main Container)
├── Header (Zone name and title)
├── CurrentPrediction
│   ├── Risk Level Badge
│   ├── Confidence Display
│   ├── Predicted Date/Time
│   ├── Confidence Interval Visualization
│   └── Model Info
├── ContributingFactors
│   └── Factor Bar Charts (x4)
├── RecommendedActions
│   └── Action List
└── HistoricalTimeline
    └── Timeline Items
```

## Sub-Components

### CurrentPrediction
Displays the latest prediction with:
- Risk level badge with color coding
- Confidence percentage
- Predicted date and time
- Visual confidence interval
- Model metadata

### ContributingFactors
Shows four contributing factors as horizontal bar charts:
- Deformation
- Vibration
- Moisture
- Weather

Each factor displays percentage value and animated progress bar.

### RecommendedActions
Lists recommended actions based on risk level:
- Color-coded background matching risk severity
- Icon indicator (⚠️ for high/very-high, ⚡ for medium, ℹ️ for low)
- Bullet-point list of actions

### HistoricalTimeline
Displays recent predictions in chronological order:
- Vertical timeline with connecting line
- Color-coded dots for risk levels
- Compact cards showing key information
- Limited to 10 most recent predictions

## Empty State

When no predictions are available for a zone, the component displays:
- Informative message
- Explanation that predictions require sensor data
- Clean, centered layout

## Styling

The component uses TailwindCSS with a consistent design system:

### Colors
- **Very High Risk**: Red (red-500, red-100, red-800)
- **High Risk**: Orange (orange-500, orange-100, orange-800)
- **Medium Risk**: Yellow (yellow-500, yellow-100, yellow-800)
- **Low Risk**: Blue (blue-500, blue-100, blue-800)
- **Safe**: Green (green-500, green-100, green-800)

### Layout
- White background with rounded corners
- Shadow for depth
- Consistent padding (p-6)
- Proper spacing between sections (space-y-6)

## Requirements Mapping

This component satisfies the following requirements:

- **Requirement 4.3**: Display predicted date/time with confidence intervals ✅
- **Requirement 4.4**: Categorize risk as Low, Medium, High, or Very High ✅
- **Requirement 5.1**: Display risk categorization with color coding ✅
- **Requirement 5.3**: Display recommended actions based on risk level ✅
- **Requirement 6.4**: Show timeline of predicted events with risk indicators ✅

## Testing

Sample data and a demo component are provided in `RiskPrediction.test.tsx`:

```tsx
import { RiskPredictionDemo, samplePredictions, sampleZone } from './RiskPrediction.test';

// Use the demo component to test visually
<RiskPredictionDemo />
```

To test with real data:
1. Populate `usePredictionsStore` with predictions
2. Populate `useZonesStore` with zones
3. Render the component with a valid `zoneId`

## Future Enhancements

Potential improvements for future iterations:
- Interactive timeline with zoom/pan
- Export prediction data
- Comparison view for multiple zones
- Prediction accuracy tracking
- Real-time updates with animations
- Detailed factor analysis drill-down
- Custom action templates
- Alert integration
- Mobile-responsive optimizations

## Integration Example

```tsx
import React from 'react';
import RiskPrediction from './components/RiskPrediction';
import { useZonesStore } from './stores/useZonesStore';

function Dashboard() {
  const selectedZoneId = useZonesStore((state) => state.selectedZoneId);
  
  if (!selectedZoneId) {
    return <div>Select a zone to view predictions</div>;
  }
  
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div>
        {/* Other components like MineMap */}
      </div>
      <div>
        <RiskPrediction zoneId={selectedZoneId} />
      </div>
    </div>
  );
}
```

## Notes

- All dates are formatted using `toLocaleString()` for proper localization
- The component handles missing data gracefully with empty states
- Animations use CSS transitions for smooth visual updates
- The component is fully typed with TypeScript
- No external dependencies beyond React and existing stores
