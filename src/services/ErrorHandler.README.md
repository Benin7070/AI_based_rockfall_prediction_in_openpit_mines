# ErrorHandler Service

## Overview

The ErrorHandler service provides centralized error handling and recovery for the Rockfall Prediction System. It categorizes errors, logs them to the database, notifies the UI, and attempts automatic recovery for recoverable errors.

## Features

- **Error Categorization**: Automatically categorizes errors into hardware, network, validation, ML, database, configuration, and system errors
- **Severity Levels**: Assigns severity levels (info, warning, error, critical) to errors
- **Automatic Logging**: Logs all errors to the system_logs database table
- **User Notifications**: Provides user-friendly error messages for UI display
- **Automatic Recovery**: Implements recovery strategies for common error types
- **Retry Logic**: Includes exponential backoff retry mechanism for network operations
- **Recovery Tracking**: Tracks recovery attempts to prevent infinite retry loops

## Usage

### Basic Error Handling

```typescript
import { ErrorHandler } from './ErrorHandler';

const errorHandler = ErrorHandler.getInstance();

// Initialize with DataService
errorHandler.initialize(dataService);

// Handle an error
try {
  await someOperation();
} catch (error) {
  errorHandler.handleError(error as Error, {
    module: 'HardwareService',
    operation: 'connectModule',
    moduleId: 'env-module-1'
  });
}
```

### Error Notifications

```typescript
// Register callback for error notifications
errorHandler.onError((error) => {
  console.log('Error occurred:', error.userMessage);
  // Show notification in UI
  showNotification(error.userMessage, error.severity);
});

// Remove callback
errorHandler.offError(callback);
```

### Retry with Exponential Backoff

```typescript
import { retryWithBackoff } from './ErrorHandler';

const result = await retryWithBackoff(
  async () => {
    return await fetchSensorData(moduleId);
  },
  {
    maxRetries: 3,
    initialDelayMs: 1000,
    maxDelayMs: 30000,
    onRetry: (attempt, error) => {
      console.log(`Retry attempt ${attempt}:`, error.message);
    }
  }
);
```

### Wrap Functions with Error Handling

```typescript
import { withErrorHandling } from './ErrorHandler';

const safeFetchData = withErrorHandling(
  async (moduleId: string) => {
    return await fetchSensorData(moduleId);
  },
  {
    module: 'HardwareService',
    moduleId: 'env-module-1'
  }
);

// Use the wrapped function
const data = await safeFetchData('env-module-1');
```

### Create Custom Errors

```typescript
import { createError, ErrorCategory } from './ErrorHandler';

throw createError(
  'Sensor reading out of valid range',
  ErrorCategory.DATA_VALIDATION,
  { value: 150, min: 0, max: 100 }
);
```

## Error Categories

- **HARDWARE_COMMUNICATION**: Connection issues with ESP32 modules
- **NETWORK**: General network connectivity problems
- **DATA_VALIDATION**: Invalid or out-of-range sensor data
- **ML_MODEL**: Machine learning model execution errors
- **DATABASE**: SQLite database operation errors
- **CONFIGURATION**: Configuration or settings errors
- **SYSTEM**: System resource errors (memory, disk, permissions)
- **UNKNOWN**: Unclassified errors

## Recovery Strategies

### Hardware Communication Errors
- Schedules automatic reconnection with exponential backoff
- Logs reconnection attempts
- Limits to 3 attempts per 5-minute window

### Data Validation Errors
- Skips invalid readings
- Logs validation failures
- Continues processing subsequent data

### ML Model Errors
- Falls back to simulation mode
- Logs fallback activation
- Allows system to continue operating

### Other Errors
- Logs for manual intervention
- Notifies administrators
- Preserves error details for debugging

## Integration with Services

### HardwareService Integration

```typescript
import { ErrorHandler, retryWithBackoff } from './ErrorHandler';

class HardwareService {
  private errorHandler = ErrorHandler.getInstance();

  async connectModule(ip: string, moduleId: string): Promise<boolean> {
    try {
      return await retryWithBackoff(
        async () => {
          const response = await fetch(`http://${ip}/status`);
          if (!response.ok) throw new Error('Connection failed');
          return true;
        },
        {
          maxRetries: 3,
          onRetry: (attempt, error) => {
            this.errorHandler.handleError(error, {
              module: 'HardwareService',
              operation: 'connectModule',
              moduleId,
              metadata: { ip, attempt }
            });
          }
        }
      );
    } catch (error) {
      this.errorHandler.handleError(error as Error, {
        module: 'HardwareService',
        operation: 'connectModule',
        moduleId,
        metadata: { ip }
      });
      return false;
    }
  }
}
```

### MLService Integration

```typescript
import { ErrorHandler, ErrorCategory, createError } from './ErrorHandler';

class MLService {
  private errorHandler = ErrorHandler.getInstance();

  async predictRockfall(zoneId: string, data: any): Promise<Prediction> {
    try {
      if (!this.hasEnoughData(data)) {
        throw createError(
          'Insufficient data for prediction',
          ErrorCategory.ML_MODEL,
          { zoneId, dataPoints: data.length }
        );
      }

      return await this.runModel(data);
    } catch (error) {
      this.errorHandler.handleError(error as Error, {
        module: 'MLService',
        operation: 'predictRockfall',
        zoneId
      });

      // Fallback to simulation
      return this.simulatePrediction(zoneId);
    }
  }
}
```

## Testing

```typescript
import { ErrorHandler, ErrorCategory } from './ErrorHandler';

describe('ErrorHandler', () => {
  let errorHandler: ErrorHandler;
  let dataService: DataService;

  beforeEach(() => {
    errorHandler = ErrorHandler.getInstance();
    dataService = DataService.getInstance({ databasePath: ':memory:' });
    errorHandler.initialize(dataService);
  });

  it('should categorize hardware communication errors', () => {
    const error = new Error('ECONNREFUSED');
    const categorized = errorHandler.handleError(error, {
      module: 'HardwareService',
      moduleId: 'test-module'
    });

    expect(categorized.category).toBe(ErrorCategory.HARDWARE_COMMUNICATION);
    expect(categorized.recoverable).toBe(true);
  });

  it('should log errors to database', () => {
    const error = new Error('Test error');
    errorHandler.handleError(error, {
      module: 'TestModule',
      operation: 'testOperation'
    });

    const logs = dataService.getLogs('error', 1);
    expect(logs.length).toBe(1);
    expect(logs[0].message).toBe('Test error');
  });

  it('should notify error listeners', (done) => {
    errorHandler.onError((error) => {
      expect(error.message).toBe('Test notification');
      done();
    });

    errorHandler.handleError(new Error('Test notification'), {
      module: 'TestModule'
    });
  });
});
```

## Best Practices

1. **Always provide context**: Include module, operation, and relevant IDs when handling errors
2. **Use appropriate categories**: Choose the correct error category for proper recovery
3. **Don't swallow errors**: Always log or handle errors appropriately
4. **Use retry logic**: Apply exponential backoff for network operations
5. **Provide user-friendly messages**: Ensure error messages are understandable to end users
6. **Monitor recovery attempts**: Check recovery attempt counts to prevent infinite loops
7. **Test error scenarios**: Write tests for error handling paths

## Requirements Satisfied

- **Requirement 2.4**: Error handling for sensor connection failures
- **Requirement 3.4**: Error handling for radar module communication
- **Requirement 10.3**: Automatic reconnection and health monitoring
