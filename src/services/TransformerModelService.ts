/**
 * TransformerModelService - Integration interface for Transformer-based rockfall prediction
 * 
 * This service provides the interface for integrating with a Transformer model
 * for time-series prediction of rockfall events. It handles:
 * - Data preparation and normalization
 * - API communication with external model endpoints
 * - Prediction result parsing
 * - Confidence score calculation
 * - Model version tracking
 */

import axios, { AxiosInstance } from 'axios';
import { RockfallPrediction, EnvironmentalData, RadarData, RiskLevel } from '../shared/types';
import { randomUUID } from 'crypto';
import { ErrorHandler, createError, ErrorCategory } from './ErrorHandler';

/**
 * Time-series data prepared for Transformer model input
 */
export interface TransformerInput {
  zoneId: string;
  timeSeriesData: {
    timestamps: number[];
    features: {
      temperature: number[];
      pressure: number[];
      soilMoisture: number[];
      vibrationMagnitude: number[];
      deformationRate: number[];
      rainfallIntensity: number[];
    };
  };
  metadata: {
    startTime: number;
    endTime: number;
    samplingInterval: number;
    dataPoints: number;
  };
}

/**
 * Raw prediction output from Transformer model
 */
export interface TransformerOutput {
  predictedTimestamp: number;
  confidence: number;
  uncertaintyBounds: {
    lower: number;
    upper: number;
  };
  featureImportance: {
    temperature: number;
    pressure: number;
    soilMoisture: number;
    vibration: number;
    deformation: number;
    rainfall: number;
  };
  modelVersion: string;
  processingTime: number;
}

/**
 * Configuration for Transformer model API
 */
export interface TransformerModelConfig {
  endpoint: string;
  apiKey?: string;
  timeout: number;
  retryAttempts: number;
  modelVersion: string;
  confidenceThreshold: number;
}

/**
 * Statistics for data normalization
 */
interface NormalizationStats {
  mean: number;
  std: number;
  min: number;
  max: number;
}

export class TransformerModelService {
  private config: TransformerModelConfig;
  private httpClient: AxiosInstance;
  private errorHandler: ErrorHandler;
  private modelVersionCache: string | null = null;
  private lastHealthCheck: Date | null = null;

  constructor(config: Partial<TransformerModelConfig> = {}) {
    // Default configuration
    this.config = {
      endpoint: config.endpoint || 'http://localhost:5000/api/predict',
      apiKey: config.apiKey,
      timeout: config.timeout || 30000,
      retryAttempts: config.retryAttempts || 3,
      modelVersion: config.modelVersion || '1.0.0',
      confidenceThreshold: config.confidenceThreshold || 0.7,
    };

    // Initialize HTTP client
    this.httpClient = axios.create({
      baseURL: this.config.endpoint,
      timeout: this.config.timeout,
      headers: {
        'Content-Type': 'application/json',
        ...(this.config.apiKey && { 'Authorization': `Bearer ${this.config.apiKey}` }),
      },
    });

    this.errorHandler = ErrorHandler.getInstance();
  }

  /**
   * Prepare time-series data for Transformer model input
   */
  prepareTimeSeriesData(
    zoneId: string,
    environmentalData: EnvironmentalData[],
    radarData: RadarData[]
  ): TransformerInput {
    try {
      if (environmentalData.length === 0) {
        throw createError(
          'No environmental data provided for time-series preparation',
          ErrorCategory.DATA_VALIDATION,
          { zoneId }
        );
      }

      // Sort data by timestamp
      const sortedEnvData = [...environmentalData].sort((a, b) => a.timestamp - b.timestamp);
      const sortedRadarData = [...radarData].sort((a, b) => a.timestamp - b.timestamp);

      // Extract timestamps
      const timestamps = sortedEnvData.map(d => d.timestamp);

      // Extract and normalize features
      const features = {
        temperature: this.extractTemperature(sortedEnvData),
        pressure: this.extractPressure(sortedEnvData),
        soilMoisture: this.extractSoilMoisture(sortedEnvData),
        vibrationMagnitude: this.calculateVibrationMagnitude(sortedEnvData),
        deformationRate: this.calculateDeformationRate(sortedRadarData, timestamps),
        rainfallIntensity: this.extractRainfallIntensity(sortedRadarData, timestamps),
      };

      // Calculate metadata
      const startTime = timestamps[0];
      const endTime = timestamps[timestamps.length - 1];
      const samplingInterval = timestamps.length > 1 
        ? (endTime - startTime) / (timestamps.length - 1)
        : 0;

      return {
        zoneId,
        timeSeriesData: {
          timestamps,
          features,
        },
        metadata: {
          startTime,
          endTime,
          samplingInterval,
          dataPoints: timestamps.length,
        },
      };
    } catch (error) {
      this.errorHandler.handleError(error as Error, {
        module: 'TransformerModelService',
        operation: 'prepareTimeSeriesData',
        zoneId,
      });
      throw error;
    }
  }

  /**
   * Send prediction request to Transformer model API
   */
  async requestPrediction(input: TransformerInput): Promise<TransformerOutput> {
    try {
      // Validate input
      if (input.metadata.dataPoints < 10) {
        throw createError(
          'Insufficient data points for prediction (minimum 10 required)',
          ErrorCategory.ML_MODEL,
          { zoneId: input.zoneId, dataPoints: input.metadata.dataPoints }
        );
      }

      // Make API request with retry logic
      let lastError: Error | null = null;
      for (let attempt = 0; attempt < this.config.retryAttempts; attempt++) {
        try {
          const response = await this.httpClient.post('/predict', input);
          
          // Validate response
          if (!this.isValidTransformerOutput(response.data)) {
            throw createError(
              'Invalid response format from Transformer model',
              ErrorCategory.ML_MODEL,
              { response: response.data }
            );
          }

          return response.data as TransformerOutput;
        } catch (error) {
          lastError = error as Error;
          
          // Wait before retry (exponential backoff)
          if (attempt < this.config.retryAttempts - 1) {
            await this.sleep(Math.pow(2, attempt) * 1000);
          }
        }
      }

      throw createError(
        `Failed to get prediction after ${this.config.retryAttempts} attempts`,
        ErrorCategory.ML_MODEL,
        { originalError: lastError?.message }
      );
    } catch (error) {
      this.errorHandler.handleError(error as Error, {
        module: 'TransformerModelService',
        operation: 'requestPrediction',
        zoneId: input.zoneId,
      });
      throw error;
    }
  }

  /**
   * Parse Transformer model output into RockfallPrediction
   */
  parsePredictionResult(
    zoneId: string,
    output: TransformerOutput
  ): RockfallPrediction {
    try {
      // Convert timestamps to dates
      const predictedDate = new Date(output.predictedTimestamp);
      const lowerDate = new Date(output.uncertaintyBounds.lower);
      const upperDate = new Date(output.uncertaintyBounds.upper);

      // Calculate hours to event
      const hoursToEvent = (output.predictedTimestamp - Date.now()) / (1000 * 60 * 60);

      // Calculate risk score from feature importance
      const riskScore = this.calculateRiskScoreFromFeatures(output.featureImportance);

      // Determine risk level
      const riskLevel = this.categorizeRisk(riskScore, hoursToEvent, output.confidence);

      // Generate recommended actions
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
        confidence: output.confidence,
        contributingFactors: {
          deformation: output.featureImportance.deformation * 100,
          vibration: output.featureImportance.vibration * 100,
          moisture: output.featureImportance.soilMoisture * 100,
          weather: output.featureImportance.rainfall * 100,
        },
        recommendedActions,
        createdAt: new Date(),
        modelVersion: output.modelVersion,
      };
    } catch (error) {
      this.errorHandler.handleError(error as Error, {
        module: 'TransformerModelService',
        operation: 'parsePredictionResult',
        zoneId,
      });
      throw error;
    }
  }

  /**
   * Calculate confidence score with adjustments
   */
  calculateConfidenceScore(
    rawConfidence: number,
    dataQuality: number,
    uncertaintySpread: number
  ): number {
    // Base confidence from model
    let confidence = rawConfidence;

    // Adjust for data quality (0-1 scale)
    confidence *= dataQuality;

    // Adjust for uncertainty spread (wider spread = lower confidence)
    const uncertaintyPenalty = Math.min(0.3, uncertaintySpread / 100);
    confidence *= (1 - uncertaintyPenalty);

    // Ensure confidence is within valid range
    return Math.max(0, Math.min(1, confidence));
  }

  /**
   * Check model health and version
   */
  async checkModelHealth(): Promise<{
    available: boolean;
    version: string;
    latency: number;
  }> {
    try {
      const startTime = Date.now();
      const response = await this.httpClient.get('/health');
      const latency = Date.now() - startTime;

      this.modelVersionCache = response.data.version || this.config.modelVersion;
      this.lastHealthCheck = new Date();

      return {
        available: true,
        version: this.modelVersionCache || this.config.modelVersion,
        latency,
      };
    } catch (error) {
      this.errorHandler.handleError(error as Error, {
        module: 'TransformerModelService',
        operation: 'checkModelHealth',
      });

      return {
        available: false,
        version: this.config.modelVersion,
        latency: -1,
      };
    }
  }

  /**
   * Get current model version
   */
  getModelVersion(): string {
    return this.modelVersionCache || this.config.modelVersion;
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<TransformerModelConfig>): void {
    this.config = { ...this.config, ...config };
    
    // Update HTTP client if endpoint or auth changed
    if (config.endpoint || config.apiKey) {
      this.httpClient = axios.create({
        baseURL: this.config.endpoint,
        timeout: this.config.timeout,
        headers: {
          'Content-Type': 'application/json',
          ...(this.config.apiKey && { 'Authorization': `Bearer ${this.config.apiKey}` }),
        },
      });
    }
  }

  // Private helper methods

  private extractTemperature(data: EnvironmentalData[]): number[] {
    return data.map(d => d.environmental.temperature_bmp);
  }

  private extractPressure(data: EnvironmentalData[]): number[] {
    return data.map(d => d.environmental.pressure);
  }

  private extractSoilMoisture(data: EnvironmentalData[]): number[] {
    return data.map(d => d.environmental.soil_moisture);
  }

  private calculateVibrationMagnitude(data: EnvironmentalData[]): number[] {
    return data.map(d => {
      const [x, y, z] = d.motion.accelerometer;
      return Math.sqrt(x * x + y * y + z * z);
    });
  }

  private calculateDeformationRate(radarData: RadarData[], timestamps: number[]): number[] {
    const deformationRates: number[] = [];

    for (let i = 0; i < timestamps.length; i++) {
      const timestamp = timestamps[i];
      
      // Find radar readings near this timestamp (within 5 seconds)
      const nearbyRadar = radarData.filter(
        r => Math.abs(r.timestamp - timestamp) <= 5000
      );

      if (nearbyRadar.length >= 2) {
        // Calculate average deformation rate
        let totalDeformation = 0;
        let count = 0;

        for (let j = 1; j < nearbyRadar.length; j++) {
          const prev = nearbyRadar[j - 1];
          const curr = nearbyRadar[j];
          
          // Compare distances at similar angles
          for (const currPoint of curr.radar.distances) {
            const prevPoint = prev.radar.distances.find(
              p => Math.abs(p.angle - currPoint.angle) <= 5
            );
            
            if (prevPoint && prevPoint.distance && currPoint.distance) {
              const timeDiff = (curr.timestamp - prev.timestamp) / 1000; // seconds
              const distChange = Math.abs(currPoint.distance - prevPoint.distance);
              totalDeformation += distChange / timeDiff;
              count++;
            }
          }
        }

        deformationRates.push(count > 0 ? totalDeformation / count : 0);
      } else {
        deformationRates.push(0);
      }
    }

    return deformationRates;
  }

  private extractRainfallIntensity(radarData: RadarData[], timestamps: number[]): number[] {
    return timestamps.map(timestamp => {
      // Find closest radar reading
      const closest = radarData.reduce((prev, curr) => {
        return Math.abs(curr.timestamp - timestamp) < Math.abs(prev.timestamp - timestamp)
          ? curr
          : prev;
      }, radarData[0]);

      return closest ? closest.rain.wetness_percent : 0;
    });
  }

  private calculateRiskScoreFromFeatures(importance: TransformerOutput['featureImportance']): number {
    // Weighted sum of feature importance (0-100 scale)
    const score = (
      importance.temperature * 10 +
      importance.pressure * 10 +
      importance.soilMoisture * 15 +
      importance.vibration * 25 +
      importance.deformation * 30 +
      importance.rainfall * 10
    );

    return Math.max(0, Math.min(100, score));
  }

  private categorizeRisk(score: number, hoursToEvent: number, confidence: number): RiskLevel {
    // Adjust score based on confidence
    const adjustedScore = score * confidence;

    // Very High: High score and imminent event
    if (hoursToEvent <= 24 && adjustedScore >= 70) return 'very-high';
    
    // High: Moderate score with near-term event or high score
    if (hoursToEvent <= 72 && adjustedScore >= 60) return 'high';
    if (adjustedScore >= 75) return 'high';
    
    // Medium: Moderate score
    if (adjustedScore >= 50) return 'medium';
    
    // Low: Lower score
    if (adjustedScore >= 30) return 'low';
    
    return 'safe';
  }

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

  private isValidTransformerOutput(data: any): boolean {
    return (
      data &&
      typeof data.predictedTimestamp === 'number' &&
      typeof data.confidence === 'number' &&
      data.uncertaintyBounds &&
      typeof data.uncertaintyBounds.lower === 'number' &&
      typeof data.uncertaintyBounds.upper === 'number' &&
      data.featureImportance &&
      typeof data.modelVersion === 'string'
    );
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Export singleton instance with default configuration
export const transformerModelService = new TransformerModelService();
