/**
 * MLService - Machine Learning Service for Rockfall Prediction
 * 
 * Phase 1: Simulated Random Forest for zone risk assessment
 * Phase 2: Transformer model integration for timing prediction (placeholder methods included)
 */

import { RiskLevel, RockfallPrediction, EnvironmentalData, RadarData } from '../shared/types';
import { randomUUID } from 'crypto';
import { ErrorHandler, createError, ErrorCategory } from './ErrorHandler';

export interface ZoneRiskAssessment {
  zoneId: string;
  riskScore: number; // 0-100
  riskLevel: RiskLevel;
  factors: {
    geologicalStability: number;
    historicalEvents: number;
    weatherExposure: number;
    structuralIntegrity: number;
  };
  assessedAt: Date;
}

export interface RiskFactors {
  geologicalStability: number;
  historicalEvents: number;
  weatherExposure: number;
  structuralIntegrity: number;
  deformation?: number;
  vibration?: number;
  moisture?: number;
}

export interface SensorTimeSeries {
  environmentalData: EnvironmentalData[];
  radarData: RadarData[];
  timeRange: {
    start: Date;
    end: Date;
  };
}

export class MLService {
  private modelVersion: string = '1.0.0-simulated';
  private simulationMode: boolean = true;
  private errorHandler: ErrorHandler;

  constructor(simulationMode: boolean = true) {
    this.simulationMode = simulationMode;
    this.errorHandler = ErrorHandler.getInstance();
  }

  /**
   * Phase 1: Simulated Random Forest for zone risk assessment
   * Simulates a Random Forest model by using weighted factors to calculate risk
   */
  async assessZoneRisk(zoneId: string, factors?: Partial<RiskFactors>): Promise<ZoneRiskAssessment> {
    try {
      // Validate zone ID
      if (!zoneId || zoneId.trim() === '') {
        throw createError(
          'Invalid zone ID provided',
          ErrorCategory.DATA_VALIDATION,
          { zoneId }
        );
      }

      // Generate or use provided factors
      const baseFactors = this.generateSimulatedFactors(zoneId);
      const riskFactors: RiskFactors = {
        ...baseFactors,
        ...factors,
      };

      // Calculate risk score using simulated Random Forest logic
      const riskScore = this.calculateRiskScore(riskFactors);

      // Categorize risk level based on score
      const riskLevel = this.categorizeRiskByScore(riskScore);

      return {
        zoneId,
        riskScore,
        riskLevel,
        factors: {
          geologicalStability: riskFactors.geologicalStability || 0,
          historicalEvents: riskFactors.historicalEvents || 0,
          weatherExposure: riskFactors.weatherExposure || 0,
          structuralIntegrity: riskFactors.structuralIntegrity || 0,
        },
        assessedAt: new Date(),
      };
    } catch (error) {
      this.errorHandler.handleError(error as Error, {
        module: 'MLService',
        operation: 'assessZoneRisk',
        zoneId
      });

      // Return safe default assessment
      return {
        zoneId,
        riskScore: 0,
        riskLevel: 'safe',
        factors: {
          geologicalStability: 0,
          historicalEvents: 0,
          weatherExposure: 0,
          structuralIntegrity: 0,
        },
        assessedAt: new Date(),
      };
    }
  }

  /**
   * Calculate risk score based on multiple factors
   * Simulates Random Forest by using weighted average of factors
   */
  calculateRiskScore(factors: RiskFactors): number {
    // Weights for each factor (simulating feature importance from Random Forest)
    const weights = {
      geologicalStability: 0.30,
      historicalEvents: 0.25,
      weatherExposure: 0.20,
      structuralIntegrity: 0.25,
    };

    // Calculate weighted score
    let score = 0;
    score += (100 - (factors.geologicalStability || 50)) * weights.geologicalStability;
    score += (factors.historicalEvents || 50) * weights.historicalEvents;
    score += (factors.weatherExposure || 50) * weights.weatherExposure;
    score += (100 - (factors.structuralIntegrity || 50)) * weights.structuralIntegrity;

    // Add sensor-based factors if available (for enhanced assessment)
    if (factors.deformation !== undefined) {
      score += factors.deformation * 0.15;
    }
    if (factors.vibration !== undefined) {
      score += factors.vibration * 0.10;
    }
    if (factors.moisture !== undefined) {
      score += factors.moisture * 0.05;
    }

    // Add some randomness to simulate Random Forest variance (±5%)
    const variance = (Math.random() - 0.5) * 10;
    score = Math.max(0, Math.min(100, score + variance));

    return Math.round(score * 100) / 100;
  }

  /**
   * Categorize risk level based on risk score alone
   */
  categorizeRiskByScore(score: number): RiskLevel {
    if (score >= 80) return 'very-high';
    if (score >= 60) return 'high';
    if (score >= 40) return 'medium';
    if (score >= 20) return 'low';
    return 'safe';
  }

  /**
   * Categorize risk level based on score and time to predicted event
   */
  categorizeRisk(score: number, hoursToEvent: number): RiskLevel {
    // Very High: High score and imminent event
    if (hoursToEvent <= 24 && score >= 70) return 'very-high';
    
    // High: Moderate score with near-term event or high score
    if (hoursToEvent <= 72 && score >= 60) return 'high';
    if (score >= 75) return 'high';
    
    // Medium: Moderate score
    if (score >= 50) return 'medium';
    
    // Low: Lower score
    if (score >= 30) return 'low';
    
    return 'safe';
  }

  /**
   * Generate simulated factors for a zone (for testing/demo purposes)
   */
  private generateSimulatedFactors(zoneId: string): RiskFactors {
    // Use zone ID to seed pseudo-random but consistent values
    const seed = this.hashCode(zoneId);
    const random = this.seededRandom(seed);

    return {
      geologicalStability: Math.round(random() * 100),
      historicalEvents: Math.round(random() * 100),
      weatherExposure: Math.round(random() * 100),
      structuralIntegrity: Math.round(random() * 100),
    };
  }

  /**
   * Phase 2: Transformer model integration for timing prediction
   * PLACEHOLDER - Ready for future implementation
   */
  async predictRockfallTiming(
    zoneId: string,
    sensorData: SensorTimeSeries
  ): Promise<RockfallPrediction> {
    try {
      // Validate input data
      if (!sensorData.environmentalData || sensorData.environmentalData.length === 0) {
        throw createError(
          'Insufficient environmental data for prediction',
          ErrorCategory.ML_MODEL,
          { zoneId, dataPoints: 0 }
        );
      }

      if (!this.simulationMode) {
        // TODO: Integrate with actual Transformer model
        throw createError(
          'Transformer model not yet integrated. Set simulationMode to true for simulation.',
          ErrorCategory.ML_MODEL,
          { zoneId }
        );
      }

      // Simulate prediction based on sensor data trends
      return this.simulateRockfallPrediction(zoneId, sensorData);
    } catch (error) {
      this.errorHandler.handleError(error as Error, {
        module: 'MLService',
        operation: 'predictRockfallTiming',
        zoneId
      });

      // Fallback to basic simulation
      return this.simulateRockfallPrediction(zoneId, {
        environmentalData: [],
        radarData: [],
        timeRange: { start: new Date(), end: new Date() }
      });
    }
  }

  /**
   * Simulate rockfall prediction for testing/demo
   */
  private simulateRockfallPrediction(
    zoneId: string,
    sensorData: SensorTimeSeries
  ): RockfallPrediction {
    // Analyze sensor data to generate simulated prediction
    const factors = this.analyzeSensorData(sensorData);
    const riskScore = this.calculateRiskScore(factors);

    // Generate predicted date (1-30 days from now based on risk)
    const daysUntilEvent = Math.max(1, Math.round(30 - (riskScore / 100) * 25));
    const predictedDate = new Date();
    predictedDate.setDate(predictedDate.getDate() + daysUntilEvent);

    // Generate confidence interval (±20% of predicted time)
    const confidenceHours = daysUntilEvent * 24 * 0.2;
    const lowerDate = new Date(predictedDate.getTime() - confidenceHours * 60 * 60 * 1000);
    const upperDate = new Date(predictedDate.getTime() + confidenceHours * 60 * 60 * 1000);

    // Calculate confidence (higher risk = higher confidence in simulation)
    const confidence = Math.min(0.95, 0.5 + (riskScore / 100) * 0.45);

    // Determine risk level
    const hoursToEvent = daysUntilEvent * 24;
    const riskLevel = this.categorizeRisk(riskScore, hoursToEvent);

    // Generate recommended actions based on risk level
    const recommendedActions = this.generateRecommendedActions(riskLevel, hoursToEvent);

    return {
      id: randomUUID(),
      zoneId,
      predictedDate,
      confidenceInterval: {
        lower: lowerDate,
        upper: upperDate,
      },
      riskLevel,
      confidence,
      contributingFactors: {
        deformation: factors.deformation || 0,
        vibration: factors.vibration || 0,
        moisture: factors.moisture || 0,
        weather: factors.weatherExposure || 0,
      },
      recommendedActions,
      createdAt: new Date(),
      modelVersion: this.modelVersion,
    };
  }

  /**
   * Analyze sensor data to extract risk factors
   */
  private analyzeSensorData(sensorData: SensorTimeSeries): RiskFactors {
    const factors: RiskFactors = {
      geologicalStability: 50,
      historicalEvents: 50,
      weatherExposure: 50,
      structuralIntegrity: 50,
    };

    // Analyze environmental data
    if (sensorData.environmentalData.length > 0) {
      const latestEnv = sensorData.environmentalData[sensorData.environmentalData.length - 1];
      
      // Calculate vibration magnitude from accelerometer
      const accel = latestEnv.motion.accelerometer;
      const vibrationMagnitude = Math.sqrt(accel[0] ** 2 + accel[1] ** 2 + accel[2] ** 2);
      factors.vibration = Math.min(100, vibrationMagnitude * 10);

      // Moisture factor
      factors.moisture = Math.min(100, latestEnv.environmental.soil_moisture / 10);

      // Temperature variations can indicate instability
      const tempVariation = Math.abs(latestEnv.environmental.temperature_bmp - 20);
      factors.geologicalStability = Math.max(0, 100 - tempVariation * 2);
    }

    // Analyze radar data for deformation
    if (sensorData.radarData.length > 0) {
      const latestRadar = sensorData.radarData[sensorData.radarData.length - 1];
      
      // Calculate deformation from distance changes
      if (sensorData.radarData.length > 1) {
        const previousRadar = sensorData.radarData[sensorData.radarData.length - 2];
        const deformation = this.calculateDeformation(previousRadar, latestRadar);
        factors.deformation = Math.min(100, deformation * 20);
      }

      // Weather exposure from rain sensor
      factors.weatherExposure = latestRadar.rain.wetness_percent;
    }

    return factors;
  }

  /**
   * Calculate deformation rate from radar data
   */
  private calculateDeformation(previous: RadarData, current: RadarData): number {
    let totalDeformation = 0;
    let count = 0;

    // Compare distances at similar angles
    for (const currPoint of current.radar.distances) {
      const prevPoint = previous.radar.distances.find(
        p => Math.abs(p.angle - currPoint.angle) <= 5
      );
      
      if (prevPoint && prevPoint.distance && currPoint.distance) {
        const change = Math.abs(currPoint.distance - prevPoint.distance);
        totalDeformation += change;
        count++;
      }
    }

    return count > 0 ? totalDeformation / count : 0;
  }

  /**
   * Generate recommended actions based on risk level
   */
  private generateRecommendedActions(riskLevel: RiskLevel, hoursToEvent: number): string[] {
    const actions: string[] = [];

    switch (riskLevel) {
      case 'very-high':
        actions.push('IMMEDIATE EVACUATION REQUIRED');
        actions.push('Close all access to the zone');
        actions.push('Alert emergency response team');
        actions.push('Establish safety perimeter');
        actions.push('Monitor continuously until event occurs or risk decreases');
        break;

      case 'high':
        actions.push('Prepare evacuation plan');
        actions.push('Restrict access to essential personnel only');
        actions.push('Increase monitoring frequency');
        actions.push('Alert safety management team');
        actions.push('Position emergency equipment nearby');
        break;

      case 'medium':
        actions.push('Increase inspection frequency');
        actions.push('Brief personnel on evacuation procedures');
        actions.push('Monitor sensor readings closely');
        actions.push('Prepare contingency plans');
        break;

      case 'low':
        actions.push('Continue routine monitoring');
        actions.push('Review sensor data regularly');
        actions.push('Maintain awareness of zone status');
        break;

      case 'safe':
        actions.push('Standard monitoring protocols apply');
        actions.push('No immediate action required');
        break;
    }

    // Add time-specific actions
    if (hoursToEvent <= 24) {
      actions.unshift('EVENT PREDICTED WITHIN 24 HOURS');
    } else if (hoursToEvent <= 72) {
      actions.unshift('EVENT PREDICTED WITHIN 72 HOURS');
    }

    return actions;
  }

  /**
   * Set simulation mode
   */
  setSimulationMode(enabled: boolean): void {
    this.simulationMode = enabled;
  }

  /**
   * Get current model version
   */
  getModelVersion(): string {
    return this.modelVersion;
  }

  /**
   * Check if running in simulation mode
   */
  isSimulationMode(): boolean {
    return this.simulationMode;
  }

  // Utility functions for consistent pseudo-random generation
  private hashCode(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }

  private seededRandom(seed: number): () => number {
    let value = seed;
    return () => {
      value = (value * 9301 + 49297) % 233280;
      return value / 233280;
    };
  }
}

// Export singleton instance
export const mlService = new MLService(true);
