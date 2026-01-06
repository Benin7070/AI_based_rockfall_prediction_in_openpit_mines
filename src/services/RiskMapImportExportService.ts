/**
 * Risk Map Import/Export Service
 * 
 * Handles importing and exporting risk map data in various formats:
 * - CSV
 * - JSON
 * - GeoJSON
 */

import type { RiskMapData, FoSResult, TopologicalFeatures, RiskLevel, MineArea, GridConfiguration } from '../shared/types';

/**
 * Import/Export formats
 */
export type ExportFormat = 'csv' | 'json' | 'geojson';

/**
 * Import result
 */
export interface ImportResult {
  success: boolean;
  riskMapData?: RiskMapData;
  errors: string[];
  warnings: string[];
  zonesImported: number;
}

/**
 * Export options
 */
export interface ExportOptions {
  format: ExportFormat;
  includeMetadata?: boolean;
  includeFeatures?: boolean;
  prettyPrint?: boolean;
}

/**
 * Validation result
 */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export class RiskMapImportExportService {
  /**
   * Import risk map from CSV
   */
  async importFromCSV(csvContent: string): Promise<ImportResult> {
    const errors: string[] = [];
    const warnings: string[] = [];
    
    try {
      // Parse CSV
      const lines = csvContent.trim().split('\n');
      
      if (lines.length < 2) {
        errors.push('CSV file must contain header and at least one data row');
        return { success: false, errors, warnings, zonesImported: 0 };
      }
      
      // Parse header
      const header = this.parseCSVLine(lines[0]);
      const requiredColumns = ['zoneId', 'factorOfSafety', 'riskLevel'];
      
      for (const col of requiredColumns) {
        if (!header.includes(col)) {
          errors.push(`Missing required column: ${col}`);
        }
      }
      
      if (errors.length > 0) {
        return { success: false, errors, warnings, zonesImported: 0 };
      }
      
      // Parse data rows
      const fosResults: FoSResult[] = [];
      
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        
        try {
          const values = this.parseCSVLine(line);
          const row: any = {};
          
          header.forEach((col, idx) => {
            row[col] = values[idx] || '';
          });
          
          // Validate and parse FoS result
          const result = this.parseCSVRow(row, i + 1);
          
          if (result.errors.length > 0) {
            errors.push(...result.errors);
          }
          
          if (result.warnings.length > 0) {
            warnings.push(...result.warnings);
          }
          
          if (result.fosResult) {
            fosResults.push(result.fosResult);
          }
        } catch (error) {
          errors.push(`Error parsing row ${i + 1}: ${error}`);
        }
      }
      
      if (fosResults.length === 0) {
        errors.push('No valid zones found in CSV');
        return { success: false, errors, warnings, zonesImported: 0 };
      }
      
      // Create risk map data
      const riskMapData = this.createRiskMapFromResults(fosResults);
      
      return {
        success: true,
        riskMapData,
        errors,
        warnings,
        zonesImported: fosResults.length
      };
    } catch (error) {
      errors.push(`Failed to parse CSV: ${error}`);
      return { success: false, errors, warnings, zonesImported: 0 };
    }
  }
  
  /**
   * Import risk map from JSON
   */
  async importFromJSON(jsonContent: string): Promise<ImportResult> {
    const errors: string[] = [];
    const warnings: string[] = [];
    
    try {
      const data = JSON.parse(jsonContent);
      
      // Validate structure
      const validation = this.validateJSONStructure(data);
      errors.push(...validation.errors);
      warnings.push(...validation.warnings);
      
      if (!validation.valid) {
        return { success: false, errors, warnings, zonesImported: 0 };
      }
      
      // Convert dates
      if (data.timestamp) {
        data.timestamp = new Date(data.timestamp);
      }
      
      if (data.zones) {
        data.zones.forEach((zone: any) => {
          if (zone.calculatedAt) {
            zone.calculatedAt = new Date(zone.calculatedAt);
          }
        });
      }
      
      return {
        success: true,
        riskMapData: data as RiskMapData,
        errors,
        warnings,
        zonesImported: data.zones?.length || 0
      };
    } catch (error) {
      errors.push(`Failed to parse JSON: ${error}`);
      return { success: false, errors, warnings, zonesImported: 0 };
    }
  }
  
  /**
   * Import risk map from GeoJSON
   */
  async importFromGeoJSON(geojsonContent: string): Promise<ImportResult> {
    const errors: string[] = [];
    const warnings: string[] = [];
    
    try {
      const geojson = JSON.parse(geojsonContent);
      
      if (geojson.type !== 'FeatureCollection') {
        errors.push('GeoJSON must be a FeatureCollection');
        return { success: false, errors, warnings, zonesImported: 0 };
      }
      
      if (!geojson.features || !Array.isArray(geojson.features)) {
        errors.push('GeoJSON must contain features array');
        return { success: false, errors, warnings, zonesImported: 0 };
      }
      
      // Parse features
      const fosResults: FoSResult[] = [];
      
      for (let i = 0; i < geojson.features.length; i++) {
        const feature = geojson.features[i];
        
        try {
          const result = this.parseGeoJSONFeature(feature, i);
          
          if (result.errors.length > 0) {
            errors.push(...result.errors);
          }
          
          if (result.warnings.length > 0) {
            warnings.push(...result.warnings);
          }
          
          if (result.fosResult) {
            fosResults.push(result.fosResult);
          }
        } catch (error) {
          errors.push(`Error parsing feature ${i}: ${error}`);
        }
      }
      
      if (fosResults.length === 0) {
        errors.push('No valid zones found in GeoJSON');
        return { success: false, errors, warnings, zonesImported: 0 };
      }
      
      // Create risk map data
      const riskMapData = this.createRiskMapFromResults(fosResults);
      
      return {
        success: true,
        riskMapData,
        errors,
        warnings,
        zonesImported: fosResults.length
      };
    } catch (error) {
      errors.push(`Failed to parse GeoJSON: ${error}`);
      return { success: false, errors, warnings, zonesImported: 0 };
    }
  }
  
  /**
   * Export risk map to CSV
   */
  async exportToCSV(riskMapData: RiskMapData, includeFeatures: boolean = false): Promise<string> {
    const lines: string[] = [];
    
    // Header
    const header = [
      'zoneId',
      'factorOfSafety',
      'riskLevel',
      'confidence',
      'calculatedAt',
      'modelVersion'
    ];
    
    if (includeFeatures) {
      header.push(
        'slopeAngle',
        'slopeLength',
        'slopeHeight',
        'deformationRate',
        'rockType',
        'weatheringDegree',
        'jointSpacing',
        'groundwaterLevel',
        'rainfallIntensity',
        'seismicActivity'
      );
    }
    
    lines.push(header.join(','));
    
    // Data rows
    for (const zone of riskMapData.zones) {
      const row = [
        zone.zoneId,
        zone.factorOfSafety.toFixed(3),
        zone.riskLevel,
        zone.confidence.toFixed(3),
        zone.calculatedAt.toISOString(),
        zone.modelVersion
      ];
      
      if (includeFeatures) {
        row.push(
          zone.features.slopeAngle.toFixed(2),
          zone.features.slopeLength.toFixed(2),
          zone.features.slopeHeight.toFixed(2),
          zone.features.deformationRate.toFixed(2),
          zone.features.rockType,
          zone.features.weatheringDegree.toFixed(2),
          zone.features.jointSpacing.toFixed(2),
          zone.features.groundwaterLevel.toFixed(2),
          zone.features.rainfallIntensity.toFixed(2),
          zone.features.seismicActivity.toFixed(2)
        );
      }
      
      lines.push(row.join(','));
    }
    
    return lines.join('\n');
  }
  
  /**
   * Export risk map to JSON
   */
  async exportToJSON(riskMapData: RiskMapData, prettyPrint: boolean = true): Promise<string> {
    return JSON.stringify(riskMapData, null, prettyPrint ? 2 : 0);
  }
  
  /**
   * Export risk map to GeoJSON
   */
  async exportToGeoJSON(riskMapData: RiskMapData): Promise<string> {
    const features = riskMapData.zones.map(zone => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [zone.features.slopeAngle, zone.features.slopeLength] // Placeholder coordinates
      },
      properties: {
        zoneId: zone.zoneId,
        factorOfSafety: zone.factorOfSafety,
        riskLevel: zone.riskLevel,
        confidence: zone.confidence,
        calculatedAt: zone.calculatedAt.toISOString(),
        modelVersion: zone.modelVersion,
        features: zone.features
      }
    }));
    
    const geojson = {
      type: 'FeatureCollection',
      features,
      metadata: {
        timestamp: riskMapData.timestamp.toISOString(),
        modelVersion: riskMapData.modelVersion,
        dataSource: riskMapData.dataSource,
        statistics: riskMapData.statistics
      }
    };
    
    return JSON.stringify(geojson, null, 2);
  }
  
  /**
   * Export with options
   */
  async export(riskMapData: RiskMapData, options: ExportOptions): Promise<string> {
    switch (options.format) {
      case 'csv':
        return this.exportToCSV(riskMapData, options.includeFeatures ?? false);
      case 'json':
        return this.exportToJSON(riskMapData, options.prettyPrint ?? true);
      case 'geojson':
        return this.exportToGeoJSON(riskMapData);
      default:
        throw new Error(`Unsupported export format: ${options.format}`);
    }
  }
  
  /**
   * Validate FoS value
   */
  private validateFoS(fos: number): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    
    if (isNaN(fos)) {
      errors.push('Factor of Safety must be a number');
    } else if (fos < 0.5 || fos > 3.0) {
      warnings.push(`Factor of Safety ${fos} is outside typical range (0.5-3.0)`);
    }
    
    return { valid: errors.length === 0, errors, warnings };
  }
  
  /**
   * Validate risk level
   */
  private validateRiskLevel(riskLevel: string): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    
    const validLevels: RiskLevel[] = ['safe', 'low', 'medium', 'high', 'very-high', 'critical'];
    
    if (!validLevels.includes(riskLevel as RiskLevel)) {
      errors.push(`Invalid risk level: ${riskLevel}. Must be one of: ${validLevels.join(', ')}`);
    }
    
    return { valid: errors.length === 0, errors, warnings };
  }
  
  /**
   * Parse CSV line
   */
  private parseCSVLine(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    
    result.push(current.trim());
    return result;
  }
  
  /**
   * Parse CSV row to FoS result
   */
  private parseCSVRow(row: any, lineNumber: number): {
    fosResult?: FoSResult;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];
    
    // Parse FoS
    const fos = parseFloat(row.factorOfSafety);
    const fosValidation = this.validateFoS(fos);
    errors.push(...fosValidation.errors.map(e => `Line ${lineNumber}: ${e}`));
    warnings.push(...fosValidation.warnings.map(w => `Line ${lineNumber}: ${w}`));
    
    // Parse risk level
    const riskLevelValidation = this.validateRiskLevel(row.riskLevel);
    errors.push(...riskLevelValidation.errors.map(e => `Line ${lineNumber}: ${e}`));
    
    if (errors.length > 0) {
      return { errors, warnings };
    }
    
    // Create FoS result with minimal features
    const fosResult: FoSResult = {
      zoneId: row.zoneId || `zone_${lineNumber}`,
      factorOfSafety: fos,
      riskLevel: row.riskLevel as RiskLevel,
      confidence: parseFloat(row.confidence) || 0.9,
      calculatedAt: row.calculatedAt ? new Date(row.calculatedAt) : new Date(),
      modelVersion: row.modelVersion || 'imported',
      features: this.parseFeatures(row)
    };
    
    return { fosResult, errors, warnings };
  }
  
  /**
   * Parse features from row
   */
  private parseFeatures(row: any): TopologicalFeatures {
    return {
      slopeAngle: parseFloat(row.slopeAngle) || 0,
      slopeLength: parseFloat(row.slopeLength) || 0,
      slopeHeight: parseFloat(row.slopeHeight) || 0,
      deformationRate: parseFloat(row.deformationRate) || 0,
      rockType: row.rockType || 'unknown',
      weatheringDegree: parseFloat(row.weatheringDegree) || 0,
      jointSpacing: parseFloat(row.jointSpacing) || 0,
      groundwaterLevel: parseFloat(row.groundwaterLevel) || 0,
      rainfallIntensity: parseFloat(row.rainfallIntensity) || 0,
      seismicActivity: parseFloat(row.seismicActivity) || 0
    };
  }
  
  /**
   * Parse GeoJSON feature
   */
  private parseGeoJSONFeature(feature: any, index: number): {
    fosResult?: FoSResult;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];
    
    if (!feature.properties) {
      errors.push(`Feature ${index}: Missing properties`);
      return { errors, warnings };
    }
    
    const props = feature.properties;
    
    // Validate FoS
    const fos = parseFloat(props.factorOfSafety);
    const fosValidation = this.validateFoS(fos);
    errors.push(...fosValidation.errors.map(e => `Feature ${index}: ${e}`));
    warnings.push(...fosValidation.warnings.map(w => `Feature ${index}: ${w}`));
    
    // Validate risk level
    const riskLevelValidation = this.validateRiskLevel(props.riskLevel);
    errors.push(...riskLevelValidation.errors.map(e => `Feature ${index}: ${e}`));
    
    if (errors.length > 0) {
      return { errors, warnings };
    }
    
    const fosResult: FoSResult = {
      zoneId: props.zoneId || `zone_${index}`,
      factorOfSafety: fos,
      riskLevel: props.riskLevel as RiskLevel,
      confidence: parseFloat(props.confidence) || 0.9,
      calculatedAt: props.calculatedAt ? new Date(props.calculatedAt) : new Date(),
      modelVersion: props.modelVersion || 'imported',
      features: props.features || this.parseFeatures(props)
    };
    
    return { fosResult, errors, warnings };
  }
  
  /**
   * Validate JSON structure
   */
  private validateJSONStructure(data: any): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    
    if (!data.zones || !Array.isArray(data.zones)) {
      errors.push('JSON must contain zones array');
    }
    
    if (!data.timestamp) {
      warnings.push('Missing timestamp');
    }
    
    if (!data.modelVersion) {
      warnings.push('Missing modelVersion');
    }
    
    return { valid: errors.length === 0, errors, warnings };
  }
  
  /**
   * Create risk map data from FoS results
   */
  private createRiskMapFromResults(fosResults: FoSResult[]): RiskMapData {
    // Calculate statistics
    const safeZones = fosResults.filter(r => r.riskLevel === 'safe').length;
    const lowRiskZones = fosResults.filter(r => r.riskLevel === 'low').length;
    const mediumRiskZones = fosResults.filter(r => r.riskLevel === 'medium').length;
    const highRiskZones = fosResults.filter(r => r.riskLevel === 'high').length;
    const criticalZones = fosResults.filter(r => r.riskLevel === 'critical' || r.riskLevel === 'very-high').length;
    
    const avgFoS = fosResults.reduce((sum, r) => sum + r.factorOfSafety, 0) / fosResults.length;
    
    return {
      id: `imported_${Date.now()}`,
      timestamp: new Date(),
      modelVersion: fosResults[0]?.modelVersion || 'imported',
      dataSource: 'manual',
      mineArea: this.createDefaultMineArea(),
      gridConfig: this.createDefaultGridConfig(fosResults.length),
      zones: fosResults,
      statistics: {
        totalZones: fosResults.length,
        criticalZones,
        highRiskZones,
        mediumRiskZones,
        lowRiskZones,
        safeZones,
        averageFoS: avgFoS,
        minFoS: Math.min(...fosResults.map(r => r.factorOfSafety)),
        maxFoS: Math.max(...fosResults.map(r => r.factorOfSafety))
      }
    };
  }
  
  /**
   * Create default mine area
   */
  private createDefaultMineArea(): MineArea {
    return {
      id: 'imported',
      name: 'Imported Mine Area',
      bounds: {
        north: 40.5300,
        south: 40.5200,
        east: -112.1400,
        west: -112.1600
      },
      centerPoint: [40.5250, -112.1500],
      area: 7.7
    };
  }
  
  /**
   * Create default grid config
   */
  private createDefaultGridConfig(totalZones: number): GridConfiguration {
    const cellSize = 100;
    const cols = Math.ceil(Math.sqrt(totalZones));
    const rows = Math.ceil(totalZones / cols);
    
    return {
      cellSize,
      rows,
      cols,
      totalZones
    };
  }
}

// Singleton instance
let instance: RiskMapImportExportService | null = null;

export function getRiskMapImportExportService(): RiskMapImportExportService {
  if (!instance) {
    instance = new RiskMapImportExportService();
  }
  return instance;
}
