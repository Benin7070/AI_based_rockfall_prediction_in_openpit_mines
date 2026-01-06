/**
 * HealthMonitorService - System health monitoring and diagnostics
 * Monitors module connectivity, WiFi signal strength, and system resources
 */

import { EventEmitter } from 'events';
import * as os from 'os';
import { DataService } from './DataService';
import { HardwareService } from './HardwareService';

export interface ModuleHealth {
  moduleId: string;
  moduleType: 'environmental' | 'radar';
  ipAddress: string;
  zoneId: string;
  connected: boolean;
  lastSeen: Date;
  latency: number;
  wifiRssi: number;
  uptime: number;
  errorCount: number;
  status: 'healthy' | 'degraded' | 'critical' | 'offline';
  issues: string[];
}

export interface SystemResources {
  cpu: {
    usage: number; // percentage
    cores: number;
    model: string;
  };
  memory: {
    total: number; // bytes
    used: number; // bytes
    free: number; // bytes
    usagePercent: number;
  };
  network: {
    activeConnections: number;
    bytesReceived: number;
    bytesSent: number;
  };
  uptime: number; // seconds
}

export interface HealthCheckResult {
  timestamp: Date;
  overallStatus: 'healthy' | 'degraded' | 'critical';
  modules: ModuleHealth[];
  systemResources: SystemResources;
  issues: HealthIssue[];
}

export interface HealthIssue {
  severity: 'info' | 'warning' | 'critical';
  module: string;
  message: string;
  timestamp: Date;
}

export interface HealthMonitorConfig {
  checkInterval?: number; // milliseconds
  wifiThresholds?: {
    good: number; // dBm
    fair: number; // dBm
    poor: number; // dBm
  };
  resourceThresholds?: {
    cpuWarning: number; // percentage
    cpuCritical: number; // percentage
    memoryWarning: number; // percentage
    memoryCritical: number; // percentage
  };
  reconnectOnFailure?: boolean;
}

export class HealthMonitorService extends EventEmitter {
  private dataService: DataService;
  private hardwareService: HardwareService;
  private monitorTimer?: NodeJS.Timeout;
  
  private config: Required<HealthMonitorConfig> = {
    checkInterval: 5000, // 5 seconds
    wifiThresholds: {
      good: -50,
      fair: -70,
      poor: -80
    },
    resourceThresholds: {
      cpuWarning: 70,
      cpuCritical: 90,
      memoryWarning: 80,
      memoryCritical: 95
    },
    reconnectOnFailure: true
  };

  constructor(
    dataService: DataService,
    hardwareService: HardwareService,
    config?: HealthMonitorConfig
  ) {
    super();
    this.dataService = dataService;
    this.hardwareService = hardwareService;
    
    if (config) {
      this.config = { ...this.config, ...config };
    }
  }

  /**
   * Start health monitoring
   */
  start(): void {
    if (this.monitorTimer) {
      return; // Already running
    }

    this.dataService.createLog({
      level: 'info',
      module: 'HealthMonitorService',
      message: 'Health monitoring started',
      details: { checkInterval: this.config.checkInterval }
    });

    // Perform initial check
    this.performHealthCheck();

    // Schedule periodic checks
    this.monitorTimer = setInterval(() => {
      this.performHealthCheck();
    }, this.config.checkInterval);
  }

  /**
   * Stop health monitoring
   */
  stop(): void {
    if (this.monitorTimer) {
      clearInterval(this.monitorTimer);
      this.monitorTimer = undefined;

      this.dataService.createLog({
        level: 'info',
        module: 'HealthMonitorService',
        message: 'Health monitoring stopped'
      });
    }
  }

  /**
   * Perform comprehensive health check
   */
  async performHealthCheck(): Promise<HealthCheckResult> {
    const timestamp = new Date();
    const modules = await this.checkModuleHealth();
    const systemResources = this.getSystemResources();
    const issues = this.identifyIssues(modules, systemResources);

    const overallStatus = this.determineOverallStatus(modules, systemResources);

    const result: HealthCheckResult = {
      timestamp,
      overallStatus,
      modules,
      systemResources,
      issues
    };

    // Emit health check event
    this.emit('health-check', result);

    // Log critical issues
    const criticalIssues = issues.filter(i => i.severity === 'critical');
    if (criticalIssues.length > 0) {
      this.dataService.createLog({
        level: 'error',
        module: 'HealthMonitorService',
        message: `Health check found ${criticalIssues.length} critical issue(s)`,
        details: { issues: criticalIssues }
      });
    }

    // Attempt reconnection for failed modules if enabled
    if (this.config.reconnectOnFailure) {
      await this.attemptReconnections(modules);
    }

    return result;
  }

  /**
   * Check health of all connected modules
   */
  private async checkModuleHealth(): Promise<ModuleHealth[]> {
    const connections = this.hardwareService.getAllConnections();
    const moduleHealthList: ModuleHealth[] = [];

    for (const connection of connections) {
      const status = this.hardwareService.getConnectionStatus(connection.id);
      if (!status) continue;

      const issues: string[] = [];
      let healthStatus: 'healthy' | 'degraded' | 'critical' | 'offline' = 'healthy';

      // Check connection status
      if (!status.connected) {
        healthStatus = 'offline';
        issues.push('Module is offline');
      } else {
        // Check latency
        if (status.latency > 2000) {
          healthStatus = 'critical';
          issues.push(`High latency: ${status.latency}ms`);
        } else if (status.latency > 1000) {
          healthStatus = 'degraded';
          issues.push(`Elevated latency: ${status.latency}ms`);
        }

        // Check error count
        if (status.errorCount > 5) {
          healthStatus = 'critical';
          issues.push(`High error count: ${status.errorCount}`);
        } else if (status.errorCount > 2) {
          if (healthStatus === 'healthy') healthStatus = 'degraded';
          issues.push(`Elevated error count: ${status.errorCount}`);
        }

        // Check WiFi signal strength
        const wifiRssi = this.getModuleWifiRssi(connection);
        if (wifiRssi !== null) {
          if (wifiRssi < this.config.wifiThresholds.poor) {
            healthStatus = 'critical';
            issues.push(`Poor WiFi signal: ${wifiRssi} dBm`);
          } else if (wifiRssi < this.config.wifiThresholds.fair) {
            if (healthStatus === 'healthy') healthStatus = 'degraded';
            issues.push(`Fair WiFi signal: ${wifiRssi} dBm`);
          }
        }

        // Check last seen time
        const timeSinceLastSeen = Date.now() - status.lastSeen.getTime();
        if (timeSinceLastSeen > 30000) { // 30 seconds
          healthStatus = 'critical';
          issues.push(`No data received for ${Math.round(timeSinceLastSeen / 1000)}s`);
        } else if (timeSinceLastSeen > 10000) { // 10 seconds
          if (healthStatus === 'healthy') healthStatus = 'degraded';
          issues.push(`Delayed data: ${Math.round(timeSinceLastSeen / 1000)}s`);
        }
      }

      const moduleHealth: ModuleHealth = {
        moduleId: connection.id,
        moduleType: connection.type,
        ipAddress: connection.ipAddress,
        zoneId: connection.zoneId,
        connected: status.connected,
        lastSeen: status.lastSeen,
        latency: status.latency,
        wifiRssi: this.getModuleWifiRssi(connection) || 0,
        uptime: this.getModuleUptime(connection),
        errorCount: status.errorCount,
        status: healthStatus,
        issues
      };

      moduleHealthList.push(moduleHealth);
    }

    return moduleHealthList;
  }

  /**
   * Get WiFi RSSI from module's last data
   */
  private getModuleWifiRssi(connection: any): number | null {
    if (connection.lastData && 'wifi_rssi' in connection.lastData) {
      return connection.lastData.wifi_rssi;
    }
    return null;
  }

  /**
   * Get module uptime from last data
   */
  private getModuleUptime(connection: any): number {
    if (connection.lastData && 'uptime' in connection.lastData) {
      return connection.lastData.uptime;
    }
    return 0;
  }

  /**
   * Get system resource usage
   */
  private getSystemResources(): SystemResources {
    const cpus = os.cpus();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;

    // Calculate CPU usage (average across all cores)
    let totalIdle = 0;
    let totalTick = 0;
    
    cpus.forEach(cpu => {
      for (const type in cpu.times) {
        totalTick += cpu.times[type as keyof typeof cpu.times];
      }
      totalIdle += cpu.times.idle;
    });

    const cpuUsage = 100 - (100 * totalIdle / totalTick);

    // Get network stats (simplified - would need platform-specific implementation for accurate data)
    const networkInterfaces = os.networkInterfaces();
    const activeConnections = Object.keys(networkInterfaces).length;

    return {
      cpu: {
        usage: Math.round(cpuUsage * 100) / 100,
        cores: cpus.length,
        model: cpus[0]?.model || 'Unknown'
      },
      memory: {
        total: totalMem,
        used: usedMem,
        free: freeMem,
        usagePercent: Math.round((usedMem / totalMem) * 100 * 100) / 100
      },
      network: {
        activeConnections,
        bytesReceived: 0, // Would need platform-specific implementation
        bytesSent: 0 // Would need platform-specific implementation
      },
      uptime: os.uptime()
    };
  }

  /**
   * Identify health issues
   */
  private identifyIssues(
    modules: ModuleHealth[],
    resources: SystemResources
  ): HealthIssue[] {
    const issues: HealthIssue[] = [];
    const timestamp = new Date();

    // Check module issues
    modules.forEach(module => {
      module.issues.forEach(issue => {
        let severity: 'info' | 'warning' | 'critical' = 'warning';
        
        if (module.status === 'critical' || module.status === 'offline') {
          severity = 'critical';
        } else if (module.status === 'degraded') {
          severity = 'warning';
        }

        issues.push({
          severity,
          module: `Module ${module.moduleId}`,
          message: issue,
          timestamp
        });
      });
    });

    // Check CPU usage
    if (resources.cpu.usage >= this.config.resourceThresholds.cpuCritical) {
      issues.push({
        severity: 'critical',
        module: 'System',
        message: `Critical CPU usage: ${resources.cpu.usage.toFixed(1)}%`,
        timestamp
      });
    } else if (resources.cpu.usage >= this.config.resourceThresholds.cpuWarning) {
      issues.push({
        severity: 'warning',
        module: 'System',
        message: `High CPU usage: ${resources.cpu.usage.toFixed(1)}%`,
        timestamp
      });
    }

    // Check memory usage
    if (resources.memory.usagePercent >= this.config.resourceThresholds.memoryCritical) {
      issues.push({
        severity: 'critical',
        module: 'System',
        message: `Critical memory usage: ${resources.memory.usagePercent.toFixed(1)}%`,
        timestamp
      });
    } else if (resources.memory.usagePercent >= this.config.resourceThresholds.memoryWarning) {
      issues.push({
        severity: 'warning',
        module: 'System',
        message: `High memory usage: ${resources.memory.usagePercent.toFixed(1)}%`,
        timestamp
      });
    }

    // Check for offline modules
    const offlineModules = modules.filter(m => m.status === 'offline');
    if (offlineModules.length > 0) {
      issues.push({
        severity: 'critical',
        module: 'System',
        message: `${offlineModules.length} module(s) offline`,
        timestamp
      });
    }

    return issues;
  }

  /**
   * Determine overall system health status
   */
  private determineOverallStatus(
    modules: ModuleHealth[],
    resources: SystemResources
  ): 'healthy' | 'degraded' | 'critical' {
    // Check for critical conditions
    const hasCriticalModule = modules.some(m => m.status === 'critical' || m.status === 'offline');
    const hasCriticalCpu = resources.cpu.usage >= this.config.resourceThresholds.cpuCritical;
    const hasCriticalMemory = resources.memory.usagePercent >= this.config.resourceThresholds.memoryCritical;

    if (hasCriticalModule || hasCriticalCpu || hasCriticalMemory) {
      return 'critical';
    }

    // Check for degraded conditions
    const hasDegradedModule = modules.some(m => m.status === 'degraded');
    const hasWarningCpu = resources.cpu.usage >= this.config.resourceThresholds.cpuWarning;
    const hasWarningMemory = resources.memory.usagePercent >= this.config.resourceThresholds.memoryWarning;

    if (hasDegradedModule || hasWarningCpu || hasWarningMemory) {
      return 'degraded';
    }

    return 'healthy';
  }

  /**
   * Attempt to reconnect failed modules
   */
  private async attemptReconnections(modules: ModuleHealth[]): Promise<void> {
    const failedModules = modules.filter(m => 
      m.status === 'offline' || m.status === 'critical'
    );

    for (const module of failedModules) {
      // Check if module is already attempting reconnection
      const connection = this.hardwareService.getAllConnections()
        .find(c => c.id === module.moduleId);

      if (connection && connection.status.status === 'connecting') {
        continue; // Already reconnecting
      }

      this.dataService.createLog({
        level: 'info',
        module: 'HealthMonitorService',
        message: `Initiating reconnection for module ${module.moduleId}`,
        details: { moduleId: module.moduleId, status: module.status }
      });

      // The HardwareService will handle the actual reconnection logic
      // through its existing error handling and reconnection mechanisms
    }
  }

  /**
   * Get WiFi signal quality description
   */
  getWifiQuality(rssi: number): 'excellent' | 'good' | 'fair' | 'poor' {
    if (rssi >= this.config.wifiThresholds.good) return 'excellent';
    if (rssi >= this.config.wifiThresholds.fair) return 'good';
    if (rssi >= this.config.wifiThresholds.poor) return 'fair';
    return 'poor';
  }

  /**
   * Format bytes to human-readable string
   */
  formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
  }

  /**
   * Format uptime to human-readable string
   */
  formatUptime(seconds: number): string {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    const parts: string[] = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    
    return parts.length > 0 ? parts.join(' ') : '< 1m';
  }

  /**
   * Get health summary
   */
  getHealthSummary(result: HealthCheckResult): string {
    const totalModules = result.modules.length;
    const healthyModules = result.modules.filter(m => m.status === 'healthy').length;
    const criticalIssues = result.issues.filter(i => i.severity === 'critical').length;

    return `${healthyModules}/${totalModules} modules healthy, ${criticalIssues} critical issue(s)`;
  }
}
