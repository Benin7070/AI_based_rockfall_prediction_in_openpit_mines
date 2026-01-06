# UI Styling and Polish Guide

## Overview
This document describes the comprehensive styling system implemented for the Rockfall Prediction System, including color schemes, animations, loading states, tooltips, and responsive design.

## Color Scheme

### Risk Level Colors
Consistent color coding is used throughout the application for risk levels:

- **Safe**: `#10b981` (Green) - Low probability of rockfall
- **Low Risk**: `#84cc16` (Lime) - Minimal concern
- **Medium Risk**: `#eab308` (Yellow) - Moderate attention required
- **High Risk**: `#f97316` (Orange) - Significant concern
- **Very High Risk**: `#ef4444` (Red) - Critical attention required

### Theme Colors
- **Primary**: Blue (`#3b82f6`) - Main actions and highlights
- **Secondary**: Gray (`#4b5563`) - Secondary actions
- **Success**: Green (`#10b981`) - Positive states
- **Warning**: Yellow (`#eab308`) - Caution states
- **Danger**: Red (`#ef4444`) - Error states
- **Info**: Blue (`#3b82f6`) - Informational states

## Dark Mode Support

The application supports both light and dark themes:

### Dark Mode (Default)
- Background: `#111827` (gray-900)
- Cards: `#1f2937` (gray-800)
- Text: `#ffffff` (white)
- Secondary text: `#9ca3af` (gray-400)

### Light Mode
- Background: `#f3f4f6` (gray-100)
- Cards: `#ffffff` (white)
- Text: `#111827` (gray-900)
- Secondary text: `#6b7280` (gray-500)

Toggle between themes using the sun/moon icon in the header.

## Animations

### Available Animations

1. **slide-in**: Slides content from right (0.3s)
2. **slide-in-left**: Slides content from left (0.3s)
3. **fade-in**: Fades content in (0.3s)
4. **fade-in-up**: Fades and moves up (0.4s)
5. **pulse-slow**: Slow pulsing effect (2s infinite)
6. **spin-slow**: Slow rotation (3s infinite)
7. **bounce-subtle**: Subtle bounce (2s infinite)
8. **shimmer**: Shimmer effect for loading skeletons (2s infinite)

### Usage Examples

```tsx
// Fade in with upward motion
<div className="animate-fade-in-up">Content</div>

// Slide in from left
<aside className="animate-slide-in-left">Sidebar</aside>

// Pulsing indicator
<div className="w-2 h-2 bg-green-500 animate-pulse-slow"></div>
```

## UI Components

### Button Component
```tsx
import { Button } from './components/ui';

<Button variant="primary" size="md" loading={false}>
  Click Me
</Button>
```

**Variants**: `primary`, `secondary`, `danger`, `success`, `ghost`
**Sizes**: `sm`, `md`, `lg`

### Badge Component
```tsx
import { Badge } from './components/ui';

<Badge variant="success" size="sm" pulse={true}>
  Active
</Badge>
```

**Variants**: `default`, `success`, `warning`, `danger`, `info`
**Sizes**: `sm`, `md`, `lg`

### Card Component
```tsx
import { Card } from './components/ui';

<Card 
  title="Sensor Data" 
  subtitle="Real-time readings"
  icon="📊"
  variant="elevated"
  padding="md"
>
  {/* Card content */}
</Card>
```

**Variants**: `default`, `elevated`, `bordered`
**Padding**: `none`, `sm`, `md`, `lg`

### Tooltip Component
```tsx
import { Tooltip } from './components/ui';

<Tooltip content="Helpful information" position="top">
  <button>Hover me</button>
</Tooltip>
```

**Positions**: `top`, `bottom`, `left`, `right`

## Loading States

### Loading Skeleton
```tsx
import { LoadingSkeleton, CardSkeleton, ChartSkeleton } from './components/ui';

// Basic skeleton
<LoadingSkeleton variant="rectangular" width="100%" height="20px" />

// Card skeleton
<CardSkeleton />

// Chart skeleton
<ChartSkeleton />
```

**Variants**: `text`, `circular`, `rectangular`, `card`

### Loading Spinner
Used for async operations:
```tsx
<div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-500"></div>
```

## Responsive Design

### Breakpoints
- **Mobile**: < 768px
- **Tablet**: 768px - 1024px
- **Desktop**: > 1024px

### Responsive Utilities
```css
.responsive-hide-mobile { display: none; } /* < 768px */
.responsive-hide-tablet { display: none; } /* < 1024px */
```

### Responsive Classes
Use Tailwind's responsive prefixes:
```tsx
<div className="text-sm md:text-base lg:text-lg">
  Responsive text
</div>
```

## Custom Scrollbars

Custom styled scrollbars are available via the `.custom-scrollbar` class:

```tsx
<div className="overflow-y-auto custom-scrollbar">
  {/* Scrollable content */}
</div>
```

Features:
- Slim 8px width
- Rounded corners
- Hover effects
- Dark mode support

## Glow Effects

Shadow glow effects for emphasis:

```tsx
// Small glow
<div className="shadow-glow-sm">Content</div>

// Medium glow (default)
<div className="shadow-glow-md">Content</div>

// Large glow
<div className="shadow-glow-lg">Content</div>

// Colored glows
<div className="shadow-glow-green">Success</div>
<div className="shadow-glow-red">Error</div>
<div className="shadow-glow-yellow">Warning</div>
```

## Accessibility

### Focus States
All interactive elements have visible focus indicators:
```css
*:focus-visible {
  outline: 2px solid #3b82f6;
  outline-offset: 2px;
}
```

### Reduced Motion
Respects user's motion preferences:
```css
@media (prefers-reduced-motion: reduce) {
  /* Animations are minimized */
}
```

### ARIA Labels
Always include appropriate ARIA labels:
```tsx
<button aria-label="Toggle theme">
  {theme === 'dark' ? '☀️' : '🌙'}
</button>
```

## Best Practices

### 1. Consistent Spacing
Use Tailwind's spacing scale:
- `gap-2` (0.5rem)
- `gap-4` (1rem)
- `gap-6` (1.5rem)

### 2. Transition Duration
Standard transition: `duration-200` (200ms)
Longer transitions: `duration-300` (300ms)

### 3. Hover States
Always provide hover feedback:
```tsx
<button className="hover:bg-gray-600 hover:scale-105 transition-all">
  Button
</button>
```

### 4. Loading States
Show loading indicators for async operations:
```tsx
<Button loading={isLoading}>Submit</Button>
```

### 5. Empty States
Provide helpful empty states:
```tsx
<EmptyState
  icon="📊"
  title="No Data"
  message="Deploy sensors to start collecting data"
  action={{ label: "Add Sensor", onClick: handleAdd }}
/>
```

## Performance Considerations

1. **Animations**: Use CSS animations over JavaScript
2. **Transitions**: Limit to specific properties
3. **Shadows**: Use sparingly for performance
4. **Images**: Optimize and lazy load when possible

## Testing Checklist

- [ ] All colors meet WCAG contrast requirements
- [ ] Animations respect reduced motion preferences
- [ ] Focus indicators are visible on all interactive elements
- [ ] Components work in both light and dark modes
- [ ] Responsive design works on mobile, tablet, and desktop
- [ ] Loading states are shown for all async operations
- [ ] Tooltips provide helpful context
- [ ] Empty states guide users appropriately
