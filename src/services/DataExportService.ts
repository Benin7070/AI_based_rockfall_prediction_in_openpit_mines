/**
 * DataExportService - Handles data export, archival, and storage management
 */

import * as fs from 'fs';
import * as path from 'path';
import { DataService } from './DataService';
import type {
  EnvironmentalReading,
  RadarReading,
  RockfallPrediction,
  SystemLog,
  SensorDeployment
} from '../shared/types';

export interface ExportOptions {
  type: 'environmental' | 'radar' | 'predictions' | 'logs' | 'all';
  format: 'csv' | 'json';
  dateRange?: { start: Date; end: Date };
  zoneId?: string;
  deploymentId?: string;
  outputPath?: string;
}

export interface StorageInfo {
  totalSpace: number;
  usedSpace: number;
  freeSpace: number;
  usagePercent: number;
  databaseSize: number;
}

export interface ArchivalOptions {
  olderThanDays: number;
  types: ('environmental' | 'radar' | 'logs')[];
  deleteAfterArchive: boolean;
}

export class DataExportService {
  private dataService: DataService;
  private exportDir: string;
  private archiveDir: string;

  constructor(dataService: DataService, exportDir: string = './exports', archiveDir: string = './archives') {
    this.dataService = dataService;
    this.exportDir = path.resolve(exportDir);
    this.archiveDir = path.resolve(archiveDir);

    // Ensure directories exist
    this.ensureDirectories();
  }

  /**
   * Ensure export and archive directories exist
   */
  private ensureDirectories(): void {
    if (!fs.existsSync(this.exportDir)) {
      fs.mkdirSync(this.exportDir, { recursive: true });
    }
    if (!fs.existsSync(this.archiveDir)) {
      fs.mkdirSync(this.archiveDir, { recursive: true });
    }
  }

  /**
   * Export data to file
   */
  async exportData(options: ExportOptions): Promise<{ success: boolean; path?: string; error?: string }> {
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `export-${options.type}-${timestamp}.${options.format}`;
      const outputPath = options.outputPath || path.join(this.exportDir, filename);

      // Collect data based on options
      const data = await this.collectData(options);

      // Export based on format
      if (options.format === 'json') {
        await this.exportJSON(outputPath, data);
      } else if (options.format === 'csv') {
        await this.exportCSV(outputPath, data, options.type);
      }

      // Log export
      this.dataService.createLog({
        level: 'info',
        module: 'DataExportService',
        message: `Data exported successfully: ${options.type}`,
        details: { type: options.type, format: options.format, path: outputPath }
      });

      return { success: true, path: outputPath };
    } catch (error) {
      this.dataService.createLog({
        level: 'error',
        module: 'DataExportService',
        message: 'Failed to export data',
        details: { error: (error as Error).message, options }
      });
      return { success: false, error: (error as Error).message };
    }
  }

  /**
   * Collect data based on export options
   */
  private async collectData(options: ExportOptions): Promise<any> {
    const data: any = {
      exportDate: new Date().toISOString(),
      options: {
        type: options.type,
        dateRange: options.dateRange,
        zoneId: options.zoneId,
        deploymentId: options.deploymentId
      }
    };

    if (options.type === 'environmental' || options.type === 'all') {
      data.environmental = await this.collectEnvironmentalData(options);
    }

    if (options.type === 'radar' || options.type === 'all') {
      data.radar = await this.collectRadarData(options);
    }

    if (options.type === 'predictions' || options.type === 'all') {
      data.predictions = await this.collectPredictions(options);
    }

    if (options.type === 'logs' || options.type === 'all') {
      data.logs = await this.collectLogs(options);
    }

    return data;
  }

  /**
   * Collect environmental data
   */
  private async collectEnvironmentalData(options: ExportOptions): Promise<any[]> {
    let deployments: SensorDeployment[];

    if (options.deploymentId) {
      const deployment = this.dataService.getSensorDeployment(options.deploymentId);
      deployments = deployment ? [deployment] : [];
    } else if (options.zoneId) {
      deployments = this.dataService.getSensorDeploymentsByZone(options.zoneId)
        .filter(d => d.moduleType === 'environmental');
    } else {
      deployments = this.dataService.getAllSensorDeployments()
        .filter(d => d.moduleType === 'environmental');
    }

    return deployments.map(deployment => {
      let readings = this.dataService.getEnvironmentalReadings(deployment.id, 10000);

      // Filter by date range if specified
      if (options.dateRange) {
        readings = readings.filter(r => 
          r.timestamp >= options.dateRange!.start && 
          r.timestamp <= options.dateRange!.end
        );
      }

      return {
        deployment: {
          id: deployment.id,
          zoneId: deployment.zoneId,
          ipAddress: deployment.ipAddress,
          deployedAt: deployment.deployedAt,
          status: deployment.status
        },
        readings
      };
    });
  }

  /**
   * Collect radar data
   */
  private async collectRadarData(options: ExportOptions): Promise<any[]> {
    let deployments: SensorDeployment[];

    if (options.deploymentId) {
      const deployment = this.dataService.getSensorDeployment(options.deploymentId);
      deployments = deployment ? [deployment] : [];
    } else if (options.zoneId) {
      deployments = this.dataService.getSensorDeploymentsByZone(options.zoneId)
        .filter(d => d.moduleType === 'radar');
    } else {
      deployments = this.dataService.getAllSensorDeployments()
        .filter(d => d.moduleType === 'radar');
    }

    return deployments.map(deployment => {
      let readings = this.dataService.getRadarReadings(deployment.id, 10000);

      // Filter by date range if specified
      if (options.dateRange) {
        readings = readings.filter(r => 
          r.timestamp >= options.dateRange!.start && 
          r.timestamp <= options.dateRange!.end
        );
      }

      return {
        deployment: {
          id: deployment.id,
          zoneId: deployment.zoneId,
          ipAddress: deployment.ipAddress,
          deployedAt: deployment.deployedAt,
          status: deployment.status
        },
        readings
      };
    });
  }

  /**
   * Collect predictions
   */
  private async collectPredictions(options: ExportOptions): Promise<RockfallPrediction[]> {
    let predictions: RockfallPrediction[];

    if (options.zoneId) {
      predictions = this.dataService.getPredictionsByZone(options.zoneId, 1000);
    } else {
      predictions = this.dataService.getAllPredictions(1000);
    }

    // Filter by date range if specified
    if (options.dateRange) {
      predictions = predictions.filter(p => 
        p.createdAt >= options.dateRange!.start && 
        p.createdAt <= options.dateRange!.end
      );
    }

    return predictions;
  }

  /**
   * Collect system logs
   */
  private async collectLogs(options: ExportOptions): Promise<SystemLog[]> {
    let logs = this.dataService.getLogs(undefined, 10000);

    // Filter by date range if specified
    if (options.dateRange) {
      logs = logs.filter(l => 
        l.timestamp >= options.dateRange!.start && 
        l.timestamp <= options.dateRange!.end
      );
    }

    return logs;
  }

  /**
   * Export data as JSON
   */
  private async exportJSON(outputPath: string, data: any): Promise<void> {
    const json = JSON.stringify(data, null, 2);
    fs.writeFileSync(outputPath, json, 'utf-8');
  }

  /**
   * Export data as CSV
   */
  private async exportCSV(outputPath: string, data: any, type: string): Promise<void> {
    let csv = '';

    if (type === 'environmental' && data.environmental) {
      csv += this.environmentalToCSV(data.environmental);
    } else if (type === 'radar' && data.radar) {
      csv += this.radarToCSV(data.radar);
    } else if (type === 'predictions' && data.predictions) {
      csv += this.predictionsToCSV(data.predictions);
    } else if (type === 'logs' && data.logs) {
      csv += this.logsToCSV(data.logs);
    } else if (type === 'all') {
      if (data.environmental) csv += this.environmentalToCSV(data.environmental) + '\n\n';
      if (data.radar) csv += this.radarToCSV(data.radar) + '\n\n';
      if (data.predictions) csv += this.predictionsToCSV(data.predictions) + '\n\n';
      if (data.logs) csv += this.logsToCSV(data.logs);
    }

    fs.writeFileSync(outputPath, csv, 'utf-8');
  }

  /**
   * Convert environmental data to CSV
   */
  private environmentalToCSV(data: any[]): string {
    let csv = 'Environmental Sensor Data\n';
    csv += 'Deployment ID,Zone ID,Timestamp,Temp BMP (°C),Temp MPU (°C),Pressure (hPa),Soil Moisture,Accel X,Accel Y,Accel Z,Gyro X,Gyro Y,Gyro Z,WiFi RSSI\n';

    data.forEach(item => {
      item.readings.forEach((r: EnvironmentalReading) => {
        csv += `${item.deployment.id},${item.deployment.zoneId},${r.timestamp.toISOString()},${r.temperatureBmp},${r.temperatureMpu},${r.pressure},${r.soilMoisture},${r.accelX},${r.accelY},${r.accelZ},${r.gyroX},${r.gyroY},${r.gyroZ},${r.wifiRssi}\n`;
      });
    });

    return csv;
  }

  /**
   * Convert radar data to CSV
   */
  private radarToCSV(data: any[]): string {
    let csv = 'Radar Sensor Data\n';
    csv += 'Deployment ID,Zone ID,Timestamp,Angle (°),Distance (cm),Rain Percent (%),Rain Status\n';

    data.forEach(item => {
      item.readings.forEach((r: RadarReading) => {
        csv += `${item.deployment.id},${item.deployment.zoneId},${r.timestamp.toISOString()},${r.angle},${r.distance || 'N/A'},${r.rainPercent},${r.rainStatus}\n`;
      });
    });

    return csv;
  }

  /**
   * Convert predictions to CSV
   */
  private predictionsToCSV(predictions: RockfallPrediction[]): string {
    let csv = 'Rockfall Predictions\n';
    csv += 'ID,Zone ID,Predicted Date,Confidence Lower,Confidence Upper,Risk Level,Confidence,Model Version,Created At\n';

    predictions.forEach(p => {
      csv += `${p.id},${p.zoneId},${p.predictedDate.toISOString()},${p.confidenceInterval.lower.toISOString()},${p.confidenceInterval.upper.toISOString()},${p.riskLevel},${p.confidence},${p.modelVersion},${p.createdAt.toISOString()}\n`;
    });

    return csv;
  }

  /**
   * Convert logs to CSV
   */
  private logsToCSV(logs: SystemLog[]): string {
    let csv = 'System Logs\n';
    csv += 'ID,Timestamp,Level,Module,Message\n';

    logs.forEach(l => {
      const message = l.message.replace(/,/g, ';').replace(/\n/g, ' ');
      csv += `${l.id},${l.timestamp.toISOString()},${l.level},${l.module},${message}\n`;
    });

    return csv;
  }

  /**
   * Archive old data
   */
  async archiveData(options: ArchivalOptions): Promise<{ success: boolean; archived: number; error?: string }> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - options.olderThanDays);

      let totalArchived = 0;

      // Archive each data type
      for (const type of options.types) {
        const archiveResult = await this.archiveDataType(type, cutoffDate, options.deleteAfterArchive);
        totalArchived += archiveResult.count;
      }

      this.dataService.createLog({
        level: 'info',
        module: 'DataExportService',
        message: `Data archival completed`,
        details: { archived: totalArchived, cutoffDate, options }
      });

      return { success: true, archived: totalArchived };
    } catch (error) {
      this.dataService.createLog({
        level: 'error',
        module: 'DataExportService',
        message: 'Failed to archive data',
        details: { error: (error as Error).message, options }
      });
      return { success: false, archived: 0, error: (error as Error).message };
    }
  }

  /**
   * Archive specific data type
   */
  private async archiveDataType(
    type: 'environmental' | 'radar' | 'logs',
    cutoffDate: Date,
    deleteAfter: boolean
  ): Promise<{ count: number }> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const archivePath = path.join(this.archiveDir, `archive-${type}-${timestamp}.json`);

    // Export data to archive
    const exportResult = await this.exportData({
      type,
      format: 'json',
      dateRange: { start: new Date(0), end: cutoffDate },
      outputPath: archivePath
    });

    if (!exportResult.success) {
      throw new Error(`Failed to export ${type} data for archival`);
    }

    let deletedCount = 0;

    // Delete old data if requested
    if (deleteAfter) {
      if (type === 'environmental') {
        deletedCount = this.dataService.deleteOldEnvironmentalReadings(cutoffDate);
      } else if (type === 'radar') {
        deletedCount = this.dataService.deleteOldRadarReadings(cutoffDate);
      } else if (type === 'logs') {
        deletedCount = this.dataService.deleteOldLogs(cutoffDate);
      }
    }

    return { count: deletedCount };
  }

  /**
   * Get storage information
   */
  getStorageInfo(databasePath: string): StorageInfo {
    try {
      // Get database file size
      const dbStats = fs.statSync(databasePath);
      const databaseSize = dbStats.size;

      // Get disk space info (platform-specific)
      const diskPath = path.parse(databasePath).root;
      
      // Note: This is a simplified version. In production, use a library like 'diskusage'
      // For now, we'll return estimated values
      const totalSpace = 1000 * 1024 * 1024 * 1024; // 1TB estimate
      const usedSpace = databaseSize;
      const freeSpace = totalSpace - usedSpace;
      const usagePercent = (usedSpace / totalSpace) * 100;

      return {
        totalSpace,
        usedSpace,
        freeSpace,
        usagePercent,
        databaseSize
      };
    } catch (error) {
      this.dataService.createLog({
        level: 'error',
        module: 'DataExportService',
        message: 'Failed to get storage info',
        details: { error: (error as Error).message }
      });

      return {
        totalSpace: 0,
        usedSpace: 0,
        freeSpace: 0,
        usagePercent: 0,
        databaseSize: 0
      };
    }
  }

  /**
   * Clean up old export files
   */
  cleanupExports(olderThanDays: number): number {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

      let deletedCount = 0;
      const files = fs.readdirSync(this.exportDir);

      files.forEach(file => {
        const filePath = path.join(this.exportDir, file);
        const stats = fs.statSync(filePath);

        if (stats.mtime < cutoffDate) {
          fs.unlinkSync(filePath);
          deletedCount++;
        }
      });

      this.dataService.createLog({
        level: 'info',
        module: 'DataExportService',
        message: `Cleaned up ${deletedCount} old export files`,
        details: { deletedCount, olderThanDays }
      });

      return deletedCount;
    } catch (error) {
      this.dataService.createLog({
        level: 'error',
        module: 'DataExportService',
        message: 'Failed to cleanup exports',
        details: { error: (error as Error).message }
      });
      return 0;
    }
  }

  /**
   * Get list of available exports
   */
  listExports(): Array<{ name: string; size: number; created: Date }> {
    try {
      const files = fs.readdirSync(this.exportDir);
      
      return files.map(file => {
        const filePath = path.join(this.exportDir, file);
        const stats = fs.statSync(filePath);
        
        return {
          name: file,
          size: stats.size,
          created: stats.birthtime
        };
      }).sort((a, b) => b.created.getTime() - a.created.getTime());
    } catch (error) {
      this.dataService.createLog({
        level: 'error',
        module: 'DataExportService',
        message: 'Failed to list exports',
        details: { error: (error as Error).message }
      });
      return [];
    }
  }

  /**
   * Get list of available archives
   */
  listArchives(): Array<{ name: string; size: number; created: Date }> {
    try {
      const files = fs.readdirSync(this.archiveDir);
      
      return files.map(file => {
        const filePath = path.join(this.archiveDir, file);
        const stats = fs.statSync(filePath);
        
        return {
          name: file,
          size: stats.size,
          created: stats.birthtime
        };
      }).sort((a, b) => b.created.getTime() - a.created.getTime());
    } catch (error) {
      this.dataService.createLog({
        level: 'error',
        module: 'DataExportService',
        message: 'Failed to list archives',
        details: { error: (error as Error).message }
      });
      return [];
    }
  }
}
