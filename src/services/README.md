# Services Documentation

## HardwareService

The `HardwareService` manages communication with ESP32 hardware modules deployed in the field. It handles HTTP polling, connection health monitoring, automatic reconnection, and data validation.

### Features

- **HTTP Polling**: Automatically polls environmental modules (1 second interval) and radar modules (500ms interval)
- **Connection Health Monitoring**: Tracks connection status, latency, and error counts
- **Automatic Reconnection**: Implements exponential backoff for reconnection attempts
- **Data Validation**: Validates incoming sensor data before storage
- **Event Callbacks**: Provides callbacks for data updates and status changes
- **Database Integration**: Automatically stores sensor readings in the database

### Usage

```typescript
import { HardwareService } from './services/HardwareService';
import { DataService } from './services/DataService';

// Initialize services
const dataService = DataService.getInstance({
  databasePath: './data/rockfall.db'
});

const hardwareService = new HardwareService(dataService, {
  connectionTimeout: 5000,
  maxRetries: 3,
  baseBackoffMs: 1000,
  maxBackoffMs: 30000
});

// Register callbacks
hardwareService.onData((moduleId, data) => {
  console.log(`Received data from ${moduleId}:`, data);
});

hardwareService.onStatusChange((moduleId, status) => {
  console.log(`Module ${moduleId} status: ${status.status}`);
});

// Connect to modules
await hardwareService.connectEnvironmentalModule(
  '192.168.1.100',
  'zone-1',
  'env-deploy-1'
);

await hardwareService.connectRadarModule(
  '192.168.1.101',
  'zone-1',
  'radar-deploy-1'
);

// Calibrate soil sensor
await hardwareService.calibrateSoilSensor('env-deploy-1', 'dry');
await hardwareService.calibrateSoilSensor('env-deploy-1', 'wet');

// Get connection status
const status = hardwareService.getConnectionStatus('env-deploy-1');
console.log('Connection status:', status);

// Disconnect when done
await hardwareService.disconnectModule('env-deploy-1');
await hardwareService.cleanup();
```

### Configuration Options

- `connectionTimeout`: HTTP request timeout in milliseconds (default: 5000)
- `maxRetries`: Maximum reconnection attempts (default: 3)
- `baseBackoffMs`: Base delay for exponential backoff (default: 1000)
- `maxBackoffMs`: Maximum backoff delay (default: 30000)

### Connection States

- `connected`: Module is connected and responding
- `connecting`: Attempting to connect or reconnect
- `disconnected`: Module is intentionally disconnected
- `error`: Connection error occurred

### Reconnection Logic

When a module experiences connection errors:

1. After 3 consecutive polling errors, reconnection is triggered
2. Polling is paused during reconnection attempts
3. Exponential backoff is applied: delay = baseBackoffMs × 2^attempt
4. Maximum delay is capped at maxBackoffMs
5. After maxRetries attempts, the module is marked as disconnected

### Data Validation

The service validates all incoming data to ensure:

- Required fields are present
- Data types are correct
- Sensor status flags are valid
- Arrays have correct dimensions

Invalid data is rejected and logged as errors.

## Mock ESP32 Server

For development and testing, a mock ESP32 server is provided that simulates both environmental and radar modules.

### Running the Mock Server

```bash
npm run mock-esp32
```

This starts two HTTP servers:
- Environmental module: http://localhost:3001
- Radar module: http://localhost:3002

### Endpoints

**Environmental Module:**
- `GET /data` - Returns simulated environmental sensor data
- `POST /calibrate` - Accepts calibration requests (dry/wet)
- `GET /health` - Health check endpoint

**Radar Module:**
- `GET /data` - Returns simulated radar scan data
- `POST /control` - Accepts control commands
- `GET /health` - Health check endpoint

### Using in Code

```typescript
import { MockESP32Server } from './services/mock-esp32-server';

const mockServer = new MockESP32Server({
  environmentalPort: 3001,
  radarPort: 3002,
  verbose: true
});

await mockServer.start();

// Get URLs
const urls = mockServer.getUrls();
console.log('Environmental:', urls.environmental);
console.log('Radar:', urls.radar);

// Stop when done
await mockServer.stop();
```

## Testing

Run the hardware service tests:

```bash
npm run test:hardware
```

This test suite verifies:
- Module connection and disconnection
- Data polling at correct intervals
- Database storage of readings
- Connection status tracking
- Soil sensor calibration
- Automatic reconnection with exponential backoff
- Error handling and recovery

## DataService

The `DataService` provides a complete data access layer for the application database. See the [database README](./database/README.md) for detailed documentation.

### Key Features

- Singleton pattern for database access
- CRUD operations for all entities
- Transaction support
- Automatic logging
- Database backup functionality

## Integration

The services work together in the main application:

```typescript
// Initialize data service
const dataService = DataService.getInstance({
  databasePath: app.getPath('userData') + '/rockfall.db'
});

// Initialize hardware service
const hardwareService = new HardwareService(dataService);

// Load sensor deployments from database
const deployments = dataService.getAllSensorDeployments();

// Connect to active deployments
for (const deployment of deployments) {
  if (deployment.status === 'active') {
    if (deployment.moduleType === 'environmental') {
      await hardwareService.connectEnvironmentalModule(
        deployment.ipAddress,
        deployment.zoneId,
        deployment.id
      );
    } else if (deployment.moduleType === 'radar') {
      await hardwareService.connectRadarModule(
        deployment.ipAddress,
        deployment.zoneId,
        deployment.id
      );
    }
  }
}
```
