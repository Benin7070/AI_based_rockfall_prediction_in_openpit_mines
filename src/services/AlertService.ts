/**
 * AlertService - Manages alert generation, monitoring, and notifications
 * Monitors sensor thresholds, predictions, and connection status
 */

import { EventEmitter } from 'events';
import { DataService } from './DataService';
import type {
  Alert,
  EnvironmentalData,
  RadarData,
  RockfallPrediction,
  ModuleConfiguration
} from '../shared/types';

export interface AlertServiceConfig {
  dataService: DataService;
  enableAudio?: boolean;
  checkInterval?: number; // milliseconds
}

export interface ThresholdViolation {
  type: 'temperature' | 'pressure' | 'vibration' | 'deformation';
  value: number;
  threshold: number;
  exceeded: boolean;
}

export class AlertService extends EventEmitter {
  private dataService: DataService;
  private enableAudio: boolean;
  private checkInterval: number;
  private monitoringInterval: NodeJS.Timeout | null = null;
  private audioContext: any | null = null;
  private lastConnectionCheck: Map<string, Date> = new Map();
  private connectionTimeout: number = 10000; // 10 seconds

  constructor(config: AlertServiceConfig) {
    super();
    this.dataService = config.dataService;
    this.enableAudio = config.enableAudio ?? true;
    this.checkInterval = config.checkInterval ?? 5000; // Check every 5 seconds
  }

  /**
   * Start alert monitoring
   */
  start(): void {
    if (this.monitoringInterval) {
      console.warn('AlertService already started');
      return;
    }

    console.log('Starting AlertService monitoring...');
    this.monitoringInterval = setInterval(() => {
      this.performMonitoringCycle();
    }, this.checkInterval);

    // Perform initial check
    this.performMonitoringCycle();
  }

  /**
   * Stop alert monitoring
   */
  stop(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
      console.log('AlertService monitoring stopped');
    }
  }

  /**
   * Perform a complete monitoring cycle
   */
  private async performMonitoringCycle(): Promise<void> {
    try {
      // Check connection status for all deployments
      await this.checkConnectionStatus();
    } catch (error) {
      console.error('Error in monitoring cycle:', error);
      this.logError('performMonitoringCycle', error);
    }
  }

  /**
   * Check threshold violations for environmental data
   */
  checkEnvironmentalThresholds(
    data: EnvironmentalData,
    config: ModuleConfiguration,
    deploymentId: string,
    zoneId: string
  ): Alert | null {
    const violations: ThresholdViolation[] = [];

    // Check temperature thresholds
    if (config.thresholds.temperature) {
      const temp = data.environmental.temperature_bmp;
      if (temp < config.thresholds.temperature.min) {
        violations.push({
          type: 'temperature',
          value: temp,
          threshold: config.thresholds.temperature.min,
          exceeded: true
        });
      } else if (temp > config.thresholds.temperature.max) {
        violations.push({
          type: 'temperature',
          value: temp,
          threshold: config.thresholds.temperature.max,
          exceeded: true
        });
      }
    }

    // Check pressure thresholds
    if (config.thresholds.pressure) {
      const pressure = data.environmental.pressure;
      if (pressure < config.thresholds.pressure.min) {
        violations.push({
          type: 'pressure',
          value: pressure,
          threshold: config.thresholds.pressure.min,
          exceeded: true
        });
      } else if (pressure > config.thresholds.pressure.max) {
        violations.push({
          type: 'pressure',
          value: pressure,
          threshold: config.thresholds.pressure.max,
          exceeded: true
        });
      }
    }

    // Check vibration threshold (accelerometer magnitude)
    if (config.thresholds.vibration) {
      const [x, y, z] = data.motion.accelerometer;
      const magnitude = Math.sqrt(x * x + y * y + z * z);
      if (magnitude > config.thresholds.vibration) {
        violations.push({
          type: 'vibration',
          value: magnitude,
          threshold: config.thresholds.vibration,
          exceeded: true
        });
      }
    }

    // Generate alert if violations found
    if (violations.length > 0) {
      return this.createAlert({
        zoneId,
        type: 'threshold_exceeded',
        severity: this.determineSeverity(violations),
        message: this.formatThresholdMessage(violations),
        details: {
          deploymentId,
          violations,
          timestamp: data.timestamp
        }
      });
    }

    return null;
  }

  /**
   * Check threshold violations for radar data (deformation)
   */
  checkRadarThresholds(
    currentData: RadarData,
    previousData: RadarData | null,
    config: ModuleConfiguration,
    deploymentId: string,
    zoneId: string
  ): Alert | null {
    if (!previousData || !config.thresholds.deformation) {
      return null;
    }

    // Calculate deformation (change in distance at same angle)
    const deformations: number[] = [];
    
    currentData.radar.distances.forEach(current => {
      const previous = previousData.radar.distances.find(p => p.angle === current.angle);
      if (previous && current.distance !== null && previous.distance !== null) {
        const deformation = Math.abs(current.distance - previous.distance);
        deformations.push(deformation);
      }
    });

    if (deformations.length === 0) return null;

    const maxDeformation = Math.max(...deformations);
    const avgDeformation = deformations.reduce((a, b) => a + b, 0) / deformations.length;

    if (maxDeformation > config.thresholds.deformation) {
      return this.createAlert({
        zoneId,
        type: 'threshold_exceeded',
        severity: maxDeformation > config.thresholds.deformation * 2 ? 'critical' : 'warning',
        message: `Significant deformation detected: ${maxDeformation.toFixed(2)}cm (threshold: ${config.thresholds.deformation}cm)`,
        details: {
          deploymentId,
          maxDeformation,
          avgDeformation,
          threshold: config.thresholds.deformation,
          timestamp: currentData.timestamp
        }
      });
    }

    return null;
  }

  /**
   * Check if prediction is critical and generate alert
   */
  checkPredictionCriticality(prediction: RockfallPrediction): Alert | null {
    const now = new Date();
    const hoursUntilEvent = (prediction.predictedDate.getTime() - now.getTime()) / (1000 * 60 * 60);

    // Generate alert for high/very-high risk or imminent events
    if (prediction.riskLevel === 'very-high' || 
        (prediction.riskLevel === 'high' && hoursUntilEvent <= 48) ||
        hoursUntilEvent <= 24) {
      
      const severity = hoursUntilEvent <= 24 ? 'critical' : 
                      prediction.riskLevel === 'very-high' ? 'critical' : 'warning';

      return this.createAlert({
        zoneId: prediction.zoneId,
        type: 'prediction_critical',
        severity,
        message: this.formatPredictionMessage(prediction, hoursUntilEvent),
        details: {
          predictionId: prediction.id,
          predictedDate: prediction.predictedDate,
          hoursUntilEvent,
          riskLevel: prediction.riskLevel,
          confidence: prediction.confidence,
          recommendedActions: prediction.recommendedActions
        }
      });
    }

    return null;
  }

  /**
   * Check connection status and generate alerts for lost connections
   */
  private async checkConnectionStatus(): Promise<void> {
    const deployments = this.dataService.getAllSensorDeployments();
    const now = new Date();

    for (const deployment of deployments) {
      if (deployment.status !== 'active') continue;

      const timeSinceLastSeen = now.getTime() - deployment.lastSeen.getTime();
      
      if (timeSinceLastSeen > this.connectionTimeout) {
        // Check if we already alerted for this deployment recently
        const lastCheck = this.lastConnectionCheck.get(deployment.id);
        if (lastCheck && (now.getTime() - lastCheck.getTime()) < 60000) {
          continue; // Don't spam alerts, wait at least 1 minute
        }

        const alert = this.createAlert({
          zoneId: deployment.zoneId,
          type: 'connection_lost',
          severity: 'warning',
          message: `Connection lost to ${deployment.moduleType} module at ${deployment.ipAddress}`,
          details: {
            deploymentId: deployment.id,
            moduleType: deployment.moduleType,
            ipAddress: deployment.ipAddress,
            lastSeen: deployment.lastSeen,
            timeSinceLastSeen: Math.floor(timeSinceLastSeen / 1000) // seconds
          }
        });

        this.emitAlert(alert);
        this.lastConnectionCheck.set(deployment.id, now);
      }
    }
  }

  /**
   * Create and persist an alert
   */
  private createAlert(params: {
    zoneId: string;
    type: Alert['type'];
    severity: Alert['severity'];
    message: string;
    details: Record<string, any>;
  }): Alert {
    const alert: Alert = {
      id: this.generateAlertId(),
      zoneId: params.zoneId,
      type: params.type,
      severity: params.severity,
      message: params.message,
      details: params.details,
      timestamp: new Date(),
      acknowledged: false
    };

    return alert;
  }

  /**
   * Emit alert to listeners and optionally play sound
   */
  emitAlert(alert: Alert): void {
    this.emit('alert', alert);

    // Play audio alert for critical alerts
    if (this.enableAudio && alert.severity === 'critical') {
      this.playAlertSound();
    }

    // Log alert
    this.dataService.createLog({
      level: alert.severity === 'critical' ? 'error' : 'warning',
      module: 'AlertService',
      message: alert.message,
      details: alert.details
    });
  }

  /**
   * Acknowledge an alert
   */
  acknowledgeAlert(alertId: string): void {
    this.emit('alert-acknowledged', alertId);
  }

  /**
   * Enable or disable audio alerts
   */
  setAudioEnabled(enabled: boolean): void {
    this.enableAudio = enabled;
  }

  /**
   * Play alert sound
   */
  private playAlertSound(): void {
    // Skip in Node.js environment - audio only works in renderer
    return;
    
    /* Browser-only code - disabled for main process
    if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return;

    try {
      // Create audio context if not exists
      if (!this.audioContext) {
        this.audioContext = new AudioContext();
      }

      const ctx = this.audioContext;
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      // Alert sound: 800Hz beep
      oscillator.frequency.value = 800;
      oscillator.type = 'sine';

      // Fade in/out
      gainNode.gain.setValueAtTime(0, ctx.currentTime);
      gainNode.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.1);
      gainNode.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5);

      oscillator.start(ctx.currentTime);
      oscillator.stop(ctx.currentTime + 0.5);
    } catch (error) {
      console.error('Failed to play alert sound:', error);
    }
    */
  }

  /**
   * Determine severity based on violations
   */
  private determineSeverity(violations: ThresholdViolation[]): Alert['severity'] {
    // Critical if multiple violations or severe single violation
    if (violations.length >= 3) return 'critical';
    
    // Check for severe violations (>50% over threshold)
    const severeViolation = violations.some(v => {
      const percentOver = Math.abs((v.value - v.threshold) / v.threshold);
      return percentOver > 0.5;
    });

    return severeViolation ? 'critical' : 'warning';
  }

  /**
   * Format threshold violation message
   */
  private formatThresholdMessage(violations: ThresholdViolation[]): string {
    if (violations.length === 1) {
      const v = violations[0];
      return `${v.type.charAt(0).toUpperCase() + v.type.slice(1)} threshold exceeded: ${v.value.toFixed(2)} (threshold: ${v.threshold})`;
    }
    return `Multiple thresholds exceeded: ${violations.map(v => v.type).join(', ')}`;
  }

  /**
   * Format prediction alert message
   */
  private formatPredictionMessage(prediction: RockfallPrediction, hoursUntilEvent: number): string {
    if (hoursUntilEvent <= 24) {
      return `CRITICAL: Rockfall predicted within ${Math.floor(hoursUntilEvent)} hours (${prediction.riskLevel} risk)`;
    } else if (hoursUntilEvent <= 48) {
      return `WARNING: Rockfall predicted within ${Math.floor(hoursUntilEvent)} hours (${prediction.riskLevel} risk)`;
    } else {
      return `High risk rockfall prediction: ${prediction.riskLevel} risk level`;
    }
  }

  /**
   * Generate unique alert ID
   */
  private generateAlertId(): string {
    return `alert-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Log error to system logs
   */
  private logError(module: string, error: any): void {
    try {
      this.dataService.createLog({
        level: 'error',
        module: `AlertService.${module}`,
        message: error.message || 'Unknown error',
        details: {
          stack: error.stack
        }
      });
    } catch (logError) {
      console.error('Failed to log error:', logError);
    }
  }
}
