/**
 * ErrorHandler - Centralized error handling and recovery service
 * Provides error categorization, logging, user notifications, and automatic recovery
 */

import { DataService } from './DataService';

// Error categories
export enum ErrorCategory {
  HARDWARE_COMMUNICATION = 'hardware_communication',
  DATA_VALIDATION = 'data_validation',
  ML_MODEL = 'ml_model',
  DATABASE = 'database',
  NETWORK = 'network',
  SYSTEM = 'system',
  CONFIGURATION = 'configuration',
  UNKNOWN = 'unknown'
}

// Error severity levels
export enum ErrorSeverity {
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
  CRITICAL = 'critical'
}

// Error context interface
export interface ErrorContext {
  module: string;
  operation?: string;
  moduleId?: string;
  zoneId?: string;
  readingId?: number;
  metadata?: Record<string, any>;
}

// Categorized error interface
export interface CategorizedError {
  category: ErrorCategory;
  severity: ErrorSeverity;
  message: string;
  originalError: Error;
  context: ErrorContext;
  timestamp: Date;
  recoverable: boolean;
  userMessage: string;
}

// Recovery strategy result
export interface RecoveryResult {
  success: boolean;
  action: string;
  message: string;
  retryable: boolean;
}

// Error notification callback type
export type ErrorNotificationCallback = (error: CategorizedError) => void;

/**
 * Centralized error handler service
 */
export class ErrorHandler {
  private static instance: ErrorHandler | null = null;
  private dataService: DataService | null = null;
  private notificationCallbacks: ErrorNotificationCallback[] = [];
  private recoveryAttempts: Map<string, number> = new Map();
  private readonly MAX_RECOVERY_ATTEMPTS = 3;

  private constructor() {}

  /**
   * Get singleton instance
   */
  static getInstance(): ErrorHandler {
    if (!ErrorHandler.instance) {
      ErrorHandler.instance = new ErrorHandler();
    }
    return ErrorHandler.instance;
  }

  /**
   * Initialize with data service
   */
  initialize(dataService: DataService): void {
    this.dataService = dataService;
  }

  /**
   * Register error notification callback
   */
  onError(callback: ErrorNotificationCallback): void {
    this.notificationCallbacks.push(callback);
  }

  /**
   * Remove error notification callback
   */
  offError(callback: ErrorNotificationCallback): void {
    this.notificationCallbacks = this.notificationCallbacks.filter(cb => cb !== callback);
  }

  /**
   * Main error handling entry point
   */
  handleError(error: Error, context: ErrorContext): CategorizedError {
    // Categorize the error
    const categorized = this.categorizeError(error, context);

    // Log the error
    this.logError(categorized);

    // Notify listeners
    this.notifyError(categorized);

    // Attempt automatic recovery if applicable
    if (categorized.recoverable) {
      this.attemptRecovery(categorized, context);
    }

    return categorized;
  }

  /**
   * Categorize error based on type and context
   */
  private categorizeError(error: Error, context: ErrorContext): CategorizedError {
    let category = ErrorCategory.UNKNOWN;
    let severity = ErrorSeverity.ERROR;
    let recoverable = false;
    let userMessage = 'An unexpected error occurred';

    // Check error message and type for categorization
    const errorMessage = error.message.toLowerCase();
    const errorName = error.name.toLowerCase();

    // Hardware communication errors
    if (
      errorMessage.includes('econnrefused') ||
      errorMessage.includes('etimedout') ||
      errorMessage.includes('enotfound') ||
      errorMessage.includes('network') ||
      errorMessage.includes('connection') ||
      errorMessage.includes('fetch failed') ||
      context.module.includes('Hardware')
    ) {
      category = ErrorCategory.HARDWARE_COMMUNICATION;
      severity = ErrorSeverity.WARNING;
      recoverable = true;
      userMessage = 'Unable to connect to sensor module. Attempting to reconnect...';
    }
    // Network errors
    else if (
      errorMessage.includes('network') ||
      errorMessage.includes('timeout') ||
      errorName.includes('networkerror')
    ) {
      category = ErrorCategory.NETWORK;
      severity = ErrorSeverity.WARNING;
      recoverable = true;
      userMessage = 'Network connection issue detected. Retrying...';
    }
    // Data validation errors
    else if (
      errorMessage.includes('validation') ||
      errorMessage.includes('invalid') ||
      errorMessage.includes('out of range') ||
      errorMessage.includes('missing required')
    ) {
      category = ErrorCategory.DATA_VALIDATION;
      severity = ErrorSeverity.WARNING;
      recoverable = false;
      userMessage = 'Invalid sensor data received. Skipping this reading.';
    }
    // ML model errors
    else if (
      errorMessage.includes('model') ||
      errorMessage.includes('prediction') ||
      errorMessage.includes('insufficient data') ||
      context.module.includes('ML')
    ) {
      category = ErrorCategory.ML_MODEL;
      severity = ErrorSeverity.ERROR;
      recoverable = true;
      userMessage = 'Prediction service temporarily unavailable. Using fallback assessment.';
    }
    // Database errors
    else if (
      errorMessage.includes('sqlite') ||
      errorMessage.includes('database') ||
      errorMessage.includes('constraint') ||
      errorName.includes('sqlerror') ||
      context.module.includes('Data')
    ) {
      category = ErrorCategory.DATABASE;
      severity = ErrorSeverity.ERROR;
      recoverable = false;
      userMessage = 'Database error occurred. Please check system logs.';
    }
    // Configuration errors
    else if (
      errorMessage.includes('configuration') ||
      errorMessage.includes('config') ||
      errorMessage.includes('settings')
    ) {
      category = ErrorCategory.CONFIGURATION;
      severity = ErrorSeverity.ERROR;
      recoverable = false;
      userMessage = 'Configuration error. Please check your settings.';
    }
    // System errors
    else if (
      errorMessage.includes('memory') ||
      errorMessage.includes('disk') ||
      errorMessage.includes('permission')
    ) {
      category = ErrorCategory.SYSTEM;
      severity = ErrorSeverity.CRITICAL;
      recoverable = false;
      userMessage = 'System resource error. Please contact administrator.';
    }

    return {
      category,
      severity,
      message: error.message,
      originalError: error,
      context,
      timestamp: new Date(),
      recoverable,
      userMessage
    };
  }

  /**
   * Log error to database
   */
  private logError(error: CategorizedError): void {
    if (!this.dataService) {
      console.error('ErrorHandler not initialized with DataService');
      console.error('Error:', error);
      return;
    }

    try {
      this.dataService.createLog({
        level: error.severity === ErrorSeverity.INFO ? 'info' :
              error.severity === ErrorSeverity.WARNING ? 'warning' : 'error',
        module: error.context.module,
        message: error.message,
        details: {
          category: error.category,
          severity: error.severity,
          operation: error.context.operation,
          moduleId: error.context.moduleId,
          zoneId: error.context.zoneId,
          recoverable: error.recoverable,
          stack: error.originalError.stack,
          metadata: error.context.metadata
        }
      });
    } catch (logError) {
      console.error('Failed to log error to database:', logError);
      console.error('Original error:', error);
    }
  }

  /**
   * Notify error listeners
   */
  private notifyError(error: CategorizedError): void {
    this.notificationCallbacks.forEach(callback => {
      try {
        callback(error);
      } catch (callbackError) {
        console.error('Error in notification callback:', callbackError);
      }
    });
  }

  /**
   * Attempt automatic recovery based on error category
   */
  private attemptRecovery(error: CategorizedError, context: ErrorContext): void {
    const recoveryKey = `${context.module}-${context.moduleId || context.operation}`;
    const attempts = this.recoveryAttempts.get(recoveryKey) || 0;

    if (attempts >= this.MAX_RECOVERY_ATTEMPTS) {
      console.warn(`Max recovery attempts reached for ${recoveryKey}`);
      return;
    }

    this.recoveryAttempts.set(recoveryKey, attempts + 1);

    // Reset attempts after 5 minutes
    setTimeout(() => {
      this.recoveryAttempts.delete(recoveryKey);
    }, 5 * 60 * 1000);

    switch (error.category) {
      case ErrorCategory.HARDWARE_COMMUNICATION:
      case ErrorCategory.NETWORK:
        this.scheduleReconnection(context.moduleId, attempts);
        break;

      case ErrorCategory.DATA_VALIDATION:
        this.skipInvalidReading(context.readingId);
        break;

      case ErrorCategory.ML_MODEL:
        this.fallbackToSimulation(context.zoneId);
        break;

      default:
        this.logForManualIntervention(error);
    }
  }

  /**
   * Schedule reconnection with exponential backoff
   */
  private scheduleReconnection(moduleId: string | undefined, attempt: number): void {
    if (!moduleId) return;

    const backoffMs = Math.min(1000 * Math.pow(2, attempt), 30000); // Max 30 seconds
    
    console.log(`Scheduling reconnection for module ${moduleId} in ${backoffMs}ms (attempt ${attempt + 1})`);

    // Note: Actual reconnection logic would be handled by HardwareService
    // This is just logging the recovery strategy
    if (this.dataService) {
      this.dataService.createLog({
        level: 'info',
        module: 'ErrorHandler',
        message: `Scheduled reconnection for module ${moduleId}`,
        details: {
          moduleId,
          attempt: attempt + 1,
          backoffMs
        }
      });
    }
  }

  /**
   * Skip invalid reading
   */
  private skipInvalidReading(readingId: number | undefined): void {
    if (!readingId) return;

    console.log(`Skipping invalid reading ${readingId}`);

    if (this.dataService) {
      this.dataService.createLog({
        level: 'warning',
        module: 'ErrorHandler',
        message: `Skipped invalid reading ${readingId}`,
        details: { readingId }
      });
    }
  }

  /**
   * Fallback to simulation mode for ML predictions
   */
  private fallbackToSimulation(zoneId: string | undefined): void {
    if (!zoneId) return;

    console.log(`Falling back to simulation mode for zone ${zoneId}`);

    if (this.dataService) {
      this.dataService.createLog({
        level: 'warning',
        module: 'ErrorHandler',
        message: `Using simulation mode for zone ${zoneId} due to ML model error`,
        details: { zoneId }
      });
    }
  }

  /**
   * Log error for manual intervention
   */
  private logForManualIntervention(error: CategorizedError): void {
    console.error('Manual intervention required:', error);

    if (this.dataService) {
      this.dataService.createLog({
        level: 'error',
        module: 'ErrorHandler',
        message: 'Manual intervention required',
        details: {
          category: error.category,
          severity: error.severity,
          message: error.message,
          context: error.context
        }
      });
    }
  }

  /**
   * Clear recovery attempts for a specific key
   */
  clearRecoveryAttempts(module: string, identifier?: string): void {
    const recoveryKey = `${module}-${identifier || 'default'}`;
    this.recoveryAttempts.delete(recoveryKey);
  }

  /**
   * Get recovery attempt count
   */
  getRecoveryAttempts(module: string, identifier?: string): number {
    const recoveryKey = `${module}-${identifier || 'default'}`;
    return this.recoveryAttempts.get(recoveryKey) || 0;
  }
}

/**
 * Retry function with exponential backoff
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: {
    maxRetries?: number;
    initialDelayMs?: number;
    maxDelayMs?: number;
    onRetry?: (attempt: number, error: Error) => void;
  } = {}
): Promise<T> {
  const {
    maxRetries = 3,
    initialDelayMs = 1000,
    maxDelayMs = 30000,
    onRetry
  } = options;

  let lastError: Error;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;

      if (attempt === maxRetries - 1) {
        throw lastError;
      }

      const delayMs = Math.min(
        initialDelayMs * Math.pow(2, attempt),
        maxDelayMs
      );

      if (onRetry) {
        onRetry(attempt + 1, lastError);
      }

      await sleep(delayMs);
    }
  }

  throw lastError!;
}

/**
 * Sleep utility
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Wrap async function with error handling
 */
export function withErrorHandling<T extends any[], R>(
  fn: (...args: T) => Promise<R>,
  context: Omit<ErrorContext, 'operation'>
): (...args: T) => Promise<R> {
  return async (...args: T): Promise<R> => {
    try {
      return await fn(...args);
    } catch (error) {
      const errorHandler = ErrorHandler.getInstance();
      errorHandler.handleError(error as Error, {
        ...context,
        operation: fn.name
      });
      throw error;
    }
  };
}

/**
 * Create error with context
 */
export function createError(
  message: string,
  category: ErrorCategory,
  context?: Record<string, any>
): Error {
  const error = new Error(message);
  (error as any).category = category;
  (error as any).context = context;
  return error;
}
