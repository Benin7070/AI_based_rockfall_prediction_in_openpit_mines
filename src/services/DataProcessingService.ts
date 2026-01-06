/**
 * DataProcessingService - Real-time data processing pipeline
 * Handles validation, sanitization, anomaly detection, and calculations
 */

import type {
  EnvironmentalData,
  RadarData,
  ModuleConfiguration
} from '../shared/types';
import { DataService } from './DataService';
import { ErrorHandler } from './ErrorHandler';

export interface ProcessedEnvironmentalData extends EnvironmentalData {
  processed: {
    vibrationMagnitude: number;
    isAnomaly: boolean;
    anomalyReasons: string[];
    sanitized: boolean;
  };
}

export interface ProcessedRadarData extends RadarData {
  processed: {
    deformationRate: number | null;
    averageDistance: number | null;
    isAnomaly: boolean;
    anomalyReasons: string[];
    sanitized: boolean;
  };
}

export interface AggregatedData {
  deploymentId: string;
  timeWindow: {
    start: Date;
    end: Date;
  };
  environmental?: {
    avgTemperature: number;
    avgPressure: number;
    avgSoilMoisture: number;
    avgVibration: number;
    maxVibration: number;
    vibrationEvents: number;
  };
  radar?: {
    avgDistance: number;
    minDistance: number;
    maxDistance: number;
    deformationRate: number;
    rainStatus: string;
  };
}

interface ValidationRules {
  temperature: { min: number; max: number };
  pressure: { min: number; max: number };
  soilMoisture: { min: number; max: number };
  accelerometer: { min: number; max: number };
  gyroscope: { min: number; max: number };
  distance: { min: number; max: number };
  rainPercent: { min: number; max: number };
}

interface AnomalyThresholds {
  vibrationMagnitude: number;
  temperatureChange: number;
  pressureChange: number;
  deformationRate: number;
  distanceChange: number;
}

export class DataProcessingService {
  private dataService: DataService;
  private errorHandler: ErrorHandler;
  
  // Store recent data for comparison and anomaly detection
  private recentEnvironmentalData: Map<string, EnvironmentalData[]> = new Map();
  private recentRadarData: Map<string, RadarData[]> = new Map();
  
  // Store baseline distances for deformation calculation
  private baselineDistances: Map<string, Map<number, number>> = new Map();
  
  private readonly HISTORY_SIZE = 100;
  private readonly BASELINE_SAMPLES = 10;
  
  private validationRules: ValidationRules = {
    temperature: { min: -40, max: 85 },
    pressure: { min: 30000, max: 110000 },
    soilMoisture: { min: 0, max: 4095 },
    accelerometer: { min: -32768, max: 32767 },
    gyroscope: { min: -32768, max: 32767 },
    distance: { min: 2, max: 400 },
    rainPercent: { min: 0, max: 100 }
  };
  
  private anomalyThresholds: AnomalyThresholds = {
    vibrationMagnitude: 1000,
    temperatureChange: 10,
    pressureChange: 5000,
    deformationRate: 5,
    distanceChange: 50
  };

  constructor(dataService: DataService) {
    this.dataService = dataService;
    this.errorHandler = ErrorHandler.getInstance();
  }

  /**
   * Process incoming environmental data
   */
  processEnvironmentalData(
    deploymentId: string,
    data: EnvironmentalData,
    configuration?: ModuleConfiguration
  ): ProcessedEnvironmentalData {
    const anomalyReasons: string[] = [];
    let sanitized = false;

    try {
      // Validate data
      const validationResult = this.validateEnvironmentalData(data);
      if (!validationResult.valid) {
        anomalyReasons.push(...validationResult.reasons);
      }

      // Sanitize data if needed
      const sanitizedData = this.sanitizeEnvironmentalData(data);
      if (sanitizedData !== data) {
        sanitized = true;
      }

      // Calculate vibration magnitude
      const vibrationMagnitude = this.calculateVibrationMagnitude(
        sanitizedData.motion.accelerometer
      );

      // Detect anomalies
      const anomalyResult = this.detectEnvironmentalAnomalies(
        deploymentId,
        sanitizedData,
        vibrationMagnitude,
        configuration
      );
      
      if (anomalyResult.isAnomaly) {
        anomalyReasons.push(...anomalyResult.reasons);
      }

      // Store in recent history
      this.addToHistory(deploymentId, sanitizedData, 'environmental');

      // Log anomalies
      if (anomalyReasons.length > 0) {
        this.dataService.createLog({
          level: 'warning',
          module: 'DataProcessingService',
          message: `Environmental data anomaly detected for ${deploymentId}`,
          details: {
            deploymentId,
            reasons: anomalyReasons,
            vibrationMagnitude,
            data: sanitizedData
          }
        });
      }

      return {
        ...sanitizedData,
        processed: {
          vibrationMagnitude,
          isAnomaly: anomalyReasons.length > 0,
          anomalyReasons,
          sanitized
        }
      };
    } catch (error) {
      this.errorHandler.handleError(error as Error, {
        module: 'DataProcessingService',
        operation: 'processEnvironmentalData',
        moduleId: deploymentId
      });
      
      // Return data with error flag
      return {
        ...data,
        processed: {
          vibrationMagnitude: 0,
          isAnomaly: true,
          anomalyReasons: ['Processing error: ' + (error as Error).message],
          sanitized: false
        }
      };
    }
  }

  /**
   * Process incoming radar data
   */
  processRadarData(
    deploymentId: string,
    data: RadarData,
    configuration?: ModuleConfiguration
  ): ProcessedRadarData {
    const anomalyReasons: string[] = [];
    let sanitized = false;

    try {
      // Validate data
      const validationResult = this.validateRadarData(data);
      if (!validationResult.valid) {
        anomalyReasons.push(...validationResult.reasons);
      }

      // Sanitize data
      const sanitizedData = this.sanitizeRadarData(data);
      if (sanitizedData !== data) {
        sanitized = true;
      }

      // Calculate deformation rate
      const deformationRate = this.calculateDeformationRate(
        deploymentId,
        sanitizedData
      );

      // Calculate average distance
      const averageDistance = this.calculateAverageDistance(sanitizedData);

      // Detect anomalies
      const anomalyResult = this.detectRadarAnomalies(
        deploymentId,
        sanitizedData,
        deformationRate,
        configuration
      );
      
      if (anomalyResult.isAnomaly) {
        anomalyReasons.push(...anomalyResult.reasons);
      }

      // Store in recent history
      this.addToHistory(deploymentId, sanitizedData, 'radar');

      // Log anomalies
      if (anomalyReasons.length > 0) {
        this.dataService.createLog({
          level: 'warning',
          module: 'DataProcessingService',
          message: `Radar data anomaly detected for ${deploymentId}`,
          details: {
            deploymentId,
            reasons: anomalyReasons,
            deformationRate,
            data: sanitizedData
          }
        });
      }

      return {
        ...sanitizedData,
        processed: {
          deformationRate,
          averageDistance,
          isAnomaly: anomalyReasons.length > 0,
          anomalyReasons,
          sanitized
        }
      };
    } catch (error) {
      this.errorHandler.handleError(error as Error, {
        module: 'DataProcessingService',
        operation: 'processRadarData',
        moduleId: deploymentId
      });
      
      // Return data with error flag
      return {
        ...data,
        processed: {
          deformationRate: null,
          averageDistance: null,
          isAnomaly: true,
          anomalyReasons: ['Processing error: ' + (error as Error).message],
          sanitized: false
        }
      };
    }
  }

  /**
   * Validate environmental data
   */
  private validateEnvironmentalData(data: EnvironmentalData): {
    valid: boolean;
    reasons: string[];
  } {
    const reasons: string[] = [];

    // Check temperature ranges
    if (
      data.environmental.temperature_bmp < this.validationRules.temperature.min ||
      data.environmental.temperature_bmp > this.validationRules.temperature.max
    ) {
      reasons.push(`BMP temperature out of range: ${data.environmental.temperature_bmp}`);
    }

    if (
      data.environmental.temperature_mpu < this.validationRules.temperature.min ||
      data.environmental.temperature_mpu > this.validationRules.temperature.max
    ) {
      reasons.push(`MPU temperature out of range: ${data.environmental.temperature_mpu}`);
    }

    // Check pressure range
    if (
      data.environmental.pressure < this.validationRules.pressure.min ||
      data.environmental.pressure > this.validationRules.pressure.max
    ) {
      reasons.push(`Pressure out of range: ${data.environmental.pressure}`);
    }

    // Check soil moisture range
    if (
      data.environmental.soil_moisture < this.validationRules.soilMoisture.min ||
      data.environmental.soil_moisture > this.validationRules.soilMoisture.max
    ) {
      reasons.push(`Soil moisture out of range: ${data.environmental.soil_moisture}`);
    }

    // Check accelerometer values
    for (let i = 0; i < 3; i++) {
      const val = data.motion.accelerometer[i];
      if (
        val < this.validationRules.accelerometer.min ||
        val > this.validationRules.accelerometer.max
      ) {
        reasons.push(`Accelerometer[${i}] out of range: ${val}`);
      }
    }

    // Check gyroscope values
    for (let i = 0; i < 3; i++) {
      const val = data.motion.gyroscope[i];
      if (
        val < this.validationRules.gyroscope.min ||
        val > this.validationRules.gyroscope.max
      ) {
        reasons.push(`Gyroscope[${i}] out of range: ${val}`);
      }
    }

    return {
      valid: reasons.length === 0,
      reasons
    };
  }

  /**
   * Validate radar data
   */
  private validateRadarData(data: RadarData): {
    valid: boolean;
    reasons: string[];
  } {
    const reasons: string[] = [];

    // Check angle range
    if (data.radar.current_angle < 0 || data.radar.current_angle > 180) {
      reasons.push(`Angle out of range: ${data.radar.current_angle}`);
    }

    // Check distance range (if not null)
    if (
      data.radar.current_distance !== null &&
      (data.radar.current_distance < this.validationRules.distance.min ||
        data.radar.current_distance > this.validationRules.distance.max)
    ) {
      reasons.push(`Distance out of range: ${data.radar.current_distance}`);
    }

    // Check rain percentage
    if (
      data.rain.wetness_percent < this.validationRules.rainPercent.min ||
      data.rain.wetness_percent > this.validationRules.rainPercent.max
    ) {
      reasons.push(`Rain percentage out of range: ${data.rain.wetness_percent}`);
    }

    // Validate distances array
    for (const reading of data.radar.distances) {
      if (reading.angle < 0 || reading.angle > 180) {
        reasons.push(`Invalid angle in distances array: ${reading.angle}`);
      }
      if (
        reading.distance < this.validationRules.distance.min ||
        reading.distance > this.validationRules.distance.max
      ) {
        reasons.push(`Invalid distance in array: ${reading.distance} at angle ${reading.angle}`);
      }
    }

    return {
      valid: reasons.length === 0,
      reasons
    };
  }

  /**
   * Sanitize environmental data
   */
  private sanitizeEnvironmentalData(data: EnvironmentalData): EnvironmentalData {
    const sanitized = { ...data };

    // Clamp temperature values
    sanitized.environmental = {
      ...data.environmental,
      temperature_bmp: this.clamp(
        data.environmental.temperature_bmp,
        this.validationRules.temperature.min,
        this.validationRules.temperature.max
      ),
      temperature_mpu: this.clamp(
        data.environmental.temperature_mpu,
        this.validationRules.temperature.min,
        this.validationRules.temperature.max
      ),
      pressure: this.clamp(
        data.environmental.pressure,
        this.validationRules.pressure.min,
        this.validationRules.pressure.max
      ),
      soil_moisture: this.clamp(
        data.environmental.soil_moisture,
        this.validationRules.soilMoisture.min,
        this.validationRules.soilMoisture.max
      )
    };

    // Clamp accelerometer values
    sanitized.motion = {
      ...data.motion,
      accelerometer: data.motion.accelerometer.map(val =>
        this.clamp(val, this.validationRules.accelerometer.min, this.validationRules.accelerometer.max)
      ) as [number, number, number],
      gyroscope: data.motion.gyroscope.map(val =>
        this.clamp(val, this.validationRules.gyroscope.min, this.validationRules.gyroscope.max)
      ) as [number, number, number]
    };

    return sanitized;
  }

  /**
   * Sanitize radar data
   */
  private sanitizeRadarData(data: RadarData): RadarData {
    const sanitized = { ...data };

    // Clamp angle
    sanitized.radar = {
      ...data.radar,
      current_angle: this.clamp(data.radar.current_angle, 0, 180),
      current_distance:
        data.radar.current_distance !== null
          ? this.clamp(
              data.radar.current_distance,
              this.validationRules.distance.min,
              this.validationRules.distance.max
            )
          : null,
      distances: data.radar.distances
        .filter(
          reading =>
            reading.angle >= 0 &&
            reading.angle <= 180 &&
            reading.distance >= this.validationRules.distance.min &&
            reading.distance <= this.validationRules.distance.max
        )
        .map(reading => ({
          angle: this.clamp(reading.angle, 0, 180),
          distance: this.clamp(
            reading.distance,
            this.validationRules.distance.min,
            this.validationRules.distance.max
          )
        }))
    };

    // Clamp rain percentage
    sanitized.rain = {
      ...data.rain,
      wetness_percent: this.clamp(
        data.rain.wetness_percent,
        this.validationRules.rainPercent.min,
        this.validationRules.rainPercent.max
      )
    };

    return sanitized;
  }

  /**
   * Calculate vibration magnitude from accelerometer data
   */
  calculateVibrationMagnitude(accelerometer: [number, number, number]): number {
    const [x, y, z] = accelerometer;
    return Math.sqrt(x * x + y * y + z * z);
  }

  /**
   * Calculate deformation rate from radar data
   */
  private calculateDeformationRate(deploymentId: string, data: RadarData): number | null {
    if (data.radar.current_distance === null) {
      return null;
    }

    const angle = data.radar.current_angle;
    const currentDistance = data.radar.current_distance;

    // Get or initialize baseline for this deployment
    if (!this.baselineDistances.has(deploymentId)) {
      this.baselineDistances.set(deploymentId, new Map());
    }

    const baseline = this.baselineDistances.get(deploymentId)!;

    // If we don't have a baseline for this angle, establish one
    if (!baseline.has(angle)) {
      // Need more samples to establish baseline
      const history = this.recentRadarData.get(deploymentId) || [];
      const samplesAtAngle = history.filter(
        d => d.radar.current_angle === angle && d.radar.current_distance !== null
      );

      if (samplesAtAngle.length >= this.BASELINE_SAMPLES) {
        // Calculate average baseline distance
        const avgDistance =
          samplesAtAngle.reduce((sum, d) => sum + (d.radar.current_distance || 0), 0) /
          samplesAtAngle.length;
        baseline.set(angle, avgDistance);
      } else {
        // Not enough samples yet
        return null;
      }
    }

    const baselineDistance = baseline.get(angle)!;
    
    // Calculate deformation (negative means moving closer, positive means moving away)
    const deformation = currentDistance - baselineDistance;
    
    // Calculate rate (cm per reading, can be converted to cm/hour based on polling interval)
    return deformation;
  }

  /**
   * Calculate average distance from radar sweep
   */
  private calculateAverageDistance(data: RadarData): number | null {
    if (data.radar.distances.length === 0) {
      return data.radar.current_distance;
    }

    const sum = data.radar.distances.reduce((acc, reading) => acc + reading.distance, 0);
    return sum / data.radar.distances.length;
  }

  /**
   * Detect environmental data anomalies
   */
  private detectEnvironmentalAnomalies(
    deploymentId: string,
    data: EnvironmentalData,
    vibrationMagnitude: number,
    configuration?: ModuleConfiguration
  ): { isAnomaly: boolean; reasons: string[] } {
    const reasons: string[] = [];
    const history = this.recentEnvironmentalData.get(deploymentId) || [];

    // Check vibration threshold
    const vibrationThreshold =
      configuration?.thresholds?.vibration || this.anomalyThresholds.vibrationMagnitude;
    
    if (vibrationMagnitude > vibrationThreshold) {
      reasons.push(`High vibration magnitude: ${vibrationMagnitude.toFixed(2)}`);
    }

    // Check for rapid temperature changes
    if (history.length > 0) {
      const lastData = history[history.length - 1];
      const tempChange = Math.abs(
        data.environmental.temperature_bmp - lastData.environmental.temperature_bmp
      );
      
      if (tempChange > this.anomalyThresholds.temperatureChange) {
        reasons.push(`Rapid temperature change: ${tempChange.toFixed(2)}°C`);
      }

      // Check for rapid pressure changes
      const pressureChange = Math.abs(
        data.environmental.pressure - lastData.environmental.pressure
      );
      
      if (pressureChange > this.anomalyThresholds.pressureChange) {
        reasons.push(`Rapid pressure change: ${pressureChange.toFixed(2)} Pa`);
      }
    }

    // Check sensor connectivity
    if (!data.status.bmp_connected) {
      reasons.push('BMP280 sensor disconnected');
    }
    if (!data.status.mpu_connected) {
      reasons.push('MPU6500 sensor disconnected');
    }

    // Check configuration thresholds
    if (configuration?.thresholds) {
      const { temperature, pressure } = configuration.thresholds;
      
      if (temperature) {
        if (
          data.environmental.temperature_bmp < temperature.min ||
          data.environmental.temperature_bmp > temperature.max
        ) {
          reasons.push(
            `Temperature outside configured range: ${data.environmental.temperature_bmp}°C`
          );
        }
      }
      
      if (pressure) {
        if (
          data.environmental.pressure < pressure.min ||
          data.environmental.pressure > pressure.max
        ) {
          reasons.push(
            `Pressure outside configured range: ${data.environmental.pressure} Pa`
          );
        }
      }
    }

    return {
      isAnomaly: reasons.length > 0,
      reasons
    };
  }

  /**
   * Detect radar data anomalies
   */
  private detectRadarAnomalies(
    deploymentId: string,
    data: RadarData,
    deformationRate: number | null,
    configuration?: ModuleConfiguration
  ): { isAnomaly: boolean; reasons: string[] } {
    const reasons: string[] = [];
    const history = this.recentRadarData.get(deploymentId) || [];

    // Check deformation rate
    if (deformationRate !== null) {
      const deformationThreshold =
        configuration?.thresholds?.deformation || this.anomalyThresholds.deformationRate;
      
      if (Math.abs(deformationRate) > deformationThreshold) {
        reasons.push(
          `Significant deformation detected: ${deformationRate.toFixed(2)} cm`
        );
      }
    }

    // Check for rapid distance changes
    if (history.length > 0 && data.radar.current_distance !== null) {
      const lastData = history[history.length - 1];
      if (lastData.radar.current_distance !== null) {
        const distanceChange = Math.abs(
          data.radar.current_distance - lastData.radar.current_distance
        );
        
        if (distanceChange > this.anomalyThresholds.distanceChange) {
          reasons.push(`Rapid distance change: ${distanceChange.toFixed(2)} cm`);
        }
      }
    }

    // Check sensor connectivity
    if (!data.radar.servo_connected) {
      reasons.push('Servo motor disconnected');
    }
    if (!data.radar.ultrasonic_connected) {
      reasons.push('Ultrasonic sensor disconnected');
    }
    if (!data.rain.connected) {
      reasons.push('Rain sensor disconnected');
    }

    // Check for heavy rain (may affect readings)
    if (data.rain.status === 'HEAVY_RAIN') {
      reasons.push('Heavy rain detected - readings may be affected');
    }

    return {
      isAnomaly: reasons.length > 0,
      reasons
    };
  }

  /**
   * Aggregate data for ML model input
   */
  aggregateDataForML(
    deploymentId: string,
    timeWindowMinutes: number = 60
  ): AggregatedData | null {
    const now = new Date();
    const windowStart = new Date(now.getTime() - timeWindowMinutes * 60 * 1000);

    const envHistory = this.recentEnvironmentalData.get(deploymentId) || [];
    const radarHistory = this.recentRadarData.get(deploymentId) || [];

    // Filter data within time window
    const envData = envHistory.filter(d => d.timestamp >= windowStart.getTime());
    const radarData = radarHistory.filter(d => d.timestamp >= windowStart.getTime());

    if (envData.length === 0 && radarData.length === 0) {
      return null;
    }

    const aggregated: AggregatedData = {
      deploymentId,
      timeWindow: {
        start: windowStart,
        end: now
      }
    };

    // Aggregate environmental data
    if (envData.length > 0) {
      const avgTemp =
        envData.reduce((sum, d) => sum + d.environmental.temperature_bmp, 0) / envData.length;
      const avgPressure =
        envData.reduce((sum, d) => sum + d.environmental.pressure, 0) / envData.length;
      const avgSoilMoisture =
        envData.reduce((sum, d) => sum + d.environmental.soil_moisture, 0) / envData.length;

      const vibrations = envData.map(d => this.calculateVibrationMagnitude(d.motion.accelerometer));
      const avgVibration = vibrations.reduce((sum, v) => sum + v, 0) / vibrations.length;
      const maxVibration = Math.max(...vibrations);
      const vibrationEvents = vibrations.filter(
        v => v > this.anomalyThresholds.vibrationMagnitude
      ).length;

      aggregated.environmental = {
        avgTemperature: avgTemp,
        avgPressure,
        avgSoilMoisture,
        avgVibration,
        maxVibration,
        vibrationEvents
      };
    }

    // Aggregate radar data
    if (radarData.length > 0) {
      const distances = radarData
        .map(d => d.radar.current_distance)
        .filter((d): d is number => d !== null);

      if (distances.length > 0) {
        const avgDistance = distances.reduce((sum, d) => sum + d, 0) / distances.length;
        const minDistance = Math.min(...distances);
        const maxDistance = Math.max(...distances);

        // Calculate overall deformation rate
        const baseline = this.baselineDistances.get(deploymentId);
        let deformationRate = 0;
        if (baseline && baseline.size > 0) {
          const deformations: number[] = [];
          baseline.forEach((baselineDist, angle) => {
            const recentAtAngle = radarData.filter(d => d.radar.current_angle === angle);
            if (recentAtAngle.length > 0) {
              const avgAtAngle =
                recentAtAngle.reduce((sum, d) => sum + (d.radar.current_distance || 0), 0) /
                recentAtAngle.length;
              deformations.push(avgAtAngle - baselineDist);
            }
          });
          if (deformations.length > 0) {
            deformationRate =
              deformations.reduce((sum, d) => sum + d, 0) / deformations.length;
          }
        }

        const mostCommonRainStatus =
          radarData[radarData.length - 1]?.rain.status || 'UNKNOWN';

        aggregated.radar = {
          avgDistance,
          minDistance,
          maxDistance,
          deformationRate,
          rainStatus: mostCommonRainStatus
        };
      }
    }

    return aggregated;
  }

  /**
   * Add data to history
   */
  private addToHistory(
    deploymentId: string,
    data: EnvironmentalData | RadarData,
    type: 'environmental' | 'radar'
  ): void {
    if (type === 'environmental') {
      const history = this.recentEnvironmentalData.get(deploymentId) || [];
      history.push(data as EnvironmentalData);
      
      // Keep only recent history
      if (history.length > this.HISTORY_SIZE) {
        history.shift();
      }
      
      this.recentEnvironmentalData.set(deploymentId, history);
    } else {
      const history = this.recentRadarData.get(deploymentId) || [];
      history.push(data as RadarData);
      
      // Keep only recent history
      if (history.length > this.HISTORY_SIZE) {
        history.shift();
      }
      
      this.recentRadarData.set(deploymentId, history);
    }
  }

  /**
   * Clamp value between min and max
   */
  private clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
  }

  /**
   * Reset baseline for a deployment (useful after maintenance or recalibration)
   */
  resetBaseline(deploymentId: string): void {
    this.baselineDistances.delete(deploymentId);
    this.dataService.createLog({
      level: 'info',
      module: 'DataProcessingService',
      message: `Reset baseline for deployment ${deploymentId}`,
      details: { deploymentId }
    });
  }

  /**
   * Clear history for a deployment
   */
  clearHistory(deploymentId: string): void {
    this.recentEnvironmentalData.delete(deploymentId);
    this.recentRadarData.delete(deploymentId);
    this.baselineDistances.delete(deploymentId);
  }

  /**
   * Get processing statistics
   */
  getStatistics(deploymentId: string): {
    environmentalSamples: number;
    radarSamples: number;
    baselineAngles: number;
  } {
    return {
      environmentalSamples: this.recentEnvironmentalData.get(deploymentId)?.length || 0,
      radarSamples: this.recentRadarData.get(deploymentId)?.length || 0,
      baselineAngles: this.baselineDistances.get(deploymentId)?.size || 0
    };
  }

  /**
   * Update validation rules
   */
  updateValidationRules(rules: Partial<ValidationRules>): void {
    this.validationRules = { ...this.validationRules, ...rules };
  }

  /**
   * Update anomaly thresholds
   */
  updateAnomalyThresholds(thresholds: Partial<AnomalyThresholds>): void {
    this.anomalyThresholds = { ...this.anomalyThresholds, ...thresholds };
  }
}
