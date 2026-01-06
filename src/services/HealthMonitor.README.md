# Health Monitoring System

## Overview

The Health Monitoring System provides comprehensive monitoring of module connectivity, WiFi signal strength, and system resources for the Rockfall Prediction System.

## Components

### HealthMonitorService

The `HealthMonitorService` is responsible for:
- Monitoring connectivity status of all ESP32 modules
- Tracking WiFi signal strength (RSSI)
- Monitoring system resources (CPU, memory, network)
- Detecting health issues and anomalies
- Automatic reconnection attempts for failed modules
- Health check logging

### HealthStatusDashboard

The `HealthStatusDashboard` React component provides:
- Real-time display of overall system health status
- Individual module health cards with detailed metrics
- System resource usage visualization
- Issues log with severity indicators
- Automatic updates every 5 seconds

## Features

### Module Health Monitoring

Each connected module is monitored for:
- **Connection Status**: Online/offline state
- **Latency**: Response time for data requests
- **WiFi Signal Strength**: RSSI in dBm with quality rating
- **Uptime**: How long the module has been running
- **Error Count**: Number of failed requests
- **Health Status**: healthy, degraded, critical, or offline

### WiFi Signal Quality Thresholds

- **Excellent**: >= -50 dBm
- **Good**: >= -70 dBm
- **Fair**: >= -80 dBm
- **Poor**: < -80 dBm

### System Resource Monitoring

- **CPU Usage**: Percentage utilization with warning/critical thresholds
- **Memory Usage**: Total, used, and free memory with percentage
- **Network**: Active connections count
- **System Uptime**: How long the system has been running

### Health Status Levels

#### Overall System Status
- **Healthy**: All modules operational, resources within normal range
- **Degraded**: Some modules experiencing issues or elevated resource usage
- **Critical**: Modules offline or resources at critical levels

#### Module Status
- **Healthy**: Connected, low latency, good signal, no errors
- **Degraded**: Connected but with elevated latency, fair signal, or some errors
- **Critical**: High latency, poor signal, or many errors
- **Offline**: Not connected

### Issue Detection

The system automatically detects and reports:
- Module connectivity issues
- High latency (>1000ms warning, >2000ms critical)
- Poor WiFi signal strength
- Elevated error counts
- Delayed data reception
- High CPU usage (>70% warning, >90% critical)
- High memory usage (>80% warning, >95% critical)
- Offline modules

### Automatic Reconnection

When enabled, the health monitor will:
- Detect failed or degraded modules
- Log reconnection attempts
- Work with HardwareService's existing reconnection logic
- Track reconnection success/failure

## Configuration

### Default Configuration

```typescript
{
  checkInterval: 5000, // Health check every 5 seconds
  wifiThresholds: {
    good: -50,  // dBm
    fair: -70,  // dBm
    poor: -80   // dBm
  },
  resourceThresholds: {
    cpuWarning: 70,      // percentage
    cpuCritical: 90,     // percentage
    memoryWarning: 80,   // percentage
    memoryCritical: 95   // percentage
  },
  reconnectOnFailure: true
}
```

### Updating Configuration

Configuration can be updated via IPC:

```typescript
await window.electronAPI.updateHealthConfig({
  checkInterval: 10000, // Check every 10 seconds
  wifiThresholds: {
    good: -60,
    fair: -75,
    poor: -85
  }
});
```

## Usage

### Backend (Main Process)

The health monitor is automatically initialized and started when the application launches:

```typescript
// In ipc-handlers.ts
healthMonitor = new HealthMonitorService(dataService, hardwareService, {
  checkInterval: 5000,
  reconnectOnFailure: true
});

healthMonitor.on('health-check', (result: HealthCheckResult) => {
  emitToRenderer('health-update', result);
});

healthMonitor.start();
```

### Frontend (Renderer Process)

Use the `HealthStatusDashboard` component:

```tsx
import { HealthStatusDashboard } from './components';

function App() {
  return (
    <div>
      <HealthStatusDashboard />
    </div>
  );
}
```

### Manual Health Check

Request a health check programmatically:

```typescript
const result = await window.electronAPI.requestHealthCheck();
if (result.success) {
  console.log('Health status:', result.health.overallStatus);
  console.log('Modules:', result.health.modules);
  console.log('Resources:', result.health.systemResources);
  console.log('Issues:', result.health.issues);
}
```

### Listen for Health Updates

```typescript
const unsubscribe = window.electronAPI.onHealthUpdate((health) => {
  console.log('Health update received:', health);
  // Update UI with health data
});

// Cleanup when component unmounts
return () => unsubscribe();
```

## Health Check Result Structure

```typescript
interface HealthCheckResult {
  timestamp: Date;
  overallStatus: 'healthy' | 'degraded' | 'critical';
  modules: ModuleHealth[];
  systemResources: SystemResources;
  issues: HealthIssue[];
}

interface ModuleHealth {
  moduleId: string;
  moduleType: 'environmental' | 'radar';
  ipAddress: string;
  zoneId: string;
  connected: boolean;
  lastSeen: Date;
  latency: number;
  wifiRssi: number;
  uptime: number;
  errorCount: number;
  status: 'healthy' | 'degraded' | 'critical' | 'offline';
  issues: string[];
}

interface SystemResources {
  cpu: {
    usage: number;
    cores: number;
    model: string;
  };
  memory: {
    total: number;
    used: number;
    free: number;
    usagePercent: number;
  };
  network: {
    activeConnections: number;
    bytesReceived: number;
    bytesSent: number;
  };
  uptime: number;
}

interface HealthIssue {
  severity: 'info' | 'warning' | 'critical';
  module: string;
  message: string;
  timestamp: Date;
}
```

## Logging

All health-related events are logged to the system logs:

- Health monitoring start/stop
- Critical issues detected
- Reconnection attempts
- Configuration changes

View logs via:
```typescript
const result = await window.electronAPI.getLogs('warning', 100);
```

## Integration with Other Services

### HardwareService Integration

The health monitor works closely with HardwareService:
- Reads connection status from active connections
- Accesses WiFi RSSI from module data
- Monitors latency and error counts
- Coordinates with existing reconnection logic

### DataService Integration

Health data is logged to the database:
- Critical issues logged as errors
- Reconnection attempts logged as info
- Configuration changes logged

### AlertService Integration

Health issues can trigger alerts:
- Critical module failures
- System resource exhaustion
- Multiple offline modules

## Best Practices

1. **Monitor Regularly**: Keep the default 5-second interval for timely issue detection
2. **Review Issues**: Check the issues log regularly for patterns
3. **Adjust Thresholds**: Customize thresholds based on your environment
4. **Enable Reconnection**: Keep automatic reconnection enabled for resilience
5. **Check WiFi**: Ensure modules have good WiFi signal strength (-50 to -70 dBm)
6. **Resource Management**: Monitor system resources to prevent performance degradation

## Troubleshooting

### Module Shows as Offline
- Check physical module power and network connection
- Verify IP address is correct
- Check WiFi signal strength at module location
- Review system logs for connection errors

### High Latency
- Check network congestion
- Verify WiFi signal strength
- Consider reducing polling intervals
- Check for interference

### High Error Count
- Review module logs for specific errors
- Check network stability
- Verify module firmware is up to date
- Consider module replacement if hardware issue

### System Resource Issues
- Close unnecessary applications
- Check for memory leaks
- Monitor long-running processes
- Consider hardware upgrades if consistently high

## Requirements Satisfied

This implementation satisfies the following requirements from the design document:

- **10.1**: Module connectivity monitoring implemented
- **10.2**: Health check service for all modules created
- **10.3**: WiFi signal strength tracking added
- **10.4**: System resource monitoring (CPU, memory, network) implemented
- **10.5**: Health check logging to database implemented

Additional features:
- Automatic reconnection attempts for failed modules
- Real-time health status dashboard
- Issue detection and categorization
- Configurable thresholds and intervals
