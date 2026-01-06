/**
 * HardwareService - Manages communication with ESP32 modules
 * Handles HTTP polling, connection health monitoring, and automatic reconnection
 */

import axios, { AxiosInstance } from 'axios';
import type {
  EnvironmentalData,
  RadarData,
  ConnectionStatus
} from '../shared/types';
import { DataService } from './DataService';
import { ErrorHandler, retryWithBackoff } from './ErrorHandler';
import { DataProcessingService, ProcessedEnvironmentalData, ProcessedRadarData } from './DataProcessingService';

export interface ModuleConnection {
  id: string;
  type: 'environmental' | 'radar';
  ipAddress: string;
  zoneId: string;
  pollingInterval: number;
  configuration?: import('../shared/types').ModuleConfiguration;
  status: ConnectionStatus;
  pollingTimer?: NodeJS.Timeout;
  reconnectTimer?: NodeJS.Timeout;
  reconnectAttempts: number;
  lastData?: EnvironmentalData | RadarData;
}

export interface HardwareServiceConfig {
  connectionTimeout?: number;
  maxRetries?: number;
  baseBackoffMs?: number;
  maxBackoffMs?: number;
}

type DataCallback = (moduleId: string, data: ProcessedEnvironmentalData | ProcessedRadarData) => void;
type StatusCallback = (moduleId: string, status: ConnectionStatus) => void;

export class HardwareService {
  private connections: Map<string, ModuleConnection> = new Map();
  private axiosInstances: Map<string, AxiosInstance> = new Map();
  private dataCallbacks: DataCallback[] = [];
  private statusCallbacks: StatusCallback[] = [];
  private dataService: DataService;
  private errorHandler: ErrorHandler;
  private processingService: DataProcessingService;
  
  private config: Required<HardwareServiceConfig> = {
    connectionTimeout: 5000,
    maxRetries: 3,
    baseBackoffMs: 1000,
    maxBackoffMs: 30000
  };

  constructor(dataService: DataService, config?: HardwareServiceConfig) {
    this.dataService = dataService;
    this.errorHandler = ErrorHandler.getInstance();
    this.processingService = new DataProcessingService(dataService);
    if (config) {
      this.config = { ...this.config, ...config };
    }
  }

  /**
   * Register callback for data updates
   */
  onData(callback: DataCallback): void {
    this.dataCallbacks.push(callback);
  }

  /**
   * Register callback for status updates
   */
  onStatusChange(callback: StatusCallback): void {
    this.statusCallbacks.push(callback);
  }

  /**
   * Connect to environmental module
   */
  async connectEnvironmentalModule(
    ip: string,
    zoneId: string,
    deploymentId: string
  ): Promise<boolean> {
    try {
      // Test connection with retry logic
      const response = await retryWithBackoff(
        async () => {
          const testUrl = `http://${ip}/data`;
          const res = await axios.get(testUrl, {
            timeout: this.config.connectionTimeout
          });

          if (!res.data || res.data.module !== 'environmental') {
            throw new Error('Invalid environmental module response');
          }

          return res;
        },
        {
          maxRetries: this.config.maxRetries,
          initialDelayMs: this.config.baseBackoffMs,
          maxDelayMs: this.config.maxBackoffMs,
          onRetry: (attempt, error) => {
            this.errorHandler.handleError(error, {
              module: 'HardwareService',
              operation: 'connectEnvironmentalModule',
              moduleId: deploymentId,
              metadata: { ip, zoneId, attempt }
            });
          }
        }
      );

      // Create axios instance for this module
      const axiosInstance = axios.create({
        baseURL: `http://${ip}`,
        timeout: this.config.connectionTimeout
      });

      this.axiosInstances.set(deploymentId, axiosInstance);

      // Get deployment configuration
      const deployment = this.dataService.getSensorDeployment(deploymentId);
      const configuration = deployment?.configuration;

      // Create connection object
      const connection: ModuleConnection = {
        id: deploymentId,
        type: 'environmental',
        ipAddress: ip,
        zoneId,
        pollingInterval: configuration?.pollingInterval || 1000, // 1 second for environmental
        configuration,
        status: {
          moduleId: deploymentId,
          connected: true,
          lastSeen: new Date(),
          latency: 0,
          errorCount: 0,
          status: 'connected'
        },
        reconnectAttempts: 0
      };

      this.connections.set(deploymentId, connection);

      // Start polling
      this.startPolling(deploymentId);

      // Update deployment status in database
      this.dataService.updateSensorDeployment(deploymentId, {
        status: 'active',
        lastSeen: new Date()
      });

      // Log connection
      this.dataService.createLog({
        level: 'info',
        module: 'HardwareService',
        message: `Connected to environmental module: ${ip}`,
        details: { deploymentId, zoneId, ip }
      });

      this.notifyStatusChange(deploymentId, connection.status);

      return true;
    } catch (error) {
      this.errorHandler.handleError(error as Error, {
        module: 'HardwareService',
        operation: 'connectEnvironmentalModule',
        moduleId: deploymentId,
        metadata: { ip, zoneId }
      });
      this.handleConnectionError(deploymentId, error);
      return false;
    }
  }

  /**
   * Connect to radar module
   */
  async connectRadarModule(
    ip: string,
    zoneId: string,
    deploymentId: string
  ): Promise<boolean> {
    try {
      // Test connection with retry logic
      const response = await retryWithBackoff(
        async () => {
          const testUrl = `http://${ip}/data`;
          const res = await axios.get(testUrl, {
            timeout: this.config.connectionTimeout
          });

          if (!res.data || res.data.module !== 'radar') {
            throw new Error('Invalid radar module response');
          }

          return res;
        },
        {
          maxRetries: this.config.maxRetries,
          initialDelayMs: this.config.baseBackoffMs,
          maxDelayMs: this.config.maxBackoffMs,
          onRetry: (attempt, error) => {
            this.errorHandler.handleError(error, {
              module: 'HardwareService',
              operation: 'connectRadarModule',
              moduleId: deploymentId,
              metadata: { ip, zoneId, attempt }
            });
          }
        }
      );

      // Create axios instance for this module
      const axiosInstance = axios.create({
        baseURL: `http://${ip}`,
        timeout: this.config.connectionTimeout
      });

      this.axiosInstances.set(deploymentId, axiosInstance);

      // Get deployment configuration
      const deployment = this.dataService.getSensorDeployment(deploymentId);
      const configuration = deployment?.configuration;

      // Create connection object
      const connection: ModuleConnection = {
        id: deploymentId,
        type: 'radar',
        ipAddress: ip,
        zoneId,
        pollingInterval: configuration?.pollingInterval || 500, // 500ms for radar
        configuration,
        status: {
          moduleId: deploymentId,
          connected: true,
          lastSeen: new Date(),
          latency: 0,
          errorCount: 0,
          status: 'connected'
        },
        reconnectAttempts: 0
      };

      this.connections.set(deploymentId, connection);

      // Start polling
      this.startPolling(deploymentId);

      // Update deployment status in database
      this.dataService.updateSensorDeployment(deploymentId, {
        status: 'active',
        lastSeen: new Date()
      });

      // Log connection
      this.dataService.createLog({
        level: 'info',
        module: 'HardwareService',
        message: `Connected to radar module: ${ip}`,
        details: { deploymentId, zoneId, ip }
      });

      this.notifyStatusChange(deploymentId, connection.status);

      return true;
    } catch (error) {
      this.errorHandler.handleError(error as Error, {
        module: 'HardwareService',
        operation: 'connectRadarModule',
        moduleId: deploymentId,
        metadata: { ip, zoneId }
      });
      this.handleConnectionError(deploymentId, error);
      return false;
    }
  }

  /**
   * Disconnect module
   */
  async disconnectModule(moduleId: string): Promise<void> {
    const connection = this.connections.get(moduleId);
    if (!connection) return;

    // Stop polling
    if (connection.pollingTimer) {
      clearInterval(connection.pollingTimer);
    }

    // Stop reconnection attempts
    if (connection.reconnectTimer) {
      clearTimeout(connection.reconnectTimer);
    }

    // Remove connection
    this.connections.delete(moduleId);
    this.axiosInstances.delete(moduleId);

    // Update database
    this.dataService.updateSensorDeployment(moduleId, {
      status: 'inactive'
    });

    // Log disconnection
    this.dataService.createLog({
      level: 'info',
      module: 'HardwareService',
      message: `Disconnected module: ${moduleId}`,
      details: { moduleId, type: connection.type }
    });

    // Notify status change
    const finalStatus: ConnectionStatus = {
      moduleId,
      connected: false,
      lastSeen: new Date(),
      latency: 0,
      errorCount: 0,
      status: 'disconnected'
    };
    this.notifyStatusChange(moduleId, finalStatus);
  }

  /**
   * Get connection status
   */
  getConnectionStatus(moduleId: string): ConnectionStatus | null {
    const connection = this.connections.get(moduleId);
    return connection ? connection.status : null;
  }

  /**
   * Get all connections
   */
  getAllConnections(): ModuleConnection[] {
    return Array.from(this.connections.values());
  }

  /**
   * Fetch environmental data
   */
  async fetchEnvironmentalData(moduleId: string): Promise<EnvironmentalData | null> {
    const connection = this.connections.get(moduleId);
    if (!connection || connection.type !== 'environmental') {
      return null;
    }

    const axiosInstance = this.axiosInstances.get(moduleId);
    if (!axiosInstance) return null;

    try {
      const startTime = Date.now();
      const response = await axiosInstance.get('/data');
      const latency = Date.now() - startTime;

      const data = response.data as EnvironmentalData;

      // Validate data
      if (!this.validateEnvironmentalData(data)) {
        throw new Error('Invalid environmental data format');
      }

      // Update connection status
      connection.status.connected = true;
      connection.status.lastSeen = new Date();
      connection.status.latency = latency;
      connection.status.errorCount = 0;
      connection.status.status = 'connected';
      connection.lastData = data;
      connection.reconnectAttempts = 0;

      // Update database
      this.dataService.updateSensorDeployment(moduleId, {
        status: 'active',
        lastSeen: new Date()
      });

      return data;
    } catch (error) {
      this.errorHandler.handleError(error as Error, {
        module: 'HardwareService',
        operation: 'fetchEnvironmentalData',
        moduleId
      });
      this.handlePollingError(moduleId, error);
      return null;
    }
  }

  /**
   * Fetch radar data
   */
  async fetchRadarData(moduleId: string): Promise<RadarData | null> {
    const connection = this.connections.get(moduleId);
    if (!connection || connection.type !== 'radar') {
      return null;
    }

    const axiosInstance = this.axiosInstances.get(moduleId);
    if (!axiosInstance) return null;

    try {
      const startTime = Date.now();
      const response = await axiosInstance.get('/data');
      const latency = Date.now() - startTime;

      const data = response.data as RadarData;

      // Validate data
      if (!this.validateRadarData(data)) {
        throw new Error('Invalid radar data format');
      }

      // Update connection status
      connection.status.connected = true;
      connection.status.lastSeen = new Date();
      connection.status.latency = latency;
      connection.status.errorCount = 0;
      connection.status.status = 'connected';
      connection.lastData = data;
      connection.reconnectAttempts = 0;

      // Update database
      this.dataService.updateSensorDeployment(moduleId, {
        status: 'active',
        lastSeen: new Date()
      });

      return data;
    } catch (error) {
      this.errorHandler.handleError(error as Error, {
        module: 'HardwareService',
        operation: 'fetchRadarData',
        moduleId
      });
      this.handlePollingError(moduleId, error);
      return null;
    }
  }

  /**
   * Calibrate soil sensor
   */
  async calibrateSoilSensor(moduleId: string, type: 'dry' | 'wet'): Promise<void> {
    const connection = this.connections.get(moduleId);
    if (!connection || connection.type !== 'environmental') {
      throw new Error('Module not found or not an environmental module');
    }

    const axiosInstance = this.axiosInstances.get(moduleId);
    if (!axiosInstance) {
      throw new Error('Axios instance not found');
    }

    try {
      await axiosInstance.post('/calibrate', { type });

      this.dataService.createLog({
        level: 'info',
        module: 'HardwareService',
        message: `Calibrated soil sensor: ${type}`,
        details: { moduleId, type }
      });
    } catch (error) {
      this.errorHandler.handleError(error as Error, {
        module: 'HardwareService',
        operation: 'calibrateSoilSensor',
        moduleId,
        metadata: { type }
      });
      this.dataService.createLog({
        level: 'error',
        module: 'HardwareService',
        message: `Failed to calibrate soil sensor: ${type}`,
        details: { moduleId, type, error: (error as Error).message }
      });
      throw error;
    }
  }

  /**
   * Start polling for a module
   */
  private startPolling(moduleId: string): void {
    const connection = this.connections.get(moduleId);
    if (!connection) return;

    // Clear existing timer if any
    if (connection.pollingTimer) {
      clearInterval(connection.pollingTimer);
    }

    connection.pollingTimer = setInterval(async () => {
      let rawData: EnvironmentalData | RadarData | null = null;
      let processedData: ProcessedEnvironmentalData | ProcessedRadarData | null = null;

      if (connection.type === 'environmental') {
        rawData = await this.fetchEnvironmentalData(moduleId);
        if (rawData) {
          // Process the data through the pipeline
          processedData = this.processingService.processEnvironmentalData(
            moduleId,
            rawData,
            connection.configuration
          );
        }
      } else if (connection.type === 'radar') {
        rawData = await this.fetchRadarData(moduleId);
        if (rawData) {
          // Process the data through the pipeline
          processedData = this.processingService.processRadarData(
            moduleId,
            rawData,
            connection.configuration
          );
        }
      }

      if (processedData) {
        // Store processed data in database
        this.storeData(moduleId, processedData);

        // Notify callbacks with processed data
        this.notifyDataReceived(moduleId, processedData);
      }
    }, connection.pollingInterval);
  }

  /**
   * Store sensor data in database
   */
  private storeData(moduleId: string, data: EnvironmentalData | RadarData): void {
    try {
      if (data.module === 'environmental') {
        this.dataService.createEnvironmentalReading({
          deploymentId: moduleId,
          temperatureBmp: data.environmental.temperature_bmp,
          temperatureMpu: data.environmental.temperature_mpu,
          pressure: data.environmental.pressure,
          soilMoisture: data.environmental.soil_moisture,
          accelX: data.motion.accelerometer[0],
          accelY: data.motion.accelerometer[1],
          accelZ: data.motion.accelerometer[2],
          gyroX: data.motion.gyroscope[0],
          gyroY: data.motion.gyroscope[1],
          gyroZ: data.motion.gyroscope[2],
          wifiRssi: data.wifi_rssi
        });
      } else if (data.module === 'radar') {
        // Store current angle reading
        this.dataService.createRadarReading({
          deploymentId: moduleId,
          angle: data.radar.current_angle,
          distance: data.radar.current_distance,
          rainPercent: data.rain.wetness_percent,
          rainStatus: data.rain.status
        });
      }
    } catch (error) {
      this.errorHandler.handleError(error as Error, {
        module: 'HardwareService',
        operation: 'storeData',
        moduleId
      });
      this.dataService.createLog({
        level: 'error',
        module: 'HardwareService',
        message: 'Failed to store sensor data',
        details: { moduleId, error: (error as Error).message }
      });
    }
  }

  /**
   * Handle polling error
   */
  private handlePollingError(moduleId: string, error: any): void {
    const connection = this.connections.get(moduleId);
    if (!connection) return;

    connection.status.errorCount++;
    connection.status.connected = false;
    connection.status.status = 'error';

    // Update database
    this.dataService.updateSensorDeployment(moduleId, {
      status: 'error'
    });

    // Log error
    this.dataService.createLog({
      level: 'warning',
      module: 'HardwareService',
      message: `Polling error for module ${moduleId}`,
      details: {
        moduleId,
        type: connection.type,
        error: error.message,
        errorCount: connection.status.errorCount
      }
    });

    // Notify status change
    this.notifyStatusChange(moduleId, connection.status);

    // Attempt reconnection if error count exceeds threshold
    if (connection.status.errorCount >= 3) {
      this.scheduleReconnection(moduleId);
    }
  }

  /**
   * Handle connection error
   */
  private handleConnectionError(moduleId: string, error: any): void {
    this.dataService.createLog({
      level: 'error',
      module: 'HardwareService',
      message: `Failed to connect to module`,
      details: {
        moduleId,
        error: error.message
      }
    });

    // Update deployment status if it exists
    const deployment = this.dataService.getSensorDeployment(moduleId);
    if (deployment) {
      this.dataService.updateSensorDeployment(moduleId, {
        status: 'error'
      });
    }
  }

  /**
   * Schedule reconnection with exponential backoff
   */
  private scheduleReconnection(moduleId: string): void {
    const connection = this.connections.get(moduleId);
    if (!connection) return;

    // Stop polling during reconnection
    if (connection.pollingTimer) {
      clearInterval(connection.pollingTimer);
      connection.pollingTimer = undefined;
    }

    // Clear existing reconnect timer
    if (connection.reconnectTimer) {
      clearTimeout(connection.reconnectTimer);
    }

    // Calculate backoff delay
    const backoffDelay = Math.min(
      this.config.baseBackoffMs * Math.pow(2, connection.reconnectAttempts),
      this.config.maxBackoffMs
    );

    connection.status.status = 'connecting';
    this.notifyStatusChange(moduleId, connection.status);

    this.dataService.createLog({
      level: 'info',
      module: 'HardwareService',
      message: `Scheduling reconnection for module ${moduleId}`,
      details: {
        moduleId,
        attempt: connection.reconnectAttempts + 1,
        delayMs: backoffDelay
      }
    });

    connection.reconnectTimer = setTimeout(async () => {
      connection.reconnectAttempts++;
      await this.attemptReconnection(moduleId);
    }, backoffDelay);
  }

  /**
   * Attempt to reconnect to a module
   */
  private async attemptReconnection(moduleId: string): Promise<void> {
    const connection = this.connections.get(moduleId);
    if (!connection) return;

    this.dataService.createLog({
      level: 'info',
      module: 'HardwareService',
      message: `Attempting reconnection to module ${moduleId}`,
      details: {
        moduleId,
        attempt: connection.reconnectAttempts,
        type: connection.type
      }
    });

    try {
      // Test connection
      const testUrl = `http://${connection.ipAddress}/data`;
      const response = await axios.get(testUrl, {
        timeout: this.config.connectionTimeout
      });

      if (!response.data) {
        throw new Error('No data received');
      }

      // Reconnection successful
      connection.status.connected = true;
      connection.status.errorCount = 0;
      connection.status.status = 'connected';
      connection.status.lastSeen = new Date();
      connection.reconnectAttempts = 0;

      // Update database
      this.dataService.updateSensorDeployment(moduleId, {
        status: 'active',
        lastSeen: new Date()
      });

      // Log success
      this.dataService.createLog({
        level: 'info',
        module: 'HardwareService',
        message: `Successfully reconnected to module ${moduleId}`,
        details: { moduleId, type: connection.type }
      });

      // Restart polling
      this.startPolling(moduleId);

      // Notify status change
      this.notifyStatusChange(moduleId, connection.status);
    } catch (error) {
      // Reconnection failed
      this.dataService.createLog({
        level: 'warning',
        module: 'HardwareService',
        message: `Reconnection attempt failed for module ${moduleId}`,
        details: {
          moduleId,
          attempt: connection.reconnectAttempts,
          error: (error as Error).message
        }
      });

      // Schedule next reconnection attempt
      if (connection.reconnectAttempts < this.config.maxRetries) {
        this.scheduleReconnection(moduleId);
      } else {
        // Max retries exceeded
        connection.status.status = 'disconnected';
        this.dataService.updateSensorDeployment(moduleId, {
          status: 'error'
        });

        this.dataService.createLog({
          level: 'error',
          module: 'HardwareService',
          message: `Max reconnection attempts exceeded for module ${moduleId}`,
          details: { moduleId, maxRetries: this.config.maxRetries }
        });

        this.notifyStatusChange(moduleId, connection.status);
      }
    }
  }

  /**
   * Validate environmental data
   */
  private validateEnvironmentalData(data: any): data is EnvironmentalData {
    return (
      data &&
      data.module === 'environmental' &&
      typeof data.timestamp === 'number' &&
      data.environmental &&
      typeof data.environmental.temperature_bmp === 'number' &&
      typeof data.environmental.temperature_mpu === 'number' &&
      typeof data.environmental.pressure === 'number' &&
      typeof data.environmental.soil_moisture === 'number' &&
      data.motion &&
      Array.isArray(data.motion.accelerometer) &&
      data.motion.accelerometer.length === 3 &&
      Array.isArray(data.motion.gyroscope) &&
      data.motion.gyroscope.length === 3 &&
      data.status &&
      typeof data.status.bmp_connected === 'boolean' &&
      typeof data.status.mpu_connected === 'boolean' &&
      typeof data.wifi_rssi === 'number' &&
      typeof data.uptime === 'number'
    );
  }

  /**
   * Validate radar data
   */
  private validateRadarData(data: any): data is RadarData {
    return (
      data &&
      data.module === 'radar' &&
      typeof data.timestamp === 'number' &&
      data.radar &&
      typeof data.radar.current_angle === 'number' &&
      (data.radar.current_distance === null || typeof data.radar.current_distance === 'number') &&
      Array.isArray(data.radar.distances) &&
      typeof data.radar.scanning === 'boolean' &&
      typeof data.radar.servo_connected === 'boolean' &&
      typeof data.radar.ultrasonic_connected === 'boolean' &&
      data.rain &&
      typeof data.rain.raw_value === 'number' &&
      typeof data.rain.wetness_percent === 'number' &&
      typeof data.rain.status === 'string' &&
      typeof data.rain.connected === 'boolean' &&
      typeof data.wifi_rssi === 'number' &&
      typeof data.uptime === 'number'
    );
  }

  /**
   * Notify data callbacks
   */
  private notifyDataReceived(moduleId: string, data: ProcessedEnvironmentalData | ProcessedRadarData): void {
    this.dataCallbacks.forEach(callback => {
      try {
        callback(moduleId, data);
      } catch (error) {
        console.error('Error in data callback:', error);
      }
    });
  }

  /**
   * Notify status callbacks
   */
  private notifyStatusChange(moduleId: string, status: ConnectionStatus): void {
    this.statusCallbacks.forEach(callback => {
      try {
        callback(moduleId, status);
      } catch (error) {
        console.error('Error in status callback:', error);
      }
    });
  }

  /**
   * Get aggregated data for ML model input
   */
  getAggregatedDataForML(deploymentId: string, timeWindowMinutes: number = 60) {
    return this.processingService.aggregateDataForML(deploymentId, timeWindowMinutes);
  }

  /**
   * Reset baseline for a deployment
   */
  resetBaseline(deploymentId: string): void {
    this.processingService.resetBaseline(deploymentId);
  }

  /**
   * Get processing statistics
   */
  getProcessingStatistics(deploymentId: string) {
    return this.processingService.getStatistics(deploymentId);
  }

  /**
   * Update anomaly detection thresholds
   */
  updateAnomalyThresholds(thresholds: {
    vibrationMagnitude?: number;
    temperatureChange?: number;
    pressureChange?: number;
    deformationRate?: number;
    distanceChange?: number;
  }): void {
    this.processingService.updateAnomalyThresholds(thresholds);
  }

  /**
   * Cleanup all connections
   */
  async cleanup(): Promise<void> {
    const moduleIds = Array.from(this.connections.keys());
    for (const moduleId of moduleIds) {
      await this.disconnectModule(moduleId);
    }
  }
}
