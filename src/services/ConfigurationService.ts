import fs from 'fs';
import path from 'path';
import { app } from 'electron';

// Configuration interfaces
export interface MineConfig {
  name: string;
  mapCenter: [number, number];
  zones: any[];
}

export interface HardwareConfig {
  pollingIntervals: {
    environmental: number;
    radar: number;
  };
  connectionTimeout: number;
  maxRetries: number;
}

export interface MLConfig {
  simulationMode: boolean;
  modelEndpoint: string;
  confidenceThreshold: number;
}

export interface AlertsConfig {
  enableSound: boolean;
  enableNotifications: boolean;
  criticalThresholds: {
    vibration: number;
    deformation: number;
    timeToEvent: number;
  };
}

export interface DatabaseConfig {
  path: string;
  backupInterval: number;
}

export interface SystemConfig {
  mine: MineConfig;
  hardware: HardwareConfig;
  ml: MLConfig;
  alerts: AlertsConfig;
  database: DatabaseConfig;
}

export interface AppConfiguration extends SystemConfig {
  setupCompleted: boolean;
  version: string;
  lastUpdated: string;
}

// Configuration validation errors
export class ConfigurationValidationError extends Error {
  constructor(message: string, public field: string) {
    super(message);
    this.name = 'ConfigurationValidationError';
  }
}

export class ConfigurationService {
  private configPath: string;
  private backupPath: string;
  private config: AppConfiguration | null = null;
  private readonly CURRENT_VERSION = '1.0.0';

  constructor() {
    const userDataPath = app.getPath('userData');
    this.configPath = path.join(userDataPath, 'config.json');
    this.backupPath = path.join(userDataPath, 'config.backup.json');
  }

  /**
   * Check if this is the first launch (setup not completed)
   */
  isFirstLaunch(): boolean {
    try {
      const config = this.loadConfig();
      return !config.setupCompleted;
    } catch (error) {
      // If config doesn't exist or can't be read, it's first launch
      return true;
    }
  }

  /**
   * Validate configuration object
   */
  private validateConfig(config: Partial<AppConfiguration>): void {
    // Validate mine config
    if (config.mine) {
      if (!config.mine.name || typeof config.mine.name !== 'string') {
        throw new ConfigurationValidationError('Mine name must be a non-empty string', 'mine.name');
      }
      if (!Array.isArray(config.mine.mapCenter) || config.mine.mapCenter.length !== 2) {
        throw new ConfigurationValidationError('Map center must be an array of [lat, lng]', 'mine.mapCenter');
      }
      if (typeof config.mine.mapCenter[0] !== 'number' || typeof config.mine.mapCenter[1] !== 'number') {
        throw new ConfigurationValidationError('Map center coordinates must be numbers', 'mine.mapCenter');
      }
    }

    // Validate hardware config
    if (config.hardware) {
      if (config.hardware.pollingIntervals) {
        if (config.hardware.pollingIntervals.environmental < 100 || config.hardware.pollingIntervals.environmental > 10000) {
          throw new ConfigurationValidationError('Environmental polling interval must be between 100-10000ms', 'hardware.pollingIntervals.environmental');
        }
        if (config.hardware.pollingIntervals.radar < 100 || config.hardware.pollingIntervals.radar > 10000) {
          throw new ConfigurationValidationError('Radar polling interval must be between 100-10000ms', 'hardware.pollingIntervals.radar');
        }
      }
      if (config.hardware.connectionTimeout !== undefined && (config.hardware.connectionTimeout < 1000 || config.hardware.connectionTimeout > 30000)) {
        throw new ConfigurationValidationError('Connection timeout must be between 1000-30000ms', 'hardware.connectionTimeout');
      }
      if (config.hardware.maxRetries !== undefined && (config.hardware.maxRetries < 1 || config.hardware.maxRetries > 10)) {
        throw new ConfigurationValidationError('Max retries must be between 1-10', 'hardware.maxRetries');
      }
    }

    // Validate ML config
    if (config.ml) {
      if (config.ml.confidenceThreshold !== undefined && (config.ml.confidenceThreshold < 0 || config.ml.confidenceThreshold > 1)) {
        throw new ConfigurationValidationError('Confidence threshold must be between 0-1', 'ml.confidenceThreshold');
      }
      if (config.ml.modelEndpoint && typeof config.ml.modelEndpoint !== 'string') {
        throw new ConfigurationValidationError('Model endpoint must be a string', 'ml.modelEndpoint');
      }
    }

    // Validate alerts config
    if (config.alerts?.criticalThresholds) {
      const thresholds = config.alerts.criticalThresholds;
      if (thresholds.vibration !== undefined && (thresholds.vibration < 0 || thresholds.vibration > 1000)) {
        throw new ConfigurationValidationError('Vibration threshold must be between 0-1000', 'alerts.criticalThresholds.vibration');
      }
      if (thresholds.deformation !== undefined && (thresholds.deformation < 0 || thresholds.deformation > 1000)) {
        throw new ConfigurationValidationError('Deformation threshold must be between 0-1000', 'alerts.criticalThresholds.deformation');
      }
      if (thresholds.timeToEvent !== undefined && (thresholds.timeToEvent < 1 || thresholds.timeToEvent > 168)) {
        throw new ConfigurationValidationError('Time to event threshold must be between 1-168 hours', 'alerts.criticalThresholds.timeToEvent');
      }
    }

    // Validate database config
    if (config.database) {
      if (config.database.path && typeof config.database.path !== 'string') {
        throw new ConfigurationValidationError('Database path must be a string', 'database.path');
      }
      if (config.database.backupInterval !== undefined && (config.database.backupInterval < 3600000 || config.database.backupInterval > 604800000)) {
        throw new ConfigurationValidationError('Backup interval must be between 1 hour and 7 days', 'database.backupInterval');
      }
    }
  }

  /**
   * Load configuration from file
   */
  loadConfig(): AppConfiguration {
    if (this.config) {
      return this.config;
    }

    try {
      if (fs.existsSync(this.configPath)) {
        const data = fs.readFileSync(this.configPath, 'utf-8');
        const loadedConfig = JSON.parse(data);
        
        // Perform migration if needed
        this.config = this.migrateConfig(loadedConfig);
        
        // Validate loaded configuration
        this.validateConfig(this.config);
        
        return this.config;
      }
    } catch (error) {
      console.error('Error loading configuration:', error);
      
      // Try to restore from backup
      if (fs.existsSync(this.backupPath)) {
        console.log('Attempting to restore from backup...');
        try {
          const backupData = fs.readFileSync(this.backupPath, 'utf-8');
          const restoredConfig: AppConfiguration = JSON.parse(backupData);
          this.config = restoredConfig;
          console.log('Configuration restored from backup');
          return this.config;
        } catch (backupError) {
          console.error('Failed to restore from backup:', backupError);
        }
      }
    }

    // Return default configuration
    return this.getDefaultConfig();
  }

  /**
   * Save configuration to file
   */
  saveConfig(config: Partial<AppConfiguration>): void {
    try {
      const currentConfig = this.loadConfig();
      
      // Deep merge configuration
      const updatedConfig: AppConfiguration = this.deepMerge(currentConfig, config);
      updatedConfig.lastUpdated = new Date().toISOString();
      updatedConfig.version = this.CURRENT_VERSION;

      // Validate before saving
      this.validateConfig(updatedConfig);

      // Create backup of current config before saving
      if (fs.existsSync(this.configPath)) {
        this.createBackup();
      }

      // Ensure directory exists
      const dir = path.dirname(this.configPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      // Write configuration
      fs.writeFileSync(
        this.configPath,
        JSON.stringify(updatedConfig, null, 2),
        'utf-8'
      );

      this.config = updatedConfig;
      console.log('Configuration saved successfully');
    } catch (error) {
      console.error('Error saving configuration:', error);
      throw error;
    }
  }

  /**
   * Deep merge two objects
   */
  private deepMerge(target: any, source: any): any {
    const output = { ...target };
    
    if (this.isObject(target) && this.isObject(source)) {
      Object.keys(source).forEach(key => {
        if (this.isObject(source[key])) {
          if (!(key in target)) {
            output[key] = source[key];
          } else {
            output[key] = this.deepMerge(target[key], source[key]);
          }
        } else {
          output[key] = source[key];
        }
      });
    }
    
    return output;
  }

  /**
   * Check if value is an object
   */
  private isObject(item: any): boolean {
    return item && typeof item === 'object' && !Array.isArray(item);
  }

  /**
   * Mark setup as completed
   */
  completeSetup(mineName: string, mapCenter: [number, number]): void {
    this.saveConfig({
      setupCompleted: true,
      mine: {
        name: mineName,
        mapCenter,
        zones: [],
      },
    });
  }

  /**
   * Update system configuration
   */
  updateSystemConfig(config: Partial<SystemConfig>): void {
    this.saveConfig(config);
  }

  /**
   * Get system configuration
   */
  getSystemConfig(): SystemConfig {
    const config = this.loadConfig();
    return {
      mine: config.mine,
      hardware: config.hardware,
      ml: config.ml,
      alerts: config.alerts,
      database: config.database,
    };
  }

  /**
   * Reset configuration (for testing or re-setup)
   */
  resetConfig(): void {
    try {
      if (fs.existsSync(this.configPath)) {
        fs.unlinkSync(this.configPath);
      }
      this.config = null;
      console.log('Configuration reset successfully');
    } catch (error) {
      console.error('Error resetting configuration:', error);
      throw error;
    }
  }

  /**
   * Get default configuration
   */
  private getDefaultConfig(): AppConfiguration {
    return {
      setupCompleted: false,
      version: this.CURRENT_VERSION,
      lastUpdated: new Date().toISOString(),
      mine: {
        name: 'Bingham Canyon Mine',
        mapCenter: [40.5233, -112.1508],
        zones: [],
      },
      hardware: {
        pollingIntervals: {
          environmental: 1000,
          radar: 500,
        },
        connectionTimeout: 5000,
        maxRetries: 3,
      },
      ml: {
        simulationMode: true,
        modelEndpoint: 'http://localhost:5000/predict',
        confidenceThreshold: 0.7,
      },
      alerts: {
        enableSound: true,
        enableNotifications: true,
        criticalThresholds: {
          vibration: 50,
          deformation: 10,
          timeToEvent: 24,
        },
      },
      database: {
        path: './data/rockfall.db',
        backupInterval: 86400000, // 24 hours
      },
    };
  }

  /**
   * Get configuration file path
   */
  getConfigPath(): string {
    return this.configPath;
  }

  /**
   * Create backup of current configuration
   */
  createBackup(): void {
    try {
      if (fs.existsSync(this.configPath)) {
        const data = fs.readFileSync(this.configPath, 'utf-8');
        fs.writeFileSync(this.backupPath, data, 'utf-8');
        console.log('Configuration backup created');
      }
    } catch (error) {
      console.error('Error creating backup:', error);
      throw error;
    }
  }

  /**
   * Restore configuration from backup
   */
  restoreFromBackup(): void {
    try {
      if (!fs.existsSync(this.backupPath)) {
        throw new Error('No backup file found');
      }

      const backupData = fs.readFileSync(this.backupPath, 'utf-8');
      const backupConfig = JSON.parse(backupData);

      // Validate backup configuration
      this.validateConfig(backupConfig);

      // Write backup to main config
      fs.writeFileSync(this.configPath, backupData, 'utf-8');
      this.config = backupConfig;

      console.log('Configuration restored from backup');
    } catch (error) {
      console.error('Error restoring from backup:', error);
      throw error;
    }
  }

  /**
   * Export configuration to file
   */
  exportConfigToFile(filePath: string): void {
    try {
      const config = this.loadConfig();
      const exportData = JSON.stringify(config, null, 2);
      fs.writeFileSync(filePath, exportData, 'utf-8');
      console.log('Configuration exported to:', filePath);
    } catch (error) {
      console.error('Error exporting configuration:', error);
      throw error;
    }
  }

  /**
   * Import configuration from file
   */
  importConfigFromFile(filePath: string): void {
    try {
      if (!fs.existsSync(filePath)) {
        throw new Error('Import file not found');
      }

      const importData = fs.readFileSync(filePath, 'utf-8');
      const importedConfig = JSON.parse(importData);

      // Validate imported configuration
      this.validateConfig(importedConfig);

      // Save imported configuration
      this.saveConfig(importedConfig);

      console.log('Configuration imported from:', filePath);
    } catch (error) {
      console.error('Error importing configuration:', error);
      throw error;
    }
  }

  /**
   * Export configuration as JSON string
   */
  exportConfig(): string {
    const config = this.loadConfig();
    return JSON.stringify(config, null, 2);
  }

  /**
   * Import configuration from JSON string
   */
  importConfig(configJson: string): void {
    try {
      const config = JSON.parse(configJson);
      
      // Validate imported configuration
      this.validateConfig(config);
      
      this.saveConfig(config);
    } catch (error) {
      console.error('Error importing configuration:', error);
      if (error instanceof ConfigurationValidationError) {
        throw error;
      }
      throw new Error('Invalid configuration format');
    }
  }

  /**
   * Migrate configuration from older versions
   */
  private migrateConfig(config: any): AppConfiguration {
    const version = config.version || '0.0.0';

    // If already current version, return as-is
    if (version === this.CURRENT_VERSION) {
      return config;
    }

    console.log(`Migrating configuration from version ${version} to ${this.CURRENT_VERSION}`);

    // Migration from pre-1.0.0 (legacy format)
    if (!config.mine && config.mineName) {
      config.mine = {
        name: config.mineName,
        mapCenter: config.mapCenter || [40.5233, -112.1508],
        zones: [],
      };
      delete config.mineName;
      delete config.mapCenter;
    }

    // Ensure all required fields exist
    const defaultConfig = this.getDefaultConfig();
    const migratedConfig: AppConfiguration = this.deepMerge(defaultConfig, config);
    migratedConfig.version = this.CURRENT_VERSION;
    migratedConfig.lastUpdated = new Date().toISOString();

    // Save migrated configuration
    try {
      fs.writeFileSync(
        this.configPath,
        JSON.stringify(migratedConfig, null, 2),
        'utf-8'
      );
      console.log('Configuration migration completed');
    } catch (error) {
      console.error('Error saving migrated configuration:', error);
    }

    return migratedConfig;
  }

  /**
   * Get backup file path
   */
  getBackupPath(): string {
    return this.backupPath;
  }

  /**
   * Check if backup exists
   */
  hasBackup(): boolean {
    return fs.existsSync(this.backupPath);
  }
}

// Singleton instance
let configServiceInstance: ConfigurationService | null = null;

export function getConfigurationService(): ConfigurationService {
  if (!configServiceInstance) {
    configServiceInstance = new ConfigurationService();
  }
  return configServiceInstance;
}
