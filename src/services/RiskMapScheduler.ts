/**
 * Risk Map Scheduler Service
 * 
 * Manages automatic risk map updates on a configurable schedule (default: 6 days).
 * Orchestrates the complete update workflow:
 * 1. Fetch new Sentinel data (simulated)
 * 2. Calculate FoS for all zones
 * 3. Store new risk map version
 * 4. Notify users
 */

import { DataService } from './DataService';
import { getZoneGridGenerator } from './ZoneGridGenerator';
import { getSentinelDataSimulator } from './SentinelDataSimulator';
import { getFactorOfSafetyService } from './FactorOfSafetyService';
import type { RiskMapData, RiskMapSchedule, MineArea } from '../shared/types';

/**
 * Update result
 */
export interface UpdateResult {
  success: boolean;
  riskMapId?: string;
  zonesUpdated: number;
  duration: number; // milliseconds
  errors: string[];
  warnings: string[];
}

/**
 * Notification callback
 */
export type NotificationCallback = (message: string, type: 'info' | 'success' | 'warning' | 'error') => void;

/**
 * Progress callback
 */
export type ProgressCallback = (stage: string, progress: number, total: number) => void;

export class RiskMapScheduler {
  private dataService: DataService;
  private timer: NodeJS.Timeout | null = null;
  private isRunning: boolean = false;
  private notificationCallback?: NotificationCallback;
  private progressCallback?: ProgressCallback;
  private mineArea?: MineArea;
  
  constructor() {
    this.dataService = DataService.getInstance();
  }
  
  /**
   * Start scheduled updates
   */
  start(intervalDays: number = 6, mineArea?: MineArea): void {
    if (this.isRunning) {
      console.warn('Scheduler is already running');
      return;
    }
    
    this.mineArea = mineArea;
    this.isRunning = true;
    
    // Get or create schedule configuration
    let schedule = this.dataService.getRiskMapSchedule();
    
    if (!schedule) {
      // Create default schedule
      const now = Date.now();
      const nextUpdate = now + (intervalDays * 24 * 60 * 60 * 1000);
      
      this.dataService.updateRiskMapSchedule({
        enabled: true,
        intervalDays,
        lastUpdate: null,
        nextUpdate: new Date(nextUpdate),
        autoBackup: true,
        notifyBeforeUpdate: true,
        notifyHoursBefore: 24
      });
      
      schedule = this.dataService.getRiskMapSchedule();
    } else {
      // Update interval if changed
      if (schedule.intervalDays !== intervalDays) {
        this.dataService.updateRiskMapSchedule({ intervalDays });
        schedule = this.dataService.getRiskMapSchedule();
      }
      
      // Enable if disabled
      if (schedule && !schedule.enabled) {
        this.dataService.updateRiskMapSchedule({ enabled: true });
        schedule = this.dataService.getRiskMapSchedule();
      }
    }
    
    // Schedule next check
    this.scheduleNextCheck();
    
    this.notify('Risk map scheduler started', 'info');
  }
  
  /**
   * Stop scheduled updates
   */
  stop(): void {
    if (!this.isRunning) {
      return;
    }
    
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    
    this.isRunning = false;
    
    // Update schedule
    this.dataService.updateRiskMapSchedule({ enabled: false });
    
    this.notify('Risk map scheduler stopped', 'info');
  }
  
  /**
   * Manually trigger update
   */
  async triggerUpdate(mineArea?: MineArea): Promise<UpdateResult> {
    const startTime = Date.now();
    const errors: string[] = [];
    const warnings: string[] = [];
    
    try {
      this.notify('Starting risk map update...', 'info');
      this.reportProgress('Initializing', 0, 100);
      
      // Use provided mine area or stored one
      const area = mineArea || this.mineArea;
      
      if (!area) {
        errors.push('Mine area not configured');
        return {
          success: false,
          zonesUpdated: 0,
          duration: Date.now() - startTime,
          errors,
          warnings
        };
      }
      
      // Step 1: Generate or get zones
      this.reportProgress('Generating zones', 10, 100);
      const gridGenerator = getZoneGridGenerator();
      const zones = await gridGenerator.generateGrid(area);
      
      if (zones.length === 0) {
        errors.push('No zones generated');
        return {
          success: false,
          zonesUpdated: 0,
          duration: Date.now() - startTime,
          errors,
          warnings
        };
      }
      
      // Step 2: Fetch new Sentinel data (simulated)
      this.reportProgress('Fetching satellite data', 30, 100);
      const simulator = getSentinelDataSimulator();
      const featuresMap = await simulator.simulateDataUpdate(zones);
      
      // Step 3: Calculate FoS for all zones
      this.reportProgress('Calculating Factor of Safety', 50, 100);
      const fosService = getFactorOfSafetyService();
      
      const zonesWithFeatures = zones.map(zone => ({
        zone,
        features: featuresMap.get(zone.id)!
      })).filter(item => item.features);
      
      const fosResults = await fosService.batchCalculateFoS(
        zonesWithFeatures,
        (completed, total) => {
          const progress = 50 + Math.floor((completed / total) * 30);
          this.reportProgress('Calculating Factor of Safety', progress, 100);
        }
      );
      
      // Step 4: Calculate statistics
      this.reportProgress('Calculating statistics', 80, 100);
      const stats = fosService.calculateStatistics(fosResults);
      
      // Step 5: Store new risk map version
      this.reportProgress('Storing risk map', 90, 100);
      const gridConfig = gridGenerator.calculateGridDimensions(area, 100);
      
      const riskMapId = this.dataService.createRiskMap({
        id: `risk_map_${Date.now()}`,
        timestamp: new Date(),
        modelVersion: 'RF_v2.1_simulated',
        dataSource: 'simulated',
        mineArea: area,
        gridConfig,
        statistics: {
          totalZones: stats.totalZones,
          criticalZones: stats.byRiskLevel.critical,
          highRiskZones: stats.byRiskLevel.high,
          mediumRiskZones: stats.byRiskLevel.medium,
          lowRiskZones: stats.byRiskLevel.low,
          safeZones: stats.byRiskLevel.safe,
          averageFoS: stats.averageFoS,
          minFoS: stats.minFoS,
          maxFoS: stats.maxFoS
        }
      });
      
      // Store FoS results separately
      this.dataService.storeFoSResults(riskMapId, fosResults);
      
      // Step 6: Update schedule
      const schedule = this.dataService.getRiskMapSchedule();
      if (schedule) {
        const nextUpdate = new Date(Date.now() + (schedule.intervalDays * 24 * 60 * 60 * 1000));
        this.dataService.updateRiskMapSchedule({
          lastUpdate: new Date(),
          nextUpdate
        });
      }
      
      // Step 7: Check for high-risk zones
      const highRiskZones = fosService.identifyHighRiskZones(fosResults);
      if (highRiskZones.length > 0) {
        warnings.push(`Found ${highRiskZones.length} high-risk zones requiring attention`);
        this.notify(`⚠️ ${highRiskZones.length} high-risk zones detected`, 'warning');
      }
      
      this.reportProgress('Complete', 100, 100);
      this.notify(`Risk map updated successfully (${fosResults.length} zones)`, 'success');
      
      return {
        success: true,
        riskMapId,
        zonesUpdated: fosResults.length,
        duration: Date.now() - startTime,
        errors,
        warnings
      };
    } catch (error) {
      errors.push(`Update failed: ${error}`);
      this.notify(`Risk map update failed: ${error}`, 'error');
      
      return {
        success: false,
        zonesUpdated: 0,
        duration: Date.now() - startTime,
        errors,
        warnings
      };
    }
  }
  
  /**
   * Get next scheduled update time
   */
  getNextUpdateTime(): Date | null {
    const schedule = this.dataService.getRiskMapSchedule();
    return schedule?.nextUpdate || null;
  }
  
  /**
   * Get last update time
   */
  getLastUpdateTime(): Date | null {
    const schedule = this.dataService.getRiskMapSchedule();
    return schedule?.lastUpdate || null;
  }
  
  /**
   * Check if update is due
   */
  isUpdateDue(): boolean {
    const schedule = this.dataService.getRiskMapSchedule();
    
    if (!schedule || !schedule.enabled) {
      return false;
    }
    
    if (!schedule.nextUpdate) {
      return true; // No next update set, so it's due
    }
    
    return Date.now() >= schedule.nextUpdate.getTime();
  }
  
  /**
   * Get time until next update (in milliseconds)
   */
  getTimeUntilNextUpdate(): number {
    const nextUpdate = this.getNextUpdateTime();
    
    if (!nextUpdate) {
      return 0;
    }
    
    const timeUntil = nextUpdate.getTime() - Date.now();
    return Math.max(0, timeUntil);
  }
  
  /**
   * Set notification callback
   */
  onNotification(callback: NotificationCallback): void {
    this.notificationCallback = callback;
  }
  
  /**
   * Set progress callback
   */
  onProgress(callback: ProgressCallback): void {
    this.progressCallback = callback;
  }
  
  /**
   * Set mine area
   */
  setMineArea(mineArea: MineArea): void {
    this.mineArea = mineArea;
  }
  
  /**
   * Get schedule configuration
   */
  getSchedule(): RiskMapSchedule | null {
    return this.dataService.getRiskMapSchedule();
  }
  
  /**
   * Update schedule configuration
   */
  updateSchedule(updates: Partial<Omit<RiskMapSchedule, 'id' | 'updatedAt'>>): void {
    this.dataService.updateRiskMapSchedule(updates);
    
    // Restart scheduler if running
    if (this.isRunning && updates.intervalDays) {
      this.stop();
      this.start(updates.intervalDays, this.mineArea);
    }
  }
  
  /**
   * Check if scheduler is running
   */
  isSchedulerRunning(): boolean {
    return this.isRunning;
  }
  
  /**
   * Schedule next check
   */
  private scheduleNextCheck(): void {
    if (this.timer) {
      clearTimeout(this.timer);
    }
    
    // Check every hour
    const checkInterval = 60 * 60 * 1000; // 1 hour
    
    this.timer = setTimeout(async () => {
      await this.checkAndUpdate();
      this.scheduleNextCheck(); // Schedule next check
    }, checkInterval);
  }
  
  /**
   * Check if update is due and trigger if needed
   */
  private async checkAndUpdate(): Promise<void> {
    const schedule = this.dataService.getRiskMapSchedule();
    
    if (!schedule || !schedule.enabled) {
      return;
    }
    
    // Check if we should notify before update
    if (schedule.notifyBeforeUpdate && schedule.nextUpdate) {
      const hoursUntilUpdate = (schedule.nextUpdate.getTime() - Date.now()) / (60 * 60 * 1000);
      
      if (hoursUntilUpdate > 0 && hoursUntilUpdate <= schedule.notifyHoursBefore) {
        this.notify(
          `Risk map update scheduled in ${Math.ceil(hoursUntilUpdate)} hours`,
          'info'
        );
      }
    }
    
    // Check if update is due
    if (this.isUpdateDue()) {
      this.notify('Automatic risk map update starting...', 'info');
      
      // Trigger update
      const result = await this.triggerUpdate();
      
      if (result.success) {
        this.notify(
          `Automatic update completed: ${result.zonesUpdated} zones updated in ${(result.duration / 1000).toFixed(1)}s`,
          'success'
        );
      } else {
        this.notify(
          `Automatic update failed: ${result.errors.join(', ')}`,
          'error'
        );
      }
    }
  }
  
  /**
   * Send notification
   */
  private notify(message: string, type: 'info' | 'success' | 'warning' | 'error'): void {
    if (this.notificationCallback) {
      this.notificationCallback(message, type);
    } else {
      console.log(`[RiskMapScheduler] ${type.toUpperCase()}: ${message}`);
    }
  }
  
  /**
   * Report progress
   */
  private reportProgress(stage: string, progress: number, total: number): void {
    if (this.progressCallback) {
      this.progressCallback(stage, progress, total);
    }
  }
}

// Singleton instance
let instance: RiskMapScheduler | null = null;

export function getRiskMapScheduler(): RiskMapScheduler {
  if (!instance) {
    instance = new RiskMapScheduler();
  }
  return instance;
}
