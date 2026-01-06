/**
 * Factor of Safety (FoS) Service
 * 
 * Simulates Random Forest model to calculate Factor of Safety from topological features.
 * In production, this would use an actual trained Random Forest model.
 */

import type { TopologicalFeatures, FoSResult, RiskLevel, Zone } from '../shared/types';

/**
 * FoS calculation configuration
 */
export interface FoSConfig {
  modelVersion?: string;
  customThresholds?: RiskThresholds;
  confidenceAdjustment?: number; // 0-1, default: 1.0
}

/**
 * Risk level thresholds
 */
export interface RiskThresholds {
  critical: number;    // FoS < this value
  high: number;        // FoS < this value
  medium: number;      // FoS < this value
  low: number;         // FoS < this value
  // FoS >= low = safe
}

/**
 * Feature weights for FoS calculation (simulating Random Forest)
 */
interface FeatureWeights {
  slopeAngle: number;
  slopeHeight: number;
  deformationRate: number;
  rockType: { [key: string]: number };
  weatheringDegree: number;
  jointSpacing: number;
  groundwaterLevel: number;
  rainfallIntensity: number;
  seismicActivity: number;
}

/**
 * Batch processing progress callback
 */
export type ProgressCallback = (completed: number, total: number) => void;

export class FactorOfSafetyService {
  private config: Required<FoSConfig>;
  private defaultThresholds: RiskThresholds;
  private featureWeights: FeatureWeights;
  
  constructor(config: FoSConfig = {}) {
    this.config = {
      modelVersion: config.modelVersion || 'RF_v2.1_simulated',
      customThresholds: config.customThresholds || this.getDefaultThresholds(),
      confidenceAdjustment: config.confidenceAdjustment ?? 1.0
    };
    
    this.defaultThresholds = this.getDefaultThresholds();
    this.featureWeights = this.getFeatureWeights();
  }
  
  /**
   * Calculate Factor of Safety for a zone
   */
  async calculateFoS(
    features: TopologicalFeatures,
    zoneId?: string
  ): Promise<FoSResult> {
    // Simulate Random Forest model calculation
    const fos = this.simulateRandomForest(features);
    
    // Calculate confidence based on feature quality
    const confidence = this.calculateConfidence(features);
    
    // Map FoS to risk level
    const riskLevel = this.fosToRiskLevel(fos);
    
    return {
      zoneId: zoneId || 'unknown',
      factorOfSafety: fos,
      riskLevel,
      confidence: confidence * this.config.confidenceAdjustment,
      calculatedAt: new Date(),
      modelVersion: this.config.modelVersion,
      features
    };
  }
  
  /**
   * Batch calculate FoS for multiple zones
   */
  async batchCalculateFoS(
    zonesWithFeatures: Array<{ zone: Zone; features: TopologicalFeatures }>,
    onProgress?: ProgressCallback
  ): Promise<FoSResult[]> {
    const results: FoSResult[] = [];
    const total = zonesWithFeatures.length;
    
    // Process in chunks for better performance
    const chunkSize = 50;
    
    for (let i = 0; i < zonesWithFeatures.length; i += chunkSize) {
      const chunk = zonesWithFeatures.slice(i, i + chunkSize);
      
      // Process chunk in parallel
      const chunkResults = await Promise.all(
        chunk.map(({ zone, features }) => 
          this.calculateFoS(features, zone.id)
        )
      );
      
      results.push(...chunkResults);
      
      // Report progress
      if (onProgress) {
        onProgress(Math.min(i + chunkSize, total), total);
      }
    }
    
    return results;
  }
  
  /**
   * Simulate Random Forest model calculation
   * This simulates the behavior of a trained Random Forest model
   */
  private simulateRandomForest(features: TopologicalFeatures): number {
    // Base FoS starts at 2.5 (safe)
    let fos = 2.5;
    
    // Apply feature weights (negative impacts reduce FoS)
    
    // Slope angle: Steeper = more dangerous
    const slopeImpact = (features.slopeAngle / 90) * this.featureWeights.slopeAngle;
    fos -= slopeImpact;
    
    // Slope height: Taller = more dangerous
    const heightImpact = Math.min(features.slopeHeight / 100, 1.0) * this.featureWeights.slopeHeight;
    fos -= heightImpact;
    
    // Deformation rate: Higher = more dangerous
    const deformationImpact = Math.min(features.deformationRate / 20, 1.0) * this.featureWeights.deformationRate;
    fos -= deformationImpact;
    
    // Rock type: Different strengths
    const rockTypeImpact = this.featureWeights.rockType[features.rockType] || 0;
    fos += rockTypeImpact; // Positive for strong rocks
    
    // Weathering: Higher = more dangerous
    const weatheringImpact = (features.weatheringDegree / 100) * this.featureWeights.weatheringDegree;
    fos -= weatheringImpact;
    
    // Joint spacing: Closer joints = more dangerous
    const jointImpact = (1 - Math.min(features.jointSpacing / 3, 1.0)) * this.featureWeights.jointSpacing;
    fos -= jointImpact;
    
    // Groundwater: Higher level (closer to surface) = more dangerous
    const groundwaterImpact = (1 - Math.min(features.groundwaterLevel / 30, 1.0)) * this.featureWeights.groundwaterLevel;
    fos -= groundwaterImpact;
    
    // Rainfall: Higher = more dangerous
    const rainfallImpact = Math.min(features.rainfallIntensity / 1500, 1.0) * this.featureWeights.rainfallIntensity;
    fos -= rainfallImpact;
    
    // Seismic activity: Higher = more dangerous
    const seismicImpact = (features.seismicActivity / 10) * this.featureWeights.seismicActivity;
    fos -= seismicImpact;
    
    // Add some realistic noise (±5%)
    const noise = (Math.random() - 0.5) * 0.1 * fos;
    fos += noise;
    
    // Clamp to realistic range (0.5 - 3.0)
    return Math.max(0.5, Math.min(3.0, fos));
  }
  
  /**
   * Calculate confidence score based on feature quality
   */
  private calculateConfidence(features: TopologicalFeatures): number {
    // Start with high confidence
    let confidence = 0.95;
    
    // Reduce confidence for extreme values (less certain)
    if (features.slopeAngle > 70 || features.slopeAngle < 10) {
      confidence -= 0.1;
    }
    
    if (features.deformationRate > 15) {
      confidence -= 0.1;
    }
    
    if (features.weatheringDegree > 80) {
      confidence -= 0.05;
    }
    
    if (features.seismicActivity > 7) {
      confidence -= 0.1;
    }
    
    // Ensure confidence is in valid range
    return Math.max(0.5, Math.min(1.0, confidence));
  }
  
  /**
   * Convert FoS value to risk level
   */
  fosToRiskLevel(fos: number): RiskLevel {
    const thresholds = this.config.customThresholds;
    
    if (fos < thresholds.critical) {
      return 'critical';
    } else if (fos < thresholds.high) {
      return 'high';
    } else if (fos < thresholds.medium) {
      return 'medium';
    } else if (fos < thresholds.low) {
      return 'low';
    } else {
      return 'safe';
    }
  }
  
  /**
   * Get default risk thresholds
   */
  private getDefaultThresholds(): RiskThresholds {
    return {
      critical: 1.0,   // FoS < 1.0 = Critical
      high: 1.5,       // FoS < 1.5 = High
      medium: 2.0,     // FoS < 2.0 = Medium
      low: 2.5         // FoS < 2.5 = Low
      // FoS >= 2.5 = Safe
    };
  }
  
  /**
   * Get feature weights (simulating Random Forest feature importance)
   */
  private getFeatureWeights(): FeatureWeights {
    return {
      slopeAngle: 0.8,        // High importance
      slopeHeight: 0.5,       // Medium importance
      deformationRate: 0.9,   // Very high importance
      rockType: {
        granite: 0.3,         // Strong rock (positive)
        limestone: 0.0,       // Medium rock (neutral)
        sandstone: -0.2       // Weak rock (negative)
      },
      weatheringDegree: 0.6,  // High importance
      jointSpacing: 0.4,      // Medium importance
      groundwaterLevel: 0.5,  // Medium importance
      rainfallIntensity: 0.3, // Low importance
      seismicActivity: 0.7    // High importance
    };
  }
  
  /**
   * Update risk thresholds
   */
  updateThresholds(thresholds: Partial<RiskThresholds>): void {
    this.config.customThresholds = {
      ...this.config.customThresholds,
      ...thresholds
    };
  }
  
  /**
   * Get current thresholds
   */
  getThresholds(): RiskThresholds {
    return { ...this.config.customThresholds };
  }
  
  /**
   * Get feature weights
   */
  getWeights(): FeatureWeights {
    return { ...this.featureWeights };
  }
  
  /**
   * Calculate statistics for a set of FoS results
   */
  calculateStatistics(results: FoSResult[]): {
    totalZones: number;
    averageFoS: number;
    minFoS: number;
    maxFoS: number;
    byRiskLevel: {
      safe: number;
      low: number;
      medium: number;
      high: number;
      critical: number;
    };
    averageConfidence: number;
  } {
    if (results.length === 0) {
      return {
        totalZones: 0,
        averageFoS: 0,
        minFoS: 0,
        maxFoS: 0,
        byRiskLevel: { safe: 0, low: 0, medium: 0, high: 0, critical: 0 },
        averageConfidence: 0
      };
    }
    
    const fosValues = results.map(r => r.factorOfSafety);
    const confidenceValues = results.map(r => r.confidence);
    
    const byRiskLevel = {
      safe: results.filter(r => r.riskLevel === 'safe').length,
      low: results.filter(r => r.riskLevel === 'low').length,
      medium: results.filter(r => r.riskLevel === 'medium').length,
      high: results.filter(r => r.riskLevel === 'high').length,
      critical: results.filter(r => r.riskLevel === 'critical').length
    };
    
    return {
      totalZones: results.length,
      averageFoS: fosValues.reduce((a, b) => a + b, 0) / fosValues.length,
      minFoS: Math.min(...fosValues),
      maxFoS: Math.max(...fosValues),
      byRiskLevel,
      averageConfidence: confidenceValues.reduce((a, b) => a + b, 0) / confidenceValues.length
    };
  }
  
  /**
   * Identify zones that need attention (high/critical risk)
   */
  identifyHighRiskZones(results: FoSResult[]): FoSResult[] {
    return results.filter(r => 
      r.riskLevel === 'high' || r.riskLevel === 'critical'
    ).sort((a, b) => a.factorOfSafety - b.factorOfSafety); // Lowest FoS first
  }
  
  /**
   * Compare two FoS results to detect changes
   */
  compareResults(previous: FoSResult, current: FoSResult): {
    fosChange: number;
    fosChangePercent: number;
    riskLevelChanged: boolean;
    riskIncreased: boolean;
    significantChange: boolean; // > 10% change
  } {
    const fosChange = current.factorOfSafety - previous.factorOfSafety;
    const fosChangePercent = (fosChange / previous.factorOfSafety) * 100;
    const riskLevelChanged = previous.riskLevel !== current.riskLevel;
    
    const riskLevels: RiskLevel[] = ['safe', 'low', 'medium', 'high', 'critical'];
    const prevIndex = riskLevels.indexOf(previous.riskLevel);
    const currIndex = riskLevels.indexOf(current.riskLevel);
    const riskIncreased = currIndex > prevIndex;
    
    const significantChange = Math.abs(fosChangePercent) > 10;
    
    return {
      fosChange,
      fosChangePercent,
      riskLevelChanged,
      riskIncreased,
      significantChange
    };
  }
}

// Singleton instance
let instance: FactorOfSafetyService | null = null;

export function getFactorOfSafetyService(config?: FoSConfig): FactorOfSafetyService {
  if (!instance) {
    instance = new FactorOfSafetyService(config);
  }
  return instance;
}
