import { ipcMain, BrowserWindow } from 'electron';
import { HardwareService } from '../services/HardwareService';
import { MLService } from '../services/MLService';
import { DataService } from '../services/DataService';
import { AlertService } from '../services/AlertService';
import { DataExportService } from '../services/DataExportService';
import { ArchivalScheduler } from '../services/ArchivalScheduler';
import { HealthMonitorService } from '../services/HealthMonitorService';
import { getConfigurationService } from '../services/ConfigurationService';
import { ErrorHandler } from '../services/ErrorHandler';
import { DEMDronePipelineService } from '../services/DEMDronePipelineService';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import type {
  ModuleConfiguration,
  EnvironmentalData,
  RadarData,
  Alert
} from '../shared/types';
import type { HealthCheckResult } from '../services/HealthMonitorService';
// Use require to avoid TS type resolution issues if types are unavailable
// eslint-disable-next-line @typescript-eslint/no-var-requires
const twilio: any = require('twilio');

// Service instances
let dataService: DataService;
let hardwareService: HardwareService;
let mlService: MLService;
let alertService: AlertService;
let exportService: DataExportService;
let archivalScheduler: ArchivalScheduler;
let healthMonitor: HealthMonitorService;

// Configuration
let appConfig: any = {
  mine: {
    name: 'Bingham Canyon Mine',
    mapCenter: [40.5233, -112.1508],
    zones: []
  },
  hardware: {
    pollingIntervals: {
      environmental: 1000,
      radar: 500
    },
    connectionTimeout: 5000,
    maxRetries: 3
  },
  ml: {
    simulationMode: true,
    modelEndpoint: 'http://localhost:5000/predict',
    confidenceThreshold: 0.7
  },
  alerts: {
    enableSound: true,
    enableNotifications: true,
    criticalThresholds: {
      vibration: 50,
      deformation: 10,
      timeToEvent: 24
    }
  },
  database: {
    path: './data/rockfall.db',
    backupInterval: 86400000
  },
  archival: {
    enabled: true,
    schedule: '0 2 * * *', // Daily at 2 AM
    retentionDays: 90, // Keep 90 days of data
    types: ['environmental', 'radar', 'logs'],
    deleteAfterArchive: true
  }
};

/**
 * Initialize services
 */
function initializeServices() {
  // Initialize DataService
  const dbPath = path.resolve(appConfig.database.path);
  dataService = DataService.getInstance({
    databasePath: dbPath,
    verbose: false
  });

  // Initialize ErrorHandler
  const errorHandler = ErrorHandler.getInstance();
  errorHandler.initialize(dataService);

  // Set up error notification to renderer
  errorHandler.onError((error) => {
    emitToRenderer('error-notification', {
      message: error.userMessage,
      severity: error.severity,
      category: error.category,
      timestamp: error.timestamp
    });
  });

  // Initialize MLService
  mlService = new MLService(appConfig.ml.simulationMode);

  // Initialize HardwareService
  hardwareService = new HardwareService(dataService, {
    connectionTimeout: appConfig.hardware.connectionTimeout,
    maxRetries: appConfig.hardware.maxRetries
  });

  // Initialize AlertService
  alertService = new AlertService({
    dataService,
    enableAudio: appConfig.alerts.enableSound,
    checkInterval: 5000
  });

  // Set up alert service listeners
  alertService.on('alert', (alert: Alert) => {
    emitToRenderer('alert-triggered', alert);
  });

  alertService.on('alert-acknowledged', (alertId: string) => {
    emitToRenderer('alert-acknowledged', alertId);
  });

  // Start alert monitoring
  alertService.start();

  // Initialize DataExportService
  exportService = new DataExportService(dataService, './exports', './archives');

  // Initialize ArchivalScheduler
  archivalScheduler = new ArchivalScheduler(
    dataService,
    exportService,
    appConfig.archival
  );

  // Initialize HealthMonitorService
  healthMonitor = new HealthMonitorService(dataService, hardwareService, {
    checkInterval: 5000,
    reconnectOnFailure: true
  });

  // Set up health monitor listeners
  healthMonitor.on('health-check', (result: HealthCheckResult) => {
    emitToRenderer('health-update', result);
  });

  ipcMain.handle('risk-map:select-file', async (_event, options?: { title?: string; filters?: { name: string; extensions: string[] }[] }) => {
    try {
      const { dialog } = require('electron');
      const result = await dialog.showOpenDialog({
        title: options?.title || 'Select File',
        properties: ['openFile'],
        filters: options?.filters || [
          { name: 'All Files', extensions: ['*'] }
        ],
      });
      if (result.canceled || result.filePaths.length === 0) {
        return { success: false, error: 'Selection cancelled' };
      }
      return { success: true, data: { path: result.filePaths[0] } };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  // Start health monitoring
  healthMonitor.start();

  // Set up hardware service callbacks
  hardwareService.onData((moduleId, data) => {
    emitToRenderer('sensor-data-received', moduleId, data);
    
    // Check thresholds and trigger alerts if needed
    checkThresholdsAndAlert(moduleId, data);
  });

  hardwareService.onStatusChange((moduleId, status) => {
    emitToRenderer('connection-status-changed', moduleId, status);
  });

  // Load configuration from file if exists
  loadConfiguration();
}

/**
 * Load configuration from file
 */
function loadConfiguration() {
  try {
    const configPath = path.resolve('./config.json');
    if (fs.existsSync(configPath)) {
      const fileConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      appConfig = { ...appConfig, ...fileConfig };
    }
  } catch (error) {
    console.error('Failed to load configuration:', error);
    dataService?.createLog({
      level: 'warning',
      module: 'IPC',
      message: 'Failed to load configuration file',
      details: { error: (error as Error).message }
    });
  }
}

/**
 * Save configuration to file
 */
function saveConfiguration() {
  try {
    const configPath = path.resolve('./config.json');
    fs.writeFileSync(configPath, JSON.stringify(appConfig, null, 2), 'utf-8');
  } catch (error) {
    console.error('Failed to save configuration:', error);
    dataService?.createLog({
      level: 'error',
      module: 'IPC',
      message: 'Failed to save configuration file',
      details: { error: (error as Error).message }
    });
  }
}

/**
 * Emit event to renderer process
 */
function emitToRenderer(channel: string, ...args: any[]) {
  const windows = BrowserWindow.getAllWindows();
  windows.forEach(window => {
    window.webContents.send(channel, ...args);
  });
}

/**
 * Check sensor thresholds and trigger alerts
 */
function checkThresholdsAndAlert(moduleId: string, data: EnvironmentalData | RadarData) {
  const deployment = dataService.getSensorDeployment(moduleId);
  if (!deployment) return;

  if (data.module === 'environmental') {
    // Check environmental thresholds
    const alert = alertService.checkEnvironmentalThresholds(
      data,
      deployment.configuration,
      deployment.id,
      deployment.zoneId
    );
    
    if (alert) {
      alertService.emitAlert(alert);
    }
  } else if (data.module === 'radar') {
    // Get previous radar data for deformation calculation
    const previousReading = dataService.getLatestRadarReading(deployment.id);
    
    if (previousReading) {
      // Convert database reading to RadarData format
      const previousData: RadarData = {
        timestamp: previousReading.timestamp.getTime(),
        module: 'radar',
        radar: {
          current_angle: previousReading.angle,
          current_distance: previousReading.distance,
          distances: [{ angle: previousReading.angle, distance: previousReading.distance || 0 }],
          scanning: true,
          servo_connected: true,
          ultrasonic_connected: true
        },
        rain: {
          raw_value: 0,
          wetness_percent: previousReading.rainPercent,
          status: previousReading.rainStatus as any,
          connected: true
        },
        wifi_rssi: -50,
        uptime: 0
      };

      const alert = alertService.checkRadarThresholds(
        data,
        previousData,
        deployment.configuration,
        deployment.id,
        deployment.zoneId
      );
      
      if (alert) {
        alertService.emitAlert(alert);
      }
    }
  }
}

/**
 * Setup IPC handlers
 */
export function setupIpcHandlers() {
  // Initialize services
  initializeServices();

  // ==================== MODULE CONNECTION ====================

  /**
   * Connect to a hardware module
   */
  ipcMain.handle('connect-module', async (_event, config: {
    type: 'environmental' | 'radar';
    ipAddress: string;
    zoneId: string;
    configuration?: ModuleConfiguration;
  }) => {
    try {
      // Create deployment record
      const deploymentId = randomUUID();
      dataService.createSensorDeployment({
        id: deploymentId,
        zoneId: config.zoneId,
        moduleType: config.type,
        ipAddress: config.ipAddress,
        status: 'inactive',
        configuration: config.configuration || {
          pollingInterval: config.type === 'environmental' ? 1000 : 500,
          thresholds: {}
        }
      });

      // Connect to hardware
      let success = false;
      if (config.type === 'environmental') {
        success = await hardwareService.connectEnvironmentalModule(
          config.ipAddress,
          config.zoneId,
          deploymentId
        );
      } else if (config.type === 'radar') {
        success = await hardwareService.connectRadarModule(
          config.ipAddress,
          config.zoneId,
          deploymentId
        );
      }

      if (success) {
        dataService.createLog({
          level: 'info',
          module: 'IPC',
          message: `Successfully connected ${config.type} module`,
          details: { deploymentId, zoneId: config.zoneId, ipAddress: config.ipAddress }
        });
      }

      return { success, deploymentId };
    } catch (error) {
      dataService.createLog({
        level: 'error',
        module: 'IPC',
        message: 'Failed to connect module',
        details: { error: (error as Error).message, config }
      });
      return { success: false, error: (error as Error).message };
    }
  });
  /**
   * Generate risk map directly from DEM & Drone imagery
   * @param {demPath: string; dronePath: string; options?: PipelineOptions} payload
   * @returns {success: boolean; data?: RiskMapData; error?: string}
   */
  ipcMain.handle('risk-map:generate-from-dem-drone', async (_event, payload: any) => {
    try {
      if (!payload.demPath || !payload.dronePath) {
        return { success: false, error: 'demPath and dronePath are required' };
      }
      const svc = new DEMDronePipelineService(dataService);
      const result = await svc.runPipeline(payload.demPath, payload.dronePath, payload.options);
      // Persist in DB if available
      try {
        (dataService as any).createRiskMap?.(result);
      } catch {}
      return { success: true, data: result };
    } catch (error) {
      dataService?.createLog({
        level: 'error',
        module: 'IPC',
        message: 'DEM+Drone pipeline failed',
        details: { error: (error as Error).message }
      });
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Requires env vars: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER, optional TWILIO_TO_NUMBER
   */
  ipcMain.handle('notifications:send-sms', async (_event, payload: { to?: string; body: string }) => {
    try {
      const accountSid = process.env.TWILIO_ACCOUNT_SID;
      const authToken = process.env.TWILIO_AUTH_TOKEN;
      // Support both naming schemes for compatibility with browser API server and main process
      const from = process.env.TWILIO_FROM_NUMBER || process.env.TWILIO_FROM;
      const to = payload.to || process.env.TWILIO_TO_NUMBER || process.env.TWILIO_TO;

      if (!accountSid || !authToken || !from || !to) {
        const missing = [
          !accountSid && 'TWILIO_ACCOUNT_SID',
          !authToken && 'TWILIO_AUTH_TOKEN',
          !from && 'TWILIO_FROM_NUMBER/TWILIO_FROM',
          !to && 'TWILIO_TO_NUMBER/TWILIO_TO (or provide "to")',
        ].filter(Boolean).join(', ');
        dataService?.createLog({
          level: 'warning',
          module: 'Notifications',
          message: 'SMS not sent: missing Twilio configuration',
          details: { missing }
        });
        return { success: false, error: `Missing configuration: ${missing}` };
      }

      const client = twilio(accountSid, authToken);
      const result = await client.messages.create({
        from,
        to,
        body: payload.body?.slice(0, 1000) || 'Rockfall notification',
      });

      dataService?.createLog({
        level: 'info',
        module: 'Notifications',
        message: 'SMS sent',
        details: { to, sid: result.sid }
      });
      return { success: true, sid: result.sid };
    } catch (error) {
      dataService?.createLog({
        level: 'error',
        module: 'Notifications',
        message: 'Failed to send SMS',
        details: { error: (error as Error).message }
      });
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Send push notification using Electron's native notification system
   */
  ipcMain.handle('notifications:send-push', async (_event, payload: { title: string; body: string; icon?: string; urgent?: boolean }) => {
    try {
      const { Notification } = require('electron');
      
      // Check if notifications are supported
      if (!Notification.isSupported()) {
        dataService?.createLog({
          level: 'warning',
          module: 'Notifications',
          message: 'Push notifications not supported on this system',
          details: {}
        });
        return { success: false, error: 'Push notifications not supported' };
      }

      const notification = new Notification({
        title: payload.title || 'Rockfall Alert',
        body: payload.body || 'High-risk zones detected',
        icon: payload.icon, // Optional icon path
        urgency: payload.urgent ? 'critical' : 'normal',
        sound: 'default'
      });

      // Show the notification
      notification.show();

      // Log the notification
      dataService?.createLog({
        level: 'info',
        module: 'Notifications',
        message: 'Push notification sent',
        details: { title: payload.title, body: payload.body }
      });

      return { success: true, message: 'Push notification sent' };
    } catch (error) {
      dataService?.createLog({
        level: 'error',
        module: 'Notifications',
        message: 'Failed to send push notification',
        details: { error: (error as Error).message }
      });
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Disconnect from a hardware module
   */
  ipcMain.handle('disconnect-module', async (_event, moduleId: string) => {
    try {
      await hardwareService.disconnectModule(moduleId);
      
      dataService.createLog({
        level: 'info',
        module: 'IPC',
        message: `Disconnected module ${moduleId}`,
        details: { moduleId }
      });

      return { success: true };
    } catch (error) {
      dataService.createLog({
        level: 'error',
        module: 'IPC',
        message: 'Failed to disconnect module',
        details: { error: (error as Error).message, moduleId }
      });
      return { success: false, error: (error as Error).message };
    }
  });

  // ==================== ZONE ASSESSMENT ====================

  /**
   * Request zone risk assessment
   */
  ipcMain.handle('request-zone-assessment', async (_event, zoneId: string) => {
    try {
      // Get zone from database
      const zone = dataService.getZone(zoneId);
      if (!zone) {
        throw new Error(`Zone not found: ${zoneId}`);
      }

      // Perform ML risk assessment
      const assessment = await mlService.assessZoneRisk(zoneId);

      // Update zone in database
      dataService.updateZone(zoneId, {
        riskLevel: assessment.riskLevel,
        riskScore: assessment.riskScore
      });

      // Get updated zone
      const updatedZone = dataService.getZone(zoneId);

      // Emit zone risk updated event
      emitToRenderer('zone-risk-updated', zoneId, assessment);

      dataService.createLog({
        level: 'info',
        module: 'IPC',
        message: `Zone risk assessment completed for ${zoneId}`,
        details: { zoneId, riskLevel: assessment.riskLevel, riskScore: assessment.riskScore }
      });

      return { success: true, assessment, zone: updatedZone };
    } catch (error) {
      dataService.createLog({
        level: 'error',
        module: 'IPC',
        message: 'Failed to assess zone risk',
        details: { error: (error as Error).message, zoneId }
      });
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Generate rockfall prediction for a zone
   */
  ipcMain.handle('generate-prediction', async (_event, zoneId: string) => {
    try {
      // Get sensor deployments for zone
      const deployments = dataService.getSensorDeploymentsByZone(zoneId);
      
      // Collect sensor data
      const environmentalData: EnvironmentalData[] = [];
      const radarData: RadarData[] = [];

      for (const deployment of deployments) {
        if (deployment.moduleType === 'environmental') {
          // Get readings from database
          // Note: In production, convert database readings to EnvironmentalData format
          dataService.getEnvironmentalReadings(deployment.id, 100);
        } else if (deployment.moduleType === 'radar') {
          // Get readings from database
          // Note: In production, convert database readings to RadarData format
          dataService.getRadarReadings(deployment.id, 100);
        }
      }

      // Generate prediction using ML service
      const prediction = await mlService.predictRockfallTiming(zoneId, {
        environmentalData,
        radarData,
        timeRange: {
          start: new Date(Date.now() - 24 * 60 * 60 * 1000), // Last 24 hours
          end: new Date()
        }
      });

      // Save prediction to database
      dataService.createPrediction(prediction);

      // Update zone risk level based on prediction
      dataService.updateZone(zoneId, {
        riskLevel: prediction.riskLevel
      });

      // Emit prediction generated event
      emitToRenderer('prediction-generated', prediction);

      // Check if alert should be triggered for critical prediction
      const predictionAlert = alertService.checkPredictionCriticality(prediction);
      if (predictionAlert) {
        alertService.emitAlert(predictionAlert);
      }

      dataService.createLog({
        level: 'info',
        module: 'IPC',
        message: `Prediction generated for zone ${zoneId}`,
        details: {
          zoneId,
          riskLevel: prediction.riskLevel,
          predictedDate: prediction.predictedDate
        }
      });

      return { success: true, prediction };
    } catch (error) {
      dataService.createLog({
        level: 'error',
        module: 'IPC',
        message: 'Failed to generate prediction',
        details: { error: (error as Error).message, zoneId }
      });
      return { success: false, error: (error as Error).message };
    }
  });

  // ==================== DATA EXPORT ====================

  /**
   * Export data to file
   */
  ipcMain.handle('export-data', async (_event, options: {
    type: 'environmental' | 'radar' | 'predictions' | 'logs' | 'all';
    format: 'csv' | 'json';
    dateRange?: { start: Date; end: Date };
    zoneId?: string;
    deploymentId?: string;
    outputPath?: string;
  }) => {
    try {
      // Convert date strings to Date objects if needed
      if (options.dateRange) {
        options.dateRange.start = new Date(options.dateRange.start);
        options.dateRange.end = new Date(options.dateRange.end);
      }

      const result = await exportService.exportData(options);
      return result;
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Get storage information
   */
  ipcMain.handle('get-storage-info', async (_event) => {
    try {
      const dbPath = path.resolve(appConfig.database.path);
      const storageInfo = exportService.getStorageInfo(dbPath);
      return { success: true, storageInfo };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * List available exports
   */
  ipcMain.handle('list-exports', async (_event) => {
    try {
      const exports = exportService.listExports();
      return { success: true, exports };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * List available archives
   */
  ipcMain.handle('list-archives', async (_event) => {
    try {
      const archives = exportService.listArchives();
      return { success: true, archives };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Trigger manual archival
   */
  ipcMain.handle('trigger-archival', async (_event, options?: {
    olderThanDays?: number;
    types?: ('environmental' | 'radar' | 'logs')[];
    deleteAfterArchive?: boolean;
  }) => {
    try {
      const archivalOptions = {
        olderThanDays: options?.olderThanDays || appConfig.archival.retentionDays,
        types: options?.types || appConfig.archival.types,
        deleteAfterArchive: options?.deleteAfterArchive ?? appConfig.archival.deleteAfterArchive
      };

      const result = await exportService.archiveData(archivalOptions);
      return result;
    } catch (error) {
      return { success: false, archived: 0, error: (error as Error).message };
    }
  });

  /**
   * Cleanup old export files
   */
  ipcMain.handle('cleanup-exports', async (_event, olderThanDays: number = 30) => {
    try {
      const deletedCount = exportService.cleanupExports(olderThanDays);
      return { success: true, deletedCount };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Get archival scheduler status
   */
  ipcMain.handle('get-archival-status', async (_event) => {
    try {
      const config = archivalScheduler.getConfig();
      const isRunning = archivalScheduler.isRunning();
      return { success: true, config, isRunning };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Update archival scheduler configuration
   */
  ipcMain.handle('update-archival-config', async (_event, config: any) => {
    try {
      archivalScheduler.updateConfig(config);
      appConfig.archival = { ...appConfig.archival, ...config };
      saveConfiguration();
      return { success: true };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  // ==================== CONFIGURATION ====================

  /**
   * Update application configuration
   */
  ipcMain.handle('update-configuration', async (_event, config: any) => {
    try {
      // Merge with existing config
      appConfig = { ...appConfig, ...config };

      // Save to file
      saveConfiguration();

      // Apply configuration changes
      if (config.ml?.simulationMode !== undefined) {
        mlService.setSimulationMode(config.ml.simulationMode);
      }

      dataService.createLog({
        level: 'info',
        module: 'IPC',
        message: 'Configuration updated',
        details: { config }
      });

      return { success: true };
    } catch (error) {
      dataService.createLog({
        level: 'error',
        module: 'IPC',
        message: 'Failed to update configuration',
        details: { error: (error as Error).message }
      });
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Get current configuration
   */
  ipcMain.handle('get-configuration', async (_event) => {
    return { success: true, config: appConfig };
  });

  /**
   * Export configuration to file
   */
  ipcMain.handle('export-configuration', async (_event) => {
    try {
      const configService = getConfigurationService();
      const { dialog } = require('electron');
      
      const result = await dialog.showSaveDialog({
        title: 'Export Configuration',
        defaultPath: 'rockfall-config.json',
        filters: [
          { name: 'JSON Files', extensions: ['json'] },
          { name: 'All Files', extensions: ['*'] }
        ]
      });

      if (result.canceled || !result.filePath) {
        return { success: false, error: 'Export cancelled' };
      }

      configService.exportConfigToFile(result.filePath);

      dataService.createLog({
        level: 'info',
        module: 'Configuration',
        message: 'Configuration exported',
        details: { path: result.filePath }
      });

      return { success: true, path: result.filePath };
    } catch (error) {
      dataService.createLog({
        level: 'error',
        module: 'Configuration',
        message: 'Failed to export configuration',
        details: { error: (error as Error).message }
      });
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Import configuration from file
   */
  ipcMain.handle('import-configuration', async (_event) => {
    try {
      const configService = getConfigurationService();
      const { dialog } = require('electron');
      
      const result = await dialog.showOpenDialog({
        title: 'Import Configuration',
        filters: [
          { name: 'JSON Files', extensions: ['json'] },
          { name: 'All Files', extensions: ['*'] }
        ],
        properties: ['openFile']
      });

      if (result.canceled || result.filePaths.length === 0) {
        return { success: false, error: 'Import cancelled' };
      }

      configService.importConfigFromFile(result.filePaths[0]);

      // Reload configuration
      const newConfig = configService.getSystemConfig();
      appConfig = newConfig as any;

      dataService.createLog({
        level: 'info',
        module: 'Configuration',
        message: 'Configuration imported',
        details: { path: result.filePaths[0] }
      });

      return { success: true, path: result.filePaths[0] };
    } catch (error) {
      dataService.createLog({
        level: 'error',
        module: 'Configuration',
        message: 'Failed to import configuration',
        details: { error: (error as Error).message }
      });
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Create configuration backup
   */
  ipcMain.handle('backup-configuration', async (_event) => {
    try {
      const configService = getConfigurationService();
      configService.createBackup();

      dataService.createLog({
        level: 'info',
        module: 'Configuration',
        message: 'Configuration backup created',
        details: { path: configService.getBackupPath() }
      });

      return { success: true, path: configService.getBackupPath() };
    } catch (error) {
      dataService.createLog({
        level: 'error',
        module: 'Configuration',
        message: 'Failed to create configuration backup',
        details: { error: (error as Error).message }
      });
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Restore configuration from backup
   */
  ipcMain.handle('restore-configuration', async (_event) => {
    try {
      const configService = getConfigurationService();
      
      if (!configService.hasBackup()) {
        return { success: false, error: 'No backup file found' };
      }

      configService.restoreFromBackup();

      // Reload configuration
      const restoredConfig = configService.getSystemConfig();
      appConfig = restoredConfig as any;

      dataService.createLog({
        level: 'info',
        module: 'Configuration',
        message: 'Configuration restored from backup',
        details: {}
      });

      return { success: true };
    } catch (error) {
      dataService.createLog({
        level: 'error',
        module: 'Configuration',
        message: 'Failed to restore configuration from backup',
        details: { error: (error as Error).message }
      });
      return { success: false, error: (error as Error).message };
    }
  });

  // ==================== DATA QUERIES ====================

  /**
   * Get all zones
   */
  ipcMain.handle('get-zones', async (_event) => {
    try {
      const zones = dataService.getAllZones();
      return { success: true, zones };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Get zone by ID
   */
  ipcMain.handle('get-zone', async (_event, zoneId: string) => {
    try {
      const zone = dataService.getZone(zoneId);
      return { success: true, zone };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Get sensor deployments
   */
  ipcMain.handle('get-deployments', async (_event, zoneId?: string) => {
    try {
      const deployments = zoneId
        ? dataService.getSensorDeploymentsByZone(zoneId)
        : dataService.getAllSensorDeployments();
      return { success: true, deployments };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Get predictions for zone
   */
  ipcMain.handle('get-predictions', async (_event, zoneId: string, limit?: number) => {
    try {
      const predictions = dataService.getPredictionsByZone(zoneId, limit);
      return { success: true, predictions };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Get system logs
   */
  ipcMain.handle('get-logs', async (_event, level?: string, limit?: number) => {
    try {
      const logs = dataService.getLogs(level as any, limit);
      return { success: true, logs };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Calibrate soil sensor
   */
  ipcMain.handle('calibrate-soil-sensor', async (_event, moduleId: string, type: 'dry' | 'wet') => {
    try {
      await hardwareService.calibrateSoilSensor(moduleId, type);
      
      dataService.createLog({
        level: 'info',
        module: 'IPC',
        message: `Soil sensor calibrated: ${type}`,
        details: { moduleId, type }
      });

      return { success: true };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  // ==================== ALERT MANAGEMENT ====================

  /**
   * Acknowledge an alert
   */
  ipcMain.handle('acknowledge-alert', async (_event, alertId: string) => {
    try {
      alertService.acknowledgeAlert(alertId);
      
      dataService.createLog({
        level: 'info',
        module: 'IPC',
        message: `Alert acknowledged: ${alertId}`,
        details: { alertId }
      });

      return { success: true };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Set audio alerts enabled/disabled
   */
  ipcMain.handle('set-audio-alerts', async (_event, enabled: boolean) => {
    try {
      alertService.setAudioEnabled(enabled);
      appConfig.alerts.enableSound = enabled;
      saveConfiguration();
      
      dataService.createLog({
        level: 'info',
        module: 'IPC',
        message: `Audio alerts ${enabled ? 'enabled' : 'disabled'}`,
        details: { enabled }
      });

      return { success: true };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Manually trigger alert check for a prediction
   */
  ipcMain.handle('check-prediction-alert', async (_event, predictionId: string) => {
    try {
      const prediction = dataService.getPrediction(predictionId);
      if (!prediction) {
        throw new Error(`Prediction not found: ${predictionId}`);
      }

      const alert = alertService.checkPredictionCriticality(prediction);
      if (alert) {
        alertService.emitAlert(alert);
      }

      return { success: true, alertGenerated: !!alert };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  // ==================== HEALTH MONITORING ====================

  /**
   * Request health check
   */
  ipcMain.handle('request-health-check', async (_event) => {
    try {
      const result = await healthMonitor.performHealthCheck();
      return { success: true, health: result };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Get health monitor configuration
   */
  ipcMain.handle('get-health-config', async (_event) => {
    try {
      // Return current health monitor configuration
      return { success: true, config: healthMonitor['config'] };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Update health monitor configuration
   */
  ipcMain.handle('update-health-config', async (_event, config: any) => {
    try {
      // Stop current monitoring
      healthMonitor.stop();
      
      // Create new health monitor with updated config
      healthMonitor = new HealthMonitorService(dataService, hardwareService, config);
      
      // Set up listeners again
      healthMonitor.on('health-check', (result: HealthCheckResult) => {
        emitToRenderer('health-update', result);
      });
      
      // Start monitoring
      healthMonitor.start();

      dataService.createLog({
        level: 'info',
        module: 'IPC',
        message: 'Health monitor configuration updated',
        details: { config }
      });

      return { success: true };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Check if this is first launch (setup not completed)
   */
  ipcMain.handle('is-first-launch', async (_event) => {
    try {
      const configService = getConfigurationService();
      const isFirstLaunch = configService.isFirstLaunch();
      return { success: true, isFirstLaunch };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Complete setup wizard
   */
  ipcMain.handle('complete-setup', async (_event, setupConfig: {
    mineName: string;
    mapCenter: [number, number];
    zones: any[];
    modules: any[];
  }) => {
    try {
      const configService = getConfigurationService();
      
      // Save configuration
      configService.completeSetup(setupConfig.mineName, setupConfig.mapCenter);
      
      // Update app config
      appConfig.mine.name = setupConfig.mineName;
      appConfig.mine.mapCenter = setupConfig.mapCenter;
      
      // Save zones to database
      for (const zone of setupConfig.zones) {
        dataService.createZone(zone);
      }
      
      // Connect modules
      const connectedModules: string[] = [];
      for (const module of setupConfig.modules) {
        try {
          const deploymentId = randomUUID();
          
          // Create deployment record
          const deployment = {
            id: deploymentId,
            zoneId: module.zoneId,
            moduleType: module.moduleType,
            ipAddress: module.ipAddress,
            status: 'inactive' as const,
            configuration: module.configuration,
          };
          
          dataService.createSensorDeployment(deployment);
          
          // Try to connect
          let connected = false;
          if (module.moduleType === 'environmental') {
            connected = await hardwareService.connectEnvironmentalModule(
              module.ipAddress,
              module.zoneId,
              deploymentId
            );
          } else {
            connected = await hardwareService.connectRadarModule(
              module.ipAddress,
              module.zoneId,
              deploymentId
            );
          }
          
          if (connected) {
            dataService.updateSensorDeployment(deploymentId, { status: 'active' });
            connectedModules.push(deploymentId);
          }
        } catch (error) {
          console.error(`Failed to connect module ${module.ipAddress}:`, error);
        }
      }
      
      return {
        success: true,
        connectedModules: connectedModules.length,
        totalModules: setupConfig.modules.length,
      };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Reset setup (for testing)
   */
  ipcMain.handle('reset-setup', async (_event) => {
    try {
      const configService = getConfigurationService();
      configService.resetConfig();
      return { success: true };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Test module connection (for setup wizard)
   * More robust: handle http/https, ports, and alternate endpoints.
   */
  ipcMain.handle('test-module-connection', async (_event, ipAddress: string, moduleType: 'environmental' | 'radar') => {
    const axios = require('axios');
    const http = require('http');
    const https = require('https');

    // Normalize input (accept ip, ip:port, http://ip[:port], https://ip[:port])
    const normalize = (input: string) => {
      let scheme: 'http' | 'https' | undefined;
      let hostPort = input.trim();
      try {
        if (hostPort.startsWith('http://') || hostPort.startsWith('https://')) {
          const u = new URL(hostPort);
          scheme = 'http'; // force http as per ESP32
          hostPort = u.host; // includes port if present
        }
      } catch {}
      return { scheme, hostPort };
    };

    const { scheme, hostPort } = normalize(ipAddress);
    // Candidate schemes and ports (ESP32 uses HTTP)
    const schemes: ('http')[] = ['http'];
    const defaultPorts: Record<'http', number[]> = { http: [80, 8080] } as any;
    // If port provided, keep as-is only
    const hasPort = hostPort.includes(':');

    const endpoints = ['/api/data', '/api/system', '/api/status', '/', '/status', '/health'];

    let lastError: any = null;
    let lastUrl: string | null = null;
    for (const s of schemes) {
      const ports = hasPort ? [undefined] : defaultPorts[s].map(p => p); // undefined -> no explicit port
      for (const port of ports) {
        for (const ep of endpoints) {
          const base = `${s}://${hostPort}${port ? `:${port}` : ''}`; // append port when provided
          const url = `${base}${ep}`;
          try {
            lastUrl = url;
            const response = await axios.get(url, {
              timeout: 8000,
              proxy: false, // bypass system proxies for local devices
              httpAgent: new http.Agent({ keepAlive: false }),
              httpsAgent: new https.Agent({ keepAlive: false, rejectUnauthorized: false }), // allow self-signed during test
              validateStatus: () => true,
              headers: { Accept: 'application/json, text/plain, */*' },
            });

            const contentType = String(response.headers['content-type'] || '');
            const isJson = contentType.includes('application/json');
            let data: any = response.data;
            if (!isJson && typeof data === 'string') {
              // try parse JSON if body looks like JSON
              try { data = JSON.parse(data); } catch {}
            }

            const hasExpectedSpecific = data && (moduleType === 'environmental' ? data?.environmental : data?.radar);
            const hasAnyJson = data && (typeof data === 'object');
            const hasExpected = !!(hasExpectedSpecific || hasAnyJson);
            const connected = response.status >= 200 && response.status < 500; // treat 2xx-4xx as reachable

            return {
              success: true,
              connected,
              valid: !!hasExpected,
              triedUrl: url,
              status: response.status,
              moduleType: (data && data.module) || 'unknown',
            } as any;
          } catch (err) {
            lastError = err;
          }
        }
      }
    }

    // If we reach here, all attempts failed
    const reason = lastError?.code || lastError?.message || 'Unknown error';
    return {
      success: false,
      connected: false,
      error: `Connection failed: ${reason}. Hint: verify protocol (http/https), port, and endpoint path.`,
      lastTried: lastUrl,
    };
  });

  // ==================== RISK MAP OPERATIONS ====================

  /**
   * Generate risk map
   */
  ipcMain.handle('risk-map:generate', async (_event, mineArea: any) => {
    try {
      // Import Risk Map services dynamically
      const { ZoneGridGenerator } = require('../services/ZoneGridGenerator');
      const { SentinelDataSimulator } = require('../services/SentinelDataSimulator');
      const { FactorOfSafetyService } = require('../services/FactorOfSafetyService');
      
      console.log('[Risk Map] Starting generation for mine area:', mineArea);
      
      // Step 1: Generate zone grid
      const gridGenerator = new ZoneGridGenerator();
      const zones = gridGenerator.generateGrid(mineArea, {
        gridSize: 50, // 50m x 50m zones
        includeBuffer: true
      });
      
      console.log(`[Risk Map] Generated ${zones.length} zones`);
      
      // Step 2: Simulate Sentinel data for each zone
      const simulator = new SentinelDataSimulator();
      const zonesWithFeatures = zones.map((zone: any) => ({
        ...zone,
        features: simulator.simulateZoneFeatures(zone)
      }));
      
      console.log('[Risk Map] Simulated Sentinel data for all zones');
      
      // Step 3: Calculate Factor of Safety for each zone
      const fosService = new FactorOfSafetyService();
      const fosResults = zonesWithFeatures.map((zone: any) => 
        fosService.calculateFactorOfSafety(zone.features)
      );
      
      console.log('[Risk Map] Calculated Factor of Safety for all zones');
      
      // Step 4: Combine zones with FoS results
      const zonesWithRisk = zonesWithFeatures.map((zone: any, index: number) => ({
        ...zone,
        fosResult: fosResults[index],
        riskLevel: fosResults[index].riskLevel,
        riskScore: fosResults[index].factorOfSafety
      }));
      
      // Step 5: Create risk map data
      const riskMapData: any = {
        id: randomUUID(),
        timestamp: new Date(),
        modelVersion: '1.0.0',
        dataSource: 'sentinel-simulated',
        mineAreaId: mineArea.id || 'default',
        gridConfig: {
          gridSize: 50,
          includeBuffer: true
        },
        statistics: {
          totalZones: zones.length,
          criticalZones: zonesWithRisk.filter((z: any) => z.riskLevel === 'critical').length,
          highRiskZones: zonesWithRisk.filter((z: any) => z.riskLevel === 'high').length,
          mediumRiskZones: zonesWithRisk.filter((z: any) => z.riskLevel === 'medium').length,
          lowRiskZones: zonesWithRisk.filter((z: any) => z.riskLevel === 'low').length,
          safeZones: zonesWithRisk.filter((z: any) => z.riskLevel === 'safe').length,
        },
        zones: zonesWithRisk,
        mineArea,
        generatedAt: new Date(),
        metadata: {
          totalZones: zones.length,
          gridSize: 50,
          sentinelDataSimulated: true
        }
      };
      
      // Step 6: Save to database
      dataService.createRiskMap(riskMapData);
      
      console.log('[Risk Map] Risk map generated successfully:', riskMapData.id);
      
      dataService.createLog({
        level: 'info',
        module: 'RiskMap',
        message: `Risk map generated with ${zones.length} zones`,
        details: { riskMapId: riskMapData.id, totalZones: zones.length }
      });
      
      return { success: true, data: riskMapData };
    } catch (error) {
      console.error('[Risk Map] Generation failed:', error);
      dataService.createLog({
        level: 'error',
        module: 'RiskMap',
        message: 'Failed to generate risk map',
        details: { error: (error as Error).message }
      });
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Get risk map by ID
   */
  ipcMain.handle('risk-map:get', async (_event, riskMapId: string) => {
    try {
      const riskMap = dataService.getRiskMap(riskMapId);
      return { success: true, data: riskMap };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Get all risk maps
   */
  ipcMain.handle('risk-map:get-all', async (_event) => {
    try {
      const riskMaps = dataService.getAllRiskMaps();
      return { success: true, data: riskMaps };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Get risk map history
   */
  ipcMain.handle('risk-map:get-history', async (_event, riskMapId?: string) => {
    try {
      const history = riskMapId 
        ? dataService.getRiskMapHistory(riskMapId)
        : dataService.getAllRiskMaps();
      return { success: true, data: history };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Delete risk map
   */
  ipcMain.handle('risk-map:delete', async (_event, riskMapId: string) => {
    try {
      dataService.deleteRiskMap(riskMapId);
      return { success: true };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Start risk map scheduler
   */
  ipcMain.handle('risk-map:start-scheduler', async (_event, intervalDays: number, mineArea: any) => {
    try {
      const { RiskMapScheduler } = require('../services/RiskMapScheduler');
      const scheduler = new RiskMapScheduler(dataService, mineArea);
      scheduler.start(intervalDays);
      return { success: true };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Stop risk map scheduler
   */
  ipcMain.handle('risk-map:stop-scheduler', async (_event) => {
    try {
      // Scheduler stop logic would go here
      return { success: true };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Get scheduler status
   */
  ipcMain.handle('risk-map:get-scheduler-status', async (_event) => {
    try {
      // Return scheduler status
      return { success: true, data: { running: false, nextRun: null } };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Generate zone grid
   */
  ipcMain.handle('risk-map:generate-grid', async (_event, mineArea: any, options?: any) => {
    try {
      const { ZoneGridGenerator } = require('../services/ZoneGridGenerator');
      const generator = new ZoneGridGenerator();
      const zones = generator.generateGrid(mineArea, options);
      return { success: true, data: zones };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Calculate Factor of Safety for batch of zones
   */
  ipcMain.handle('risk-map:calculate-fos-batch', async (_event, zonesWithFeatures: any[]) => {
    try {
      const { FactorOfSafetyService } = require('../services/FactorOfSafetyService');
      const fosService = new FactorOfSafetyService();
      const results = zonesWithFeatures.map(zone => 
        fosService.calculateFactorOfSafety(zone.features)
      );
      return { success: true, data: results };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Import risk map from file
   */
  ipcMain.handle('risk-map:import-file', async (_event) => {
    try {
      const { RiskMapImportExportService } = require('../services/RiskMapImportExportService');
      const importExportService = new RiskMapImportExportService(dataService);
      const result = await importExportService.importFromFile();
      return result;
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

  /**
   * Export risk map to file
   */
  ipcMain.handle('risk-map:export-file', async (_event, riskMapId: string, format: string) => {
    try {
      const { RiskMapImportExportService } = require('../services/RiskMapImportExportService');
      const importExportService = new RiskMapImportExportService(dataService);
      const { dialog } = require('electron');
      const result = await importExportService.exportToFile(riskMapId, format as any);
      return result;
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  });

}

/**
 * Cleanup services on app quit
 */
export async function cleanupServices() {
  if (healthMonitor) {
    healthMonitor.stop();
  }
  if (archivalScheduler) {
    archivalScheduler.stop();
  }
  if (alertService) {
    alertService.stop();
  }
  if (hardwareService) {
    await hardwareService.cleanup();
  }
  if (dataService) {
    dataService.close();
  }
}
