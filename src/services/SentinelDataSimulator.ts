/**
 * Sentinel Data Simulator Service
 * 
 * Simulates satellite-derived topological features for zones.
 * In production, this would be replaced with actual Sentinel satellite data API.
 */

import type { Zone, TopologicalFeatures } from '../shared/types';

/**
 * Simulation configuration
 */
export interface SimulationConfig {
  baselineDepth?: number;        // Average mine depth in meters (default: 150)
  depthVariation?: number;       // Depth variation range (default: 50)
  deformationTrend?: number;     // Annual deformation trend mm/year (default: 5)
  weatheringRate?: number;       // Annual weathering increase (default: 2)
  spatialCorrelation?: number;   // Spatial correlation factor 0-1 (default: 0.7)
  temporalNoise?: number;        // Temporal noise factor 0-1 (default: 0.1)
}

/**
 * Rock type distribution
 */
interface RockTypeDistribution {
  type: string;
  probability: number;
  slopeRange: [number, number];
  weatheringRate: number;
}

export class SentinelDataSimulator {
  private config: Required<SimulationConfig>;
  private rockTypes: RockTypeDistribution[];
  private previousFeatures: Map<string, TopologicalFeatures>;
  private simulationTime: number; // Days since start
  
  constructor(config: SimulationConfig = {}) {
    this.config = {
      baselineDepth: config.baselineDepth || 150,
      depthVariation: config.depthVariation || 50,
      deformationTrend: config.deformationTrend || 5,
      weatheringRate: config.weatheringRate || 2,
      spatialCorrelation: config.spatialCorrelation || 0.7,
      temporalNoise: config.temporalNoise || 0.1
    };
    
    this.rockTypes = [
      {
        type: 'granite',
        probability: 0.4,
        slopeRange: [35, 60],
        weatheringRate: 0.5
      },
      {
        type: 'limestone',
        probability: 0.35,
        slopeRange: [25, 50],
        weatheringRate: 1.5
      },
      {
        type: 'sandstone',
        probability: 0.25,
        slopeRange: [20, 45],
        weatheringRate: 2.0
      }
    ];
    
    this.previousFeatures = new Map();
    this.simulationTime = 0;
  }
  
  /**
   * Generate simulated topological data for a zone
   */
  async generateTopologicalData(zone: Zone): Promise<TopologicalFeatures> {
    // Extract lat/lon from zone coordinates
    let lat: number, lon: number;
    if (Array.isArray(zone.coordinates[0])) {
      // Polygon format: [[lat, lon], ...]
      [lat, lon] = zone.coordinates[0] as [number, number];
    } else {
      // Point format: [lat, lon]
      [lat, lon] = zone.coordinates as [number, number];
    }
    
    // Determine rock type based on position (clustered)
    const rockType = this.determineRockType(lat, lon);
    const rockTypeInfo = this.rockTypes.find(r => r.type === rockType)!;
    
    // Generate slope characteristics
    const slopeAngle = this.generateSlopeAngle(lat, lon, rockTypeInfo);
    const slopeLength = this.generateSlopeLength(slopeAngle);
    const slopeHeight = this.generateSlopeHeight(slopeAngle, slopeLength);
    
    // Generate deformation (initial)
    const deformationRate = this.generateDeformationRate(slopeAngle, rockType);
    
    // Generate environmental factors
    const weatheringDegree = this.generateWeatheringDegree(rockType, this.simulationTime);
    const jointSpacing = this.generateJointSpacing(rockType);
    const groundwaterLevel = this.generateGroundwaterLevel(lat, lon);
    const rainfallIntensity = this.generateRainfallIntensity(lat, lon);
    const seismicActivity = this.generateSeismicActivity(lat, lon);
    
    const features: TopologicalFeatures = {
      slopeAngle,
      slopeLength,
      slopeHeight,
      deformationRate,
      rockType,
      weatheringDegree,
      jointSpacing,
      groundwaterLevel,
      rainfallIntensity,
      seismicActivity
    };
    
    // Store for future updates
    this.previousFeatures.set(zone.id, features);
    
    return features;
  }
  
  /**
   * Simulate data update (as if new satellite pass)
   */
  async simulateDataUpdate(zones: Zone[]): Promise<Map<string, TopologicalFeatures>> {
    // Advance simulation time (6 days)
    this.simulationTime += 6;
    
    const updatedFeatures = new Map<string, TopologicalFeatures>();
    
    // First pass: update all zones
    for (const zone of zones) {
      const previous = this.previousFeatures.get(zone.id);
      
      if (previous) {
        // Update existing features with realistic variations
        const updated = this.applyTemporalVariation(previous, zone);
        updatedFeatures.set(zone.id, updated);
      } else {
        // Generate new features
        const features = await this.generateTopologicalData(zone);
        updatedFeatures.set(zone.id, features);
      }
    }
    
    // Second pass: apply spatial correlation
    this.applySpatialCorrelation(zones, updatedFeatures);
    
    // Store updated features
    for (const [zoneId, features] of updatedFeatures) {
      this.previousFeatures.set(zoneId, features);
    }
    
    return updatedFeatures;
  }
  
  /**
   * Apply spatial correlation between neighboring zones
   */
  private applySpatialCorrelation(
    zones: Zone[],
    features: Map<string, TopologicalFeatures>
  ): void {
    const correlation = this.config.spatialCorrelation;
    
    for (const zone of zones) {
      const zoneFeatures = features.get(zone.id);
      if (!zoneFeatures || !zone.metadata?.gridRow || !zone.metadata?.gridCol) {
        continue;
      }
      
      // Find neighboring zones
      const neighbors = this.findNeighbors(zone, zones);
      if (neighbors.length === 0) continue;
      
      // Average neighbor deformation
      let avgDeformation = 0;
      let avgWeathering = 0;
      let count = 0;
      
      for (const neighbor of neighbors) {
        const neighborFeatures = features.get(neighbor.id);
        if (neighborFeatures) {
          avgDeformation += neighborFeatures.deformationRate;
          avgWeathering += neighborFeatures.weatheringDegree;
          count++;
        }
      }
      
      if (count > 0) {
        avgDeformation /= count;
        avgWeathering /= count;
        
        // Apply correlation (blend with neighbors)
        zoneFeatures.deformationRate = 
          zoneFeatures.deformationRate * (1 - correlation) + 
          avgDeformation * correlation;
        
        zoneFeatures.weatheringDegree = 
          zoneFeatures.weatheringDegree * (1 - correlation) + 
          avgWeathering * correlation;
      }
    }
  }
  
  /**
   * Find neighboring zones
   */
  private findNeighbors(zone: Zone, allZones: Zone[]): Zone[] {
    if (!zone.metadata?.gridRow || !zone.metadata?.gridCol) {
      return [];
    }
    
    const { gridRow, gridCol } = zone.metadata;
    const neighbors: Zone[] = [];
    
    for (const other of allZones) {
      if (other.id === zone.id) continue;
      if (!other.metadata?.gridRow || !other.metadata?.gridCol) continue;
      
      const rowDiff = Math.abs(other.metadata.gridRow - gridRow);
      const colDiff = Math.abs(other.metadata.gridCol - gridCol);
      
      // Adjacent zones (including diagonals)
      if (rowDiff <= 1 && colDiff <= 1) {
        neighbors.push(other);
      }
    }
    
    return neighbors;
  }
  
  /**
   * Apply temporal variation to features
   */
  private applyTemporalVariation(
    previous: TopologicalFeatures,
    zone: Zone
  ): TopologicalFeatures {
    const daysSinceStart = this.simulationTime;
    const yearsSinceStart = daysSinceStart / 365;
    
    // Deformation increases with trend + random walk
    const deformationTrend = this.config.deformationTrend * yearsSinceStart;
    const deformationNoise = this.randomWalk(previous.deformationRate, 0.5);
    const newDeformation = Math.max(0, previous.deformationRate + deformationTrend + deformationNoise);
    
    // Weathering increases over time
    const weatheringIncrease = this.config.weatheringRate * yearsSinceStart;
    const rockTypeInfo = this.rockTypes.find(r => r.type === previous.rockType)!;
    const weatheringNoise = this.random(-1, 1);
    const newWeathering = Math.min(100, Math.max(0, 
      previous.weatheringDegree + weatheringIncrease * rockTypeInfo.weatheringRate + weatheringNoise
    ));
    
    // Groundwater varies seasonally
    const seasonalVariation = Math.sin((daysSinceStart / 365) * 2 * Math.PI) * 2;
    const newGroundwater = Math.max(0, previous.groundwaterLevel + seasonalVariation + this.random(-0.5, 0.5));
    
    // Rainfall varies
    const newRainfall = Math.max(0, previous.rainfallIntensity + this.random(-50, 50));
    
    // Seismic activity occasional spikes
    const seismicSpike = Math.random() < 0.05 ? this.random(2, 5) : 0;
    const newSeismic = Math.min(10, Math.max(0, previous.seismicActivity + seismicSpike + this.random(-0.5, 0.5)));
    
    // Slope characteristics remain mostly stable
    const slopeNoise = this.random(-0.5, 0.5);
    const newSlopeAngle = Math.min(90, Math.max(0, previous.slopeAngle + slopeNoise));
    
    return {
      slopeAngle: newSlopeAngle,
      slopeLength: previous.slopeLength, // Stable
      slopeHeight: previous.slopeHeight, // Stable
      deformationRate: newDeformation,
      rockType: previous.rockType, // Stable
      weatheringDegree: newWeathering,
      jointSpacing: previous.jointSpacing, // Stable
      groundwaterLevel: newGroundwater,
      rainfallIntensity: newRainfall,
      seismicActivity: newSeismic
    };
  }
  
  /**
   * Determine rock type based on position (clustered)
   */
  private determineRockType(lat: number, lon: number): string {
    // Use position to create clusters
    const hash = Math.abs(Math.sin(lat * 1000) * Math.cos(lon * 1000));
    
    let cumulative = 0;
    for (const rockType of this.rockTypes) {
      cumulative += rockType.probability;
      if (hash < cumulative) {
        return rockType.type;
      }
    }
    
    return this.rockTypes[0].type;
  }
  
  /**
   * Generate slope angle based on position and rock type
   */
  private generateSlopeAngle(lat: number, lon: number, rockType: RockTypeDistribution): number {
    const [min, max] = rockType.slopeRange;
    
    // Base angle from rock type range
    const baseAngle = this.random(min, max);
    
    // Add position-based variation (deeper zones = steeper)
    const depthFactor = Math.abs(Math.sin(lat * 100)) * 10;
    
    return Math.min(90, Math.max(0, baseAngle + depthFactor));
  }
  
  /**
   * Generate slope length
   */
  private generateSlopeLength(slopeAngle: number): number {
    // Steeper slopes tend to be shorter
    const baseLengthMin = 50;
    const baseLengthMax = 200;
    const angleFactor = 1 - (slopeAngle / 90);
    
    return this.random(
      baseLengthMin,
      baseLengthMin + (baseLengthMax - baseLengthMin) * angleFactor
    );
  }
  
  /**
   * Generate slope height
   */
  private generateSlopeHeight(slopeAngle: number, slopeLength: number): number {
    // Height = length * sin(angle)
    const angleRad = (slopeAngle * Math.PI) / 180;
    return slopeLength * Math.sin(angleRad);
  }
  
  /**
   * Generate deformation rate
   */
  private generateDeformationRate(slopeAngle: number, rockType: string): number {
    // Steeper slopes and softer rocks deform more
    const baseRate = this.random(1, 10);
    const slopeFactor = slopeAngle / 45; // Normalized to 45°
    const rockFactor = rockType === 'sandstone' ? 1.5 : rockType === 'limestone' ? 1.2 : 1.0;
    
    return baseRate * slopeFactor * rockFactor;
  }
  
  /**
   * Generate weathering degree
   */
  private generateWeatheringDegree(rockType: string, daysSinceStart: number): number {
    const rockTypeInfo = this.rockTypes.find(r => r.type === rockType)!;
    const baseWeathering = this.random(10, 40);
    const timeWeathering = (daysSinceStart / 365) * this.config.weatheringRate * rockTypeInfo.weatheringRate;
    
    return Math.min(100, baseWeathering + timeWeathering);
  }
  
  /**
   * Generate joint spacing
   */
  private generateJointSpacing(rockType: string): number {
    // Joint spacing varies by rock type
    const ranges = {
      granite: [1.0, 3.0],
      limestone: [0.5, 2.0],
      sandstone: [0.3, 1.5]
    };
    
    const [min, max] = ranges[rockType as keyof typeof ranges] || [0.5, 2.0];
    return this.random(min, max);
  }
  
  /**
   * Generate groundwater level
   */
  private generateGroundwaterLevel(lat: number, lon: number): number {
    // Varies by position (topography)
    const baseLevelMin = 5;
    const baseLevelMax = 30;
    const positionFactor = Math.abs(Math.sin(lat * 50) * Math.cos(lon * 50));
    
    return baseLevelMin + positionFactor * (baseLevelMax - baseLevelMin);
  }
  
  /**
   * Generate rainfall intensity
   */
  private generateRainfallIntensity(lat: number, lon: number): number {
    // Regional rainfall pattern
    const baseRainfall = 800; // mm/year
    const variation = 200;
    const regionalFactor = Math.abs(Math.sin(lat * 10));
    
    return baseRainfall + regionalFactor * variation;
  }
  
  /**
   * Generate seismic activity
   */
  private generateSeismicActivity(lat: number, lon: number): number {
    // Low baseline with occasional activity
    const baseline = this.random(0, 2);
    const regionalFactor = Math.abs(Math.sin(lat * 20) * Math.cos(lon * 20));
    
    return baseline + regionalFactor * 3;
  }
  
  /**
   * Random walk for time series
   */
  private randomWalk(current: number, stepSize: number): number {
    return this.random(-stepSize, stepSize);
  }
  
  /**
   * Generate random number in range
   */
  private random(min: number, max: number): number {
    return min + Math.random() * (max - min);
  }
  
  /**
   * Reset simulation time
   */
  resetSimulation(): void {
    this.simulationTime = 0;
    this.previousFeatures.clear();
  }
  
  /**
   * Get simulation time in days
   */
  getSimulationTime(): number {
    return this.simulationTime;
  }
  
  /**
   * Get all stored features
   */
  getAllFeatures(): Map<string, TopologicalFeatures> {
    return new Map(this.previousFeatures);
  }
}

// Singleton instance
let instance: SentinelDataSimulator | null = null;

export function getSentinelDataSimulator(config?: SimulationConfig): SentinelDataSimulator {
  if (!instance) {
    instance = new SentinelDataSimulator(config);
  }
  return instance;
}
