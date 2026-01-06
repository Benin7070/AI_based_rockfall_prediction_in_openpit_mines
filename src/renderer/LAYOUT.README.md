# Main Application Layout and Routing

## Overview

The main application layout provides a comprehensive navigation system with multiple views, a collapsible sidebar, system status indicators, and error handling. This implementation fulfills Task 14 requirements.

## Architecture

### Layout Structure

```
┌─────────────────────────────────────────────────────────────┐
│                    Header with Status Bar                    │
│  - Title & Mine Name                                         │
│  - System Status Indicators (Modules, Risk, Predictions)    │
│  - Navigation Tabs (Map, Sensors, Predictions, etc.)        │
└─────────────────────────────────────────────────────────────┘
┌──────────┬──────────────────────────────────────────────────┐
│          │                                                   │
│ Sidebar  │              Main Content Area                   │
│          │                                                   │
│ - Zones  │  - Map View                                      │
│ - Quick  │  - Sensor Dashboard                              │
│   Actions│  - Predictions                                   │
│          │  - Configuration                                 │
│          │  - Health Monitoring                             │
│          │  - Data Export                                   │
│          │                                                   │
└──────────┴──────────────────────────────────────────────────┘
```

## Features Implemented

### 1. Main Application Layout ✅

- **Responsive Design**: Flexbox-based layout that adapts to different screen sizes
- **Three-Section Layout**: Header, Sidebar, and Main Content
- **Collapsible Sidebar**: Toggle button to maximize content area
- **Consistent Styling**: Dark theme with TailwindCSS

### 2. Tab/View Switching ✅

Six main views accessible via navigation tabs:

1. **Map View** 🗺️
   - Interactive mine map with zone visualization
   - Zone detail panel on selection
   - Risk level color coding

2. **Sensors View** 📊
   - Real-time sensor data dashboard
   - Zone-specific sensor monitoring
   - Historical trend charts

3. **Predictions View** 🔮
   - Risk predictions for selected zone
   - All predictions overview when no zone selected
   - Confidence intervals and recommended actions

4. **Configuration View** ⚙️
   - Module connection management
   - IP address configuration
   - Sensor calibration controls

5. **Health View** 💚
   - System health monitoring
   - Module connectivity status
   - Resource usage tracking

6. **Export View** 📥
   - Data export functionality
   - Date range selection
   - CSV/JSON format options

### 3. Header with System Status Indicators ✅

Real-time status indicators showing:

- **Active Modules**: `X/Y Modules` with connection status indicator
- **High Risk Zones**: Count of zones with high/very-high risk
- **Active Predictions**: Number of future predictions
- **Current Time**: Real-time clock display

Each indicator uses:
- Color-coded status (green/red pulse for connectivity)
- Icon representation
- Compact display format

### 4. Sidebar for Zone List and Quick Actions ✅

**Zone List Section**:
- All zones displayed with:
  - Zone name
  - Risk level indicator (color-coded dot)
  - Risk score
  - Sensor count
  - Prediction count
- Click to select zone
- Visual highlight for selected zone

**Quick Actions Section**:
- Add Module button (→ Configuration view)
- Export Data button (→ Export view)
- Easy access to common tasks

**Collapsible Feature**:
- Toggle button to hide/show sidebar
- Smooth transition animation
- Maximizes content viewing area

### 5. Responsive Layout ✅

**Breakpoint Handling**:
- Flexbox-based responsive design
- Sidebar width: 256px (16rem)
- Content area: Flexible (flex-1)
- Minimum viable layout maintained

**Adaptive Components**:
- Sidebar collapses for more space
- Content areas use overflow-auto for scrolling
- Fixed header prevents content overlap

### 6. Loading States and Error Boundaries ✅

**Loading States**:
- `LoadingSpinner` component for async operations
- Suspense boundaries for lazy-loaded components
- Smooth loading transitions

**Error Boundaries**:
- `ErrorBoundary` component wraps entire app
- Catches and displays React errors gracefully
- Provides:
  - Error message display
  - Stack trace (expandable)
  - "Try Again" button
  - "Reload Application" button
  - Troubleshooting tips

**Empty States**:
- `EmptyState` component for no-data scenarios
- Contextual messages and icons
- Action buttons to guide users

## Component Structure

### Main Components

#### `App.tsx`
Main application component with:
- View mode state management
- Sidebar collapse state
- Zone selection handling
- System status calculations
- View routing logic

#### `ErrorBoundary.tsx`
Error handling component:
- Catches React component errors
- Displays user-friendly error UI
- Provides recovery options
- Logs errors to console

#### Helper Components

**`LoadingSpinner`**
```tsx
function LoadingSpinner() {
  return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-500 mx-auto mb-4"></div>
        <p className="text-gray-400">Loading...</p>
      </div>
    </div>
  );
}
```

**`EmptyState`**
```tsx
interface EmptyStateProps {
  icon: string;
  title: string;
  message: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}
```

**`ZoneDetailPanel`**
Displays detailed information for selected zone:
- Risk assessment
- Deployed sensors
- Last updated timestamp

## State Management

### View Mode
```typescript
type ViewMode = 'map' | 'sensors' | 'predictions' | 'configuration' | 'health' | 'export';
const [viewMode, setViewMode] = useState<ViewMode>('map');
```

### Sidebar State
```typescript
const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
```

### Store Integration
- `useZonesStore`: Zone data and selection
- `useSensorDeploymentsStore`: Sensor module deployments
- `usePredictionsStore`: Risk predictions
- `useStoreInitialization`: IPC listeners setup

## Navigation Flow

### View Switching
1. User clicks navigation tab in header
2. `setViewMode()` updates state
3. Conditional rendering shows appropriate view
4. Suspense handles loading states

### Zone Selection
1. User clicks zone in sidebar or map
2. `selectZone()` updates global state
3. All views react to selected zone
4. Detail panel appears (in map view)

### Quick Actions
1. User clicks quick action button
2. View mode changes to target view
3. Relevant component loads

## Styling

### Color Scheme

**Risk Levels**:
- Safe: `#10b981` (green)
- Low: `#84cc16` (lime)
- Medium: `#eab308` (yellow)
- High: `#f97316` (orange)
- Very High: `#ef4444` (red)

**UI Elements**:
- Background: `bg-gray-900`
- Panels: `bg-gray-800`
- Borders: `border-gray-700`
- Text: `text-white`, `text-gray-400`
- Active: `bg-blue-600`
- Hover: `hover:bg-gray-600`

### Transitions
- All interactive elements use `transition-colors`
- Smooth hover effects
- Visual feedback on interactions

## Requirements Mapping

### Requirement 6.1: Mine Map Display ✅
- Map view with zone visualization
- Color-coded risk levels
- Zone selection functionality

### Requirement 6.2: Real-time Sensor Dashboard ✅
- Sensor view with live data
- Historical trend charts
- Connection status indicators

### Requirement 6.3: Radar Visualization ✅
- Integrated in sensor dashboard
- Accessible via sensors view
- Real-time updates

### Requirement 6.4: Predictions Timeline ✅
- Dedicated predictions view
- Timeline of predicted events
- Risk indicators and confidence intervals

## Usage Examples

### Switching Views
```typescript
// Navigate to configuration
setViewMode('configuration');

// Navigate to sensors for specific zone
selectZone('zone-1');
setViewMode('sensors');
```

### Handling Empty States
```typescript
{selectedZoneId ? (
  <SensorDashboard zoneId={selectedZoneId} />
) : (
  <EmptyState
    icon="📊"
    title="No Zone Selected"
    message="Select a zone from the sidebar"
    action={{
      label: "Select First Zone",
      onClick: () => zones.length > 0 && selectZone(zones[0].id)
    }}
  />
)}
```

### Error Recovery
```typescript
<ErrorBoundary>
  <App />
</ErrorBoundary>
```

## Testing Recommendations

### Manual Testing
1. **Navigation**: Click all tabs, verify view changes
2. **Sidebar**: Toggle collapse, verify layout adjustment
3. **Zone Selection**: Select zones, verify state updates
4. **Empty States**: Test with no data scenarios
5. **Error Handling**: Trigger errors, verify boundary catches them
6. **Responsive**: Resize window, verify layout adapts

### Integration Testing
1. Verify IPC communication with main process
2. Test store updates reflect in UI
3. Verify real-time data updates
4. Test navigation state persistence

## Future Enhancements

### Potential Improvements
1. **Keyboard Navigation**: Add keyboard shortcuts for view switching
2. **Breadcrumbs**: Show navigation history
3. **View History**: Back/forward navigation
4. **Customizable Layout**: User-configurable sidebar position
5. **Multi-window Support**: Detachable panels
6. **Themes**: Light/dark mode toggle
7. **Accessibility**: ARIA labels, screen reader support
8. **Mobile Responsive**: Touch-friendly controls

### Performance Optimizations
1. Lazy load view components
2. Virtualize long zone lists
3. Memoize expensive calculations
4. Debounce real-time updates

## Troubleshooting

### Common Issues

**Views not switching**:
- Check `viewMode` state updates
- Verify conditional rendering logic

**Sidebar not collapsing**:
- Check `sidebarCollapsed` state
- Verify toggle button handler

**Empty states showing incorrectly**:
- Verify data loading from stores
- Check conditional rendering conditions

**Error boundary not catching errors**:
- Ensure ErrorBoundary wraps component tree
- Check error is thrown during render

## Conclusion

The main application layout provides a robust, user-friendly interface for the Rockfall Prediction System. It successfully implements all required features including navigation, system status monitoring, responsive design, and error handling, creating a professional and maintainable foundation for the application.
