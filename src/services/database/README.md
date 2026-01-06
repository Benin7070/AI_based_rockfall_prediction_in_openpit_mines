# Database Layer

This directory contains the database schema, initialization, and data access layer for the Rockfall Prediction System.

## Overview

The database layer uses SQLite with better-sqlite3 for fast, synchronous database operations. It provides:

- **Schema Management**: Versioned schema with migration support
- **Data Access**: Type-safe CRUD operations for all entities
- **Connection Pooling**: Singleton pattern for database connections
- **Error Handling**: Comprehensive error logging and recovery
- **Transactions**: Support for atomic operations

## Architecture

```
database/
├── schema.ts          # Table and index definitions
├── init.ts            # Database initialization
├── migrations.ts      # Schema migration system
├── index.ts           # Module exports
├── test-db.ts         # Test script
└── README.md          # This file

DataService.ts         # Main data access layer
```

## Database Schema

### Tables

1. **zones** - Mine zones with risk assessments
2. **sensor_deployments** - Deployed sensor modules
3. **environmental_readings** - Environmental sensor data
4. **radar_readings** - Radar scan data
5. **predictions** - ML model predictions
6. **system_logs** - Application logs
7. **schema_version** - Schema version tracking

### Indexes

- Optimized for time-series queries on readings
- Zone-based lookups for deployments and predictions
- Timestamp-based log retrieval

## Usage

### Initialize Database

```typescript
import { DataService } from './services/DataService';

const dataService = DataService.getInstance({
  databasePath: './data/rockfall.db',
  verbose: false
});
```

### Create Zone

```typescript
const zone = dataService.createZone({
  id: 'zone-1',
  name: 'North Slope',
  coordinates: [[40.5233, -112.1508], ...],
  riskLevel: 'medium',
  riskScore: 65.5,
  deployedSensors: []
});
```

### Create Sensor Deployment

```typescript
const deployment = dataService.createSensorDeployment({
  id: 'deploy-1',
  zoneId: 'zone-1',
  moduleType: 'environmental',
  ipAddress: '192.168.1.100',
  status: 'active',
  configuration: {
    pollingInterval: 1000,
    thresholds: {
      temperature: { min: -10, max: 50 }
    }
  }
});
```

### Store Sensor Reading

```typescript
const readingId = dataService.createEnvironmentalReading({
  deploymentId: 'deploy-1',
  temperatureBmp: 22.5,
  temperatureMpu: 22.3,
  pressure: 1013.25,
  soilMoisture: 450,
  accelX: 0.01,
  accelY: 0.02,
  accelZ: 9.81,
  gyroX: 0.0,
  gyroY: 0.0,
  gyroZ: 0.0,
  wifiRssi: -65
});
```

### Query Data

```typescript
// Get all zones
const zones = dataService.getAllZones();

// Get latest reading
const reading = dataService.getLatestEnvironmentalReading('deploy-1');

// Get historical readings
const readings = dataService.getEnvironmentalReadings('deploy-1', 100);

// Get predictions for zone
const predictions = dataService.getPredictionsByZone('zone-1', 10);
```

### Transactions

```typescript
dataService.transaction(() => {
  dataService.createEnvironmentalReading({ ... });
  dataService.createRadarReading({ ... });
  dataService.updateZone('zone-1', { riskLevel: 'high' });
});
```

### Backup Database

```typescript
dataService.backup('./backups/rockfall-backup.db');
```

## Migrations

The migration system allows schema evolution over time:

```typescript
// migrations.ts
export const MIGRATIONS: Migration[] = [
  {
    version: 2,
    up: (db) => {
      db.exec('ALTER TABLE zones ADD COLUMN new_field TEXT');
    },
    down: (db) => {
      db.exec('ALTER TABLE zones DROP COLUMN new_field');
    }
  }
];
```

Migrations run automatically on database initialization.

## Testing

Run the test script to verify database functionality:

```bash
# Compile TypeScript
npx tsc src/services/database/test-db.ts --outDir dist/test --module commonjs --esModuleInterop --resolveJsonModule --skipLibCheck

# Run test
node dist/test/services/database/test-db.js
```

The test creates a temporary database and verifies:
- Table creation
- CRUD operations
- Transactions
- Data retrieval
- Updates and deletes

## Performance Considerations

- **WAL Mode**: Write-Ahead Logging enabled for better concurrency
- **Indexes**: Optimized for common query patterns
- **Batch Operations**: Use transactions for multiple operations
- **Connection Pooling**: Singleton pattern prevents connection overhead

## Data Retention

Implement data cleanup for old readings:

```typescript
// Delete readings older than 30 days
const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
dataService.deleteOldEnvironmentalReadings(thirtyDaysAgo);
dataService.deleteOldRadarReadings(thirtyDaysAgo);
```

## Error Handling

All database operations include error handling:
- Errors are logged to system_logs table
- Foreign key constraints prevent orphaned records
- Transactions ensure data consistency

## Type Safety

All operations are fully typed using TypeScript interfaces from `src/shared/types.ts`:
- Zone
- SensorDeployment
- EnvironmentalReading
- RadarReading
- RockfallPrediction
- SystemLog
