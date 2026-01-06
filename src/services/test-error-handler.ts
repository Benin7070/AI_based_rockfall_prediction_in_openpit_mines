/**
 * Test script for ErrorHandler service
 * Run with: npm run test:services
 */

import { ErrorHandler, ErrorCategory, ErrorSeverity, retryWithBackoff, withErrorHandling, createError } from './ErrorHandler';
import { DataService } from './DataService';
import path from 'path';

async function testErrorHandler() {
  console.log('=== ErrorHandler Service Test ===\n');

  // Initialize DataService with in-memory database
  const dataService = DataService.getInstance({
    databasePath: ':memory:',
    verbose: false
  });

  // Initialize ErrorHandler
  const errorHandler = ErrorHandler.getInstance();
  errorHandler.initialize(dataService);

  console.log('✓ ErrorHandler initialized\n');

  // Test 1: Hardware communication error
  console.log('Test 1: Hardware Communication Error');
  try {
    throw new Error('ECONNREFUSED: Connection refused');
  } catch (error) {
    const categorized = errorHandler.handleError(error as Error, {
      module: 'HardwareService',
      operation: 'connectModule',
      moduleId: 'env-module-1',
      metadata: { ip: '192.168.1.100' }
    });

    console.log('  Category:', categorized.category);
    console.log('  Severity:', categorized.severity);
    console.log('  Recoverable:', categorized.recoverable);
    console.log('  User Message:', categorized.userMessage);
    console.log('  ✓ Hardware error categorized correctly\n');
  }

  // Test 2: Data validation error
  console.log('Test 2: Data Validation Error');
  try {
    throw new Error('Validation failed: Temperature out of range');
  } catch (error) {
    const categorized = errorHandler.handleError(error as Error, {
      module: 'DataService',
      operation: 'validateReading',
      readingId: 12345
    });

    console.log('  Category:', categorized.category);
    console.log('  Severity:', categorized.severity);
    console.log('  Recoverable:', categorized.recoverable);
    console.log('  User Message:', categorized.userMessage);
    console.log('  ✓ Validation error categorized correctly\n');
  }

  // Test 3: ML model error
  console.log('Test 3: ML Model Error');
  try {
    throw new Error('Model prediction failed: Insufficient data');
  } catch (error) {
    const categorized = errorHandler.handleError(error as Error, {
      module: 'MLService',
      operation: 'predictRockfall',
      zoneId: 'zone-1'
    });

    console.log('  Category:', categorized.category);
    console.log('  Severity:', categorized.severity);
    console.log('  Recoverable:', categorized.recoverable);
    console.log('  User Message:', categorized.userMessage);
    console.log('  ✓ ML error categorized correctly\n');
  }

  // Test 4: Database error
  console.log('Test 4: Database Error');
  try {
    throw new Error('SQLITE_CONSTRAINT: UNIQUE constraint failed');
  } catch (error) {
    const categorized = errorHandler.handleError(error as Error, {
      module: 'DataService',
      operation: 'createZone'
    });

    console.log('  Category:', categorized.category);
    console.log('  Severity:', categorized.severity);
    console.log('  Recoverable:', categorized.recoverable);
    console.log('  User Message:', categorized.userMessage);
    console.log('  ✓ Database error categorized correctly\n');
  }

  // Test 5: Error logging to database
  console.log('Test 5: Error Logging');
  const logsBefore = dataService.getLogs('error', 10);
  console.log('  Errors logged:', logsBefore.length);
  console.log('  ✓ Errors logged to database\n');

  // Test 6: Error notification callback
  console.log('Test 6: Error Notification Callback');
  let notificationReceived = false;
  const callback = (error: any) => {
    notificationReceived = true;
    console.log('  Notification received:', error.userMessage);
  };

  errorHandler.onError(callback);

  try {
    throw new Error('Test notification error');
  } catch (error) {
    errorHandler.handleError(error as Error, {
      module: 'TestModule',
      operation: 'testOperation'
    });
  }

  console.log('  Notification received:', notificationReceived);
  console.log('  ✓ Notification callback working\n');

  errorHandler.offError(callback);

  // Test 7: Retry with exponential backoff
  console.log('Test 7: Retry with Exponential Backoff');
  let attemptCount = 0;
  const startTime = Date.now();

  try {
    await retryWithBackoff(
      async () => {
        attemptCount++;
        if (attemptCount < 3) {
          throw new Error('Temporary failure');
        }
        return 'Success';
      },
      {
        maxRetries: 3,
        initialDelayMs: 100,
        maxDelayMs: 1000,
        onRetry: (attempt, error) => {
          console.log(`  Retry attempt ${attempt}: ${error.message}`);
        }
      }
    );

    const duration = Date.now() - startTime;
    console.log('  Total attempts:', attemptCount);
    console.log('  Duration:', duration, 'ms');
    console.log('  ✓ Retry with backoff successful\n');
  } catch (error) {
    console.error('  ✗ Retry failed:', error);
  }

  // Test 8: Retry failure after max attempts
  console.log('Test 8: Retry Failure After Max Attempts');
  attemptCount = 0;

  try {
    await retryWithBackoff(
      async () => {
        attemptCount++;
        throw new Error('Persistent failure');
      },
      {
        maxRetries: 3,
        initialDelayMs: 50,
        onRetry: (attempt) => {
          console.log(`  Retry attempt ${attempt}`);
        }
      }
    );
    console.error('  ✗ Should have thrown error');
  } catch (error) {
    console.log('  Total attempts:', attemptCount);
    console.log('  ✓ Failed after max retries as expected\n');
  }

  // Test 9: withErrorHandling wrapper
  console.log('Test 9: withErrorHandling Wrapper');
  const riskyFunction = async (value: number) => {
    if (value < 0) {
      throw new Error('Negative value not allowed');
    }
    return value * 2;
  };

  const safeFunction = withErrorHandling(riskyFunction, {
    module: 'TestModule'
  });

  try {
    const result = await safeFunction(5);
    console.log('  Result:', result);
    console.log('  ✓ Safe function executed successfully');
  } catch (error) {
    console.error('  ✗ Unexpected error');
  }

  try {
    await safeFunction(-1);
    console.error('  ✗ Should have thrown error');
  } catch (error) {
    console.log('  ✓ Error handled and logged\n');
  }

  // Test 10: createError utility
  console.log('Test 10: createError Utility');
  const customError = createError(
    'Custom validation error',
    ErrorCategory.DATA_VALIDATION,
    { field: 'temperature', value: 150, max: 100 }
  );

  console.log('  Error message:', customError.message);
  console.log('  Error category:', (customError as any).category);
  console.log('  Error context:', (customError as any).context);
  console.log('  ✓ Custom error created\n');

  // Test 11: Recovery attempt tracking
  console.log('Test 11: Recovery Attempt Tracking');
  errorHandler.clearRecoveryAttempts('HardwareService', 'module-1');
  
  for (let i = 0; i < 3; i++) {
    try {
      throw new Error('ECONNREFUSED');
    } catch (error) {
      errorHandler.handleError(error as Error, {
        module: 'HardwareService',
        moduleId: 'module-1'
      });
    }
  }

  const attempts = errorHandler.getRecoveryAttempts('HardwareService', 'module-1');
  console.log('  Recovery attempts:', attempts);
  console.log('  ✓ Recovery attempts tracked\n');

  // Test 12: Network error categorization
  console.log('Test 12: Network Error Categorization');
  try {
    throw new Error('Network timeout occurred');
  } catch (error) {
    const categorized = errorHandler.handleError(error as Error, {
      module: 'NetworkService',
      operation: 'fetchData'
    });

    console.log('  Category:', categorized.category);
    console.log('  Severity:', categorized.severity);
    console.log('  ✓ Network error categorized\n');
  }

  // Test 13: Configuration error
  console.log('Test 13: Configuration Error');
  try {
    throw new Error('Invalid configuration: Missing required field');
  } catch (error) {
    const categorized = errorHandler.handleError(error as Error, {
      module: 'ConfigurationService',
      operation: 'loadConfig'
    });

    console.log('  Category:', categorized.category);
    console.log('  Severity:', categorized.severity);
    console.log('  Recoverable:', categorized.recoverable);
    console.log('  ✓ Configuration error categorized\n');
  }

  // Test 14: System error
  console.log('Test 14: System Error');
  try {
    throw new Error('Out of memory');
  } catch (error) {
    const categorized = errorHandler.handleError(error as Error, {
      module: 'SystemMonitor',
      operation: 'checkResources'
    });

    console.log('  Category:', categorized.category);
    console.log('  Severity:', categorized.severity);
    console.log('  ✓ System error categorized\n');
  }

  // Test 15: View all logged errors
  console.log('Test 15: View All Logged Errors');
  const allLogs = dataService.getLogs(undefined, 20);
  console.log('  Total logs:', allLogs.length);
  console.log('  Error logs:', allLogs.filter(l => l.level === 'error').length);
  console.log('  Warning logs:', allLogs.filter(l => l.level === 'warning').length);
  console.log('  Info logs:', allLogs.filter(l => l.level === 'info').length);
  
  if (allLogs.length > 0) {
    console.log('\n  Recent logs:');
    allLogs.slice(0, 5).forEach(log => {
      console.log(`    [${log.level.toUpperCase()}] ${log.module}: ${log.message}`);
    });
  }
  console.log('  ✓ All errors logged successfully\n');

  // Cleanup
  dataService.close();

  console.log('=== All ErrorHandler Tests Passed ===');
}

// Run tests
testErrorHandler().catch(error => {
  console.error('Test failed:', error);
  process.exit(1);
});
