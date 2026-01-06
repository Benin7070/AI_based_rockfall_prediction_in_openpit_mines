/**
 * ArchivalScheduler - Manages scheduled data archival tasks
 */

// import * as cron from 'node-cron';
import { DataExportService } from './DataExportService';
import { DataService } from './DataService';

// Mock node-cron for development
const cron = {
  schedule: (pattern: string, callback: () => void) => {
    console.log('[CRON] Scheduled:', pattern);
    return { destroy: () => {} };
  },
  validate: (pattern: string) => true
};

export interface ArchivalScheduleConfig {
  enabled: boolean;
  schedule: string; // Cron expression
  retentionDays: number; // Keep data for this many days
  types: ('environmental' | 'radar' | 'logs')[];
  deleteAfterArchive: boolean;
}

export class ArchivalScheduler {
  private dataService: DataService;
  private exportService: DataExportService;
  private config: ArchivalScheduleConfig;
  private task: any | null = null;

  constructor(
    dataService: DataService,
    exportService: DataExportService,
    config: ArchivalScheduleConfig
  ) {
    this.dataService = dataService;
    this.exportService = exportService;
    this.config = config;
  }

  /**
   * Start the archival scheduler
   */
  start(): void {
    if (!this.config.enabled) {
      this.dataService.createLog({
        level: 'info',
        module: 'ArchivalScheduler',
        message: 'Archival scheduler is disabled',
        details: { config: this.config }
      });
      return;
    }

    if (this.task) {
      this.dataService.createLog({
        level: 'warning',
        module: 'ArchivalScheduler',
        message: 'Archival scheduler already running',
        details: {}
      });
      return;
    }

    try {
      this.task = cron.schedule(this.config.schedule, async () => {
        await this.runArchival();
      });

      this.dataService.createLog({
        level: 'info',
        module: 'ArchivalScheduler',
        message: 'Archival scheduler started',
        details: { schedule: this.config.schedule, retentionDays: this.config.retentionDays }
      });
    } catch (error) {
      this.dataService.createLog({
        level: 'error',
        module: 'ArchivalScheduler',
        message: 'Failed to start archival scheduler',
        details: { error: (error as Error).message }
      });
    }
  }

  /**
   * Stop the archival scheduler
   */
  stop(): void {
    if (this.task) {
      this.task.stop();
      this.task = null;

      this.dataService.createLog({
        level: 'info',
        module: 'ArchivalScheduler',
        message: 'Archival scheduler stopped',
        details: {}
      });
    }
  }

  /**
   * Run archival task
   */
  private async runArchival(): Promise<void> {
    this.dataService.createLog({
      level: 'info',
      module: 'ArchivalScheduler',
      message: 'Starting scheduled archival',
      details: { retentionDays: this.config.retentionDays, types: this.config.types }
    });

    try {
      const result = await this.exportService.archiveData({
        olderThanDays: this.config.retentionDays,
        types: this.config.types,
        deleteAfterArchive: this.config.deleteAfterArchive
      });

      if (result.success) {
        this.dataService.createLog({
          level: 'info',
          module: 'ArchivalScheduler',
          message: 'Scheduled archival completed successfully',
          details: { archived: result.archived }
        });
      } else {
        this.dataService.createLog({
          level: 'error',
          module: 'ArchivalScheduler',
          message: 'Scheduled archival failed',
          details: { error: result.error }
        });
      }
    } catch (error) {
      this.dataService.createLog({
        level: 'error',
        module: 'ArchivalScheduler',
        message: 'Error during scheduled archival',
        details: { error: (error as Error).message }
      });
    }
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<ArchivalScheduleConfig>): void {
    const wasEnabled = this.config.enabled;
    this.config = { ...this.config, ...config };

    // Restart if schedule changed
    if (wasEnabled && this.config.enabled && config.schedule) {
      this.stop();
      this.start();
    } else if (!wasEnabled && this.config.enabled) {
      this.start();
    } else if (wasEnabled && !this.config.enabled) {
      this.stop();
    }

    this.dataService.createLog({
      level: 'info',
      module: 'ArchivalScheduler',
      message: 'Configuration updated',
      details: { config: this.config }
    });
  }

  /**
   * Get current configuration
   */
  getConfig(): ArchivalScheduleConfig {
    return { ...this.config };
  }

  /**
   * Check if scheduler is running
   */
  isRunning(): boolean {
    return this.task !== null;
  }

  /**
   * Manually trigger archival
   */
  async triggerArchival(): Promise<void> {
    this.dataService.createLog({
      level: 'info',
      module: 'ArchivalScheduler',
      message: 'Manual archival triggered',
      details: {}
    });

    await this.runArchival();
  }
}
