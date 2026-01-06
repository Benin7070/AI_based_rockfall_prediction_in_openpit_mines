# Data Export and Archival System

This document describes the data logging, export, and archival functionality implemented for the Rockfall Prediction System.

## Overview

The system provides comprehensive data management capabilities including:
- Automatic sensor data logging to database
- Manual and scheduled data export (CSV and JSON formats)
- Automatic data archival with configurable retention policies
- Storage capacity monitoring
- Data cleanup functionality

## Components

### 1. DataExportService

The `DataExportService` handles all data export and archival operations.

**Key Features:**
- Export data in CSV or JSON format
- Filter by data type, date range, zone, or deployment
- Archive old data to separate files
- Monitor storage usage
- List and manage export/archive files

**Usage Example:**
```typescript
import { DataExportService } from './services/DataExportService';

const exportService = new DataExportService(dataService, './exports', './archives');

// Export all data as JSON
const result = await exportService.exportData({
  type: 'all',
  format: 'json'
});

// Export environmental data for specific zone as CSV
const result2 = await exportService.exportData({
  type: 'environmental',
  format: 'csv',
  zoneId: 'zone-123',
  dateRange: {
    start: new Date('2024-01-01'),
    end: new Date('2024-12-31')
  }
});

// Get storage information
const storageInfo = exportService.getStorageInfo('./data/rockfall.db');
console.log(`Database size: ${storageInfo.databaseSize} bytes`);
console.log(`Usage: ${storageInfo.usagePercent}%`);

// Archive old data
const archiveResult = await exportService.archiveData({
  olderThanDays: 90,
  types: ['environmental', 'radar', 'logs'],
  deleteAfterArchive: true
});
```

### 2. ArchivalScheduler

The `ArchivalScheduler` manages automatic data archival on a schedule using cron expressions.

**Key Features:**
- Schedule automatic archival tasks
- Configurable retention periods
- Select which data types to archive
- Option to delete data after archiving
- Manual trigger capability

**Usage Example:**
```typescript
import { ArchivalScheduler } from './services/ArchivalScheduler';

const scheduler = new ArchivalScheduler(
  dataService,
  exportService,
  {
    enabled: true,
    schedule: '0 2 * * *', // Daily at 2 AM
    retentionDays: 90,
    types: ['environmental', 'radar', 'logs'],
    deleteAfterArchive: true
  }
);

// Start the scheduler
scheduler.start();

// Manually trigger archival
await scheduler.triggerArchival();

// Update configuration
scheduler.updateConfig({
  retentionDays: 60,
  enabled: true
});

// Stop the scheduler
scheduler.stop();
```

### 3. Automatic Data Logging

Data logging is automatically handled by the `HardwareService` when sensor data is received.

**What Gets Logged:**
- Environmental sensor readings (temperature, pressure, moisture, accelerometer, gyroscope)
- Radar sensor readings (angle, distance, rain status)
- System logs (info, warning, error)
- Predictions and risk assessments

**Database Tables:**
- `environmental_readings` - Environmental sensor data
- `radar_readings` - Radar sensor data
- `predictions` - ML model predictions
- `system_logs` - System events and errors

## Export Formats

### JSON Format

JSON exports include complete data structures with metadata:

```json
{
  "exportDate": "2024-10-06T12:00:00.000Z",
  "options": {
    "type": "environmental",
    "dateRange": {
      "start": "2024-01-01T00:00:00.000Z",
      "end": "2024-12-31T23:59:59.999Z"
    }
  },
  "environmental": [
    {
      "deployment": {
        "id": "deploy-123",
        "zoneId": "zone-1",
        "ipAddress": "192.168.1.100",
        "deployedAt": "2024-01-01T00:00:00.000Z",
        "status": "active"
      },
      "readings": [
        {
          "id": 1,
          "deploymentId": "deploy-123",
          "timestamp": "2024-01-01T12:00:00.000Z",
          "temperatureBmp": 25.5,
          "temperatureMpu": 25.3,
          "pressure": 1013.25,
          "soilMoisture": 450,
          "accelX": 0.01,
          "accelY": 0.02,
          "accelZ": 9.81,
          "gyroX": 0.0,
          "gyroY": 0.0,
          "gyroZ": 0.0,
          "wifiRssi": -65
        }
      ]
    }
  ]
}
```

### CSV Format

CSV exports are optimized for spreadsheet analysis:

**Environmental Data:**
```csv
Environmental Sensor Data
Deployment ID,Zone ID,Timestamp,Temp BMP (°C),Temp MPU (°C),Pressure (hPa),Soil Moisture,Accel X,Accel Y,Accel Z,Gyro X,Gyro Y,Gyro Z,WiFi RSSI
deploy-123,zone-1,2024-01-01T12:00:00.000Z,25.5,25.3,1013.25,450,0.01,0.02,9.81,0.0,0.0,0.0,-65
```

**Radar Data:**
```csv
Radar Sensor Data
Deployment ID,Zone ID,Timestamp,Angle (°),Distance (cm),Rain Percent (%),Rain Status
deploy-456,zone-1,2024-01-01T12:00:00.000Z,90,150,5.2,LIGHT_RAIN
```

## IPC API

The following IPC channels are available for the renderer process:

### Export Data
```typescript
window.electronAPI.exportData({
  type: 'environmental',
  format: 'csv',
  dateRange: {
    start: new Date('2024-01-01'),
    end: new Date('2024-12-31')
  },
  zoneId: 'zone-123'
});
// Returns: { success: boolean, path?: string, error?: string }
```

### Get Storage Info
```typescript
window.electronAPI.getStorageInfo();
// Returns: { success: boolean, storageInfo?: StorageInfo, error?: string }
```

### List Exports
```typescript
window.electronAPI.listExports();
// Returns: { success: boolean, exports?: ExportFile[], error?: string }
```

### List Archives
```typescript
window.electronAPI.listArchives();
// Returns: { success: boolean, archives?: ExportFile[], error?: string }
```

### Trigger Manual Archival
```typescript
window.electronAPI.triggerArchival({
  olderThanDays: 90,
  types: ['environmental', 'radar', 'logs'],
  deleteAfterArchive: true
});
// Returns: { success: boolean, archived: number, error?: string }
```

### Cleanup Old Exports
```typescript
window.electronAPI.cleanupExports(30); // Delete exports older than 30 days
// Returns: { success: boolean, deletedCount?: number, error?: string }
```

### Get Archival Status
```typescript
window.electronAPI.getArchivalStatus();
// Returns: { success: boolean, config?: ArchivalConfig, isRunning?: boolean, error?: string }
```

### Update Archival Configuration
```typescript
window.electronAPI.updateArchivalConfig({
  enabled: true,
  retentionDays: 60,
  schedule: '0 3 * * *' // Daily at 3 AM
});
// Returns: { success: boolean, error?: string }
```

## UI Component

The `DataExportPanel` component provides a user interface for:
- Exporting data with various filters
- Viewing storage usage
- Managing archival settings
- Viewing recent exports and archives
- Triggering manual archival
- Cleaning up old files

**Usage:**
```tsx
import { DataExportPanel } from './components/DataExportPanel';

function App() {
  return (
    <div>
      <DataExportPanel />
    </div>
  );
}
```

## Configuration

Default configuration in `config.json`:

```json
{
  "database": {
    "path": "./data/rockfall.db",
    "backupInterval": 86400000
  },
  "archival": {
    "enabled": true,
    "schedule": "0 2 * * *",
    "retentionDays": 90,
    "types": ["environmental", "radar", "logs"],
    "deleteAfterArchive": true
  }
}
```

### Cron Schedule Examples

- `0 2 * * *` - Daily at 2:00 AM
- `0 */6 * * *` - Every 6 hours
- `0 0 * * 0` - Weekly on Sunday at midnight
- `0 0 1 * *` - Monthly on the 1st at midnight

## Storage Management

### Monitoring

The system monitors:
- Database file size
- Total disk space
- Used disk space
- Usage percentage

### Alerts

Storage alerts are triggered when:
- Usage exceeds 80% (warning)
- Usage exceeds 90% (critical)

### Cleanup Strategies

1. **Automatic Archival**: Old data is automatically archived based on retention policy
2. **Manual Archival**: Trigger archival on-demand
3. **Export Cleanup**: Remove old export files
4. **Data Deletion**: Optionally delete data after archiving

## Best Practices

1. **Regular Exports**: Export critical data regularly for backup
2. **Retention Policy**: Set appropriate retention days based on storage capacity
3. **Archive Before Delete**: Always archive data before deletion
4. **Monitor Storage**: Check storage usage regularly
5. **Test Restores**: Periodically verify archived data can be restored
6. **Schedule Off-Peak**: Run archival during low-activity periods (e.g., 2 AM)

## Testing

Run the test script to verify functionality:

```bash
npm run test:export
```

Or manually:

```bash
npx tsx src/services/test-export.ts
```

## Troubleshooting

### Export Fails

- Check disk space availability
- Verify export directory permissions
- Check database connection

### Archival Not Running

- Verify `enabled: true` in configuration
- Check cron schedule syntax
- Review system logs for errors

### Large Database Size

- Reduce retention days
- Enable `deleteAfterArchive`
- Run manual archival
- Export and delete old data

## Requirements Satisfied

This implementation satisfies the following requirements from the spec:

- **8.1**: Automatic sensor data logging to database ✓
- **8.2**: Radar scan storage for historical analysis ✓
- **8.3**: Prediction logging with actual outcomes ✓
- **8.4**: Data export functionality in CSV and JSON ✓
- **8.5**: Storage capacity alerts and archival options ✓

## Future Enhancements

- Compression for archived files
- Cloud backup integration
- Incremental exports
- Custom export templates
- Data anonymization options
- Automated backup verification
