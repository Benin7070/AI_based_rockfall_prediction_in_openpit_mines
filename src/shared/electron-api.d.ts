/**
 * Type definitions for Electron API exposed to renderer process
 */

import type {
  Zone,
  SensorDeployment,
  RockfallPrediction,
  SystemLog,
  ConnectionStatus,
  EnvironmentalData,
  RadarData,
  Alert,
  ModuleConfiguration
} from './types';
import type { HealthCheckResult } from '../services/HealthMonitorService';

export interface ModuleConnectionConfig {
  type: 'environmental' | 'radar';
  ipAddress: string;
  zoneId: string;
  configuration?: ModuleConfiguration;
}

export interface ModuleConnectionResult {
  success: boolean;
  deploymentId?: string;
  error?: string;
}

export interface ZoneAssessmentResult {
  success: boolean;
  assessment?: {
    zoneId: string;
    riskScore: number;
    riskLevel: string;
    factors: {
      geologicalStability: number;
      historicalEvents: number;
      weatherExposure: number;
      structuralIntegrity: number;
    };
    assessedAt: Date;
  };
  zone?: Zone;
  error?: string;
}

export interface PredictionResult {
  success: boolean;
  prediction?: RockfallPrediction;
  error?: string;
}

export interface ExportOptions {
  type: 'environmental' | 'radar' | 'predictions' | 'logs' | 'all';
  format: 'csv' | 'json';
  dateRange?: { start: Date; end: Date };
  zoneId?: string;
  deploymentId?: string;
  outputPath?: string;
}

export interface ExportResult {
  success: boolean;
  path?: string;
  error?: string;
}

export interface ConfigurationResult {
  success: boolean;
  config?: any;
  error?: string;
}

export interface DataResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface ZonesResult {
  success: boolean;
  zones?: Zone[];
  error?: string;
}

export interface ZoneResult {
  success: boolean;
  zone?: Zone | null;
  error?: string;
}

export interface DeploymentsResult {
  success: boolean;
  deployments?: SensorDeployment[];
  error?: string;
}

export interface PredictionsResult {
  success: boolean;
  predictions?: RockfallPrediction[];
  error?: string;
}

export interface LogsResult {
  success: boolean;
  logs?: SystemLog[];
  error?: string;
}

export interface CalibrationResult {
  success: boolean;
  error?: string;
}

export interface ElectronAPI {
  // Risk Map Operations
  riskMap: {
    // Risk Map Generation
    generate: (mineArea: any) => Promise<{ success: boolean; data?: any; error?: string }>;
    get: (riskMapId: string) => Promise<{ success: boolean; data?: any; error?: string }>;
    getAll: () => Promise<{ success: boolean; data?: any[]; error?: string }>;
    getHistory: (riskMapId?: string) => Promise<{ success: boolean; data?: any[]; error?: string }>;
    delete: (riskMapId: string) => Promise<{ success: boolean; error?: string }>;
    // Scheduler Control
    startScheduler: (intervalDays: number, mineArea: any) => Promise<{ success: boolean; error?: string }>;
    stopScheduler: () => Promise<{ success: boolean; error?: string }>;
    getSchedulerStatus: () => Promise<{ success: boolean; data?: any; error?: string }>;
    updateSchedulerConfig: (config: any) => Promise<{ success: boolean; error?: string }>;
    // Import/Export
    importFile: () => Promise<{ success: boolean; data?: any; error?: string }>;
    exportFile: (riskMapId: string, format: string) => Promise<{ success: boolean; data?: any; error?: string }>;
    // Zone Grid Generation
    generateGrid: (mineArea: any, options?: any) => Promise<{ success: boolean; data?: any[]; error?: string }>;
    getGridPresets: () => Promise<{ success: boolean; data?: any[]; error?: string }>;
    validateGridConfig: (mineArea: any, options?: any) => Promise<{ success: boolean; data?: any; error?: string }>;
    // Factor of Safety
    calculateFoSBatch: (zonesWithFeatures: any[]) => Promise<{ success: boolean; data?: any[]; error?: string }>;
    getFoSStatistics: (fosResults: any[]) => Promise<{ success: boolean; data?: any; error?: string }>;
    identifyHighRiskZones: (fosResults: any[]) => Promise<{ success: boolean; data?: any[]; error?: string }>;
    // Database Maintenance
    archiveOldMaps: (olderThanDays: number) => Promise<{ success: boolean; data?: any; error?: string }>;
    cleanupDatabase: () => Promise<{ success: boolean; data?: any; error?: string }>;
    getDatabaseStats: () => Promise<{ success: boolean; data?: any; error?: string }>;
  };
  
  // Module connection
  connectModule: (config: ModuleConnectionConfig) => Promise<ModuleConnectionResult>;
  disconnectModule: (moduleId: string) => Promise<{ success: boolean; error?: string }>;
  
  // Zone assessment
  requestZoneAssessment: (zoneId: string) => Promise<ZoneAssessmentResult>;
  generatePrediction: (zoneId: string) => Promise<PredictionResult>;
  
  // Data export
  exportData: (options: ExportOptions) => Promise<ExportResult>;
  
  // Configuration
  updateConfiguration: (config: any) => Promise<{ success: boolean; error?: string }>;
  getConfiguration: () => Promise<ConfigurationResult>;
  exportConfiguration: () => Promise<{ success: boolean; path?: string; error?: string }>;
  importConfiguration: () => Promise<{ success: boolean; path?: string; error?: string }>;
  backupConfiguration: () => Promise<{ success: boolean; path?: string; error?: string }>;
  restoreConfiguration: () => Promise<{ success: boolean; error?: string }>;
  
  // Data queries
  getZones: () => Promise<ZonesResult>;
  getZone: (zoneId: string) => Promise<ZoneResult>;
  getDeployments: (zoneId?: string) => Promise<DeploymentsResult>;
  getPredictions: (zoneId: string, limit?: number) => Promise<PredictionsResult>;
  getLogs: (level?: string, limit?: number) => Promise<LogsResult>;
  
  // Calibration
  calibrateSoilSensor: (moduleId: string, type: 'dry' | 'wet') => Promise<CalibrationResult>;
  
  // Alert management
  acknowledgeAlert: (alertId: string) => Promise<{ success: boolean; error?: string }>;
  setAudioAlerts: (enabled: boolean) => Promise<{ success: boolean; error?: string }>;
  checkPredictionAlert: (predictionId: string) => Promise<{ success: boolean; alertGenerated?: boolean; error?: string }>;
  
  // Data export and archival
  getStorageInfo: () => Promise<{ success: boolean; storageInfo?: any; error?: string }>;
  listExports: () => Promise<{ success: boolean; exports?: any[]; error?: string }>;
  listArchives: () => Promise<{ success: boolean; archives?: any[]; error?: string }>;
  triggerArchival: (options?: {
    olderThanDays?: number;
    types?: ('environmental' | 'radar' | 'logs')[];
    deleteAfterArchive?: boolean;
  }) => Promise<{ success: boolean; archived: number; error?: string }>;
  cleanupExports: (olderThanDays?: number) => Promise<{ success: boolean; deletedCount?: number; error?: string }>;
  getArchivalStatus: () => Promise<{ success: boolean; config?: any; isRunning?: boolean; error?: string }>;
  updateArchivalConfig: (config: any) => Promise<{ success: boolean; error?: string }>;
  
  // Health monitoring
  requestHealthCheck: () => Promise<{ success: boolean; health?: HealthCheckResult; error?: string }>;
  getHealthConfig: () => Promise<{ success: boolean; config?: any; error?: string }>;
  updateHealthConfig: (config: any) => Promise<{ success: boolean; error?: string }>;
  
  // Setup wizard
  isFirstLaunch: () => Promise<{ success: boolean; isFirstLaunch?: boolean; error?: string }>;
  completeSetup: (setupConfig: {
    mineName: string;
    mapCenter: [number, number];
    zones: any[];
    modules: any[];
  }) => Promise<{ success: boolean; connectedModules?: number; totalModules?: number; error?: string }>;
  resetSetup: () => Promise<{ success: boolean; error?: string }>;
  testModuleConnection: (ipAddress: string, moduleType: 'environmental' | 'radar') => Promise<{
    success: boolean;
    connected?: boolean;
    moduleType?: string;
    error?: string;
  }>;
  
  // Event listeners (Main -> Renderer)
  onZoneRiskUpdated: (callback: (zoneId: string, risk: any) => void) => () => void;
  onSensorDataReceived: (callback: (moduleId: string, data: EnvironmentalData | RadarData) => void) => () => void;
  onPredictionGenerated: (callback: (prediction: RockfallPrediction) => void) => () => void;
  onConnectionStatusChanged: (callback: (moduleId: string, status: ConnectionStatus) => void) => () => void;
  onAlertTriggered: (callback: (alert: Alert) => void) => () => void;
  onAlertAcknowledged: (callback: (alertId: string) => void) => () => void;
  onHealthUpdate: (callback: (health: HealthCheckResult) => void) => () => void;
}

// Additional window.electron interface for error notifications
interface ElectronBridge {
  on: (channel: string, callback: (...args: any[]) => void) => void;
  off: (channel: string, callback: (...args: any[]) => void) => void;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
    electron: ElectronBridge;
  }
}
