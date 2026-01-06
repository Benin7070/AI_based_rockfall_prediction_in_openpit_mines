/**
 * DataService - Main data access layer
 * Provides CRUD operations for all database tables
 */

import { Database as DatabaseType } from 'better-sqlite3';
import { initializeDatabase, backupDatabase } from './database/init';
import type {
  Zone,
  SensorDeployment,
  EnvironmentalReading,
  RadarReading,
  RockfallPrediction,
  SystemLog,
  RiskMapData,
  FoSResult,
  TopologicalFeatures,
  RiskMapSchedule,
  RiskMapHistoryRecord,
  RiskLevel
} from '../shared/types';

export interface DataServiceConfig {
  databasePath: string;
  verbose?: boolean;
}

export class DataService {
  private db: DatabaseType;
  private static instance: DataService | null = null;

  private constructor(config: DataServiceConfig) {
    this.db = initializeDatabase({
      path: config.databasePath,
      verbose: config.verbose
    });
  }

  /**
   * Get singleton instance
   */
  static getInstance(config?: DataServiceConfig): DataService {
    if (!DataService.instance) {
      if (!config) {
        throw new Error('DataService must be initialized with config on first call');
      }
      DataService.instance = new DataService(config);
    }
    return DataService.instance;
  }

  /**
   * Close database connection
   */
  close(): void {
    if (this.db) {
      this.db.close();
      DataService.instance = null;
    }
  }

  /**
   * Create database backup
   */
  backup(backupPath: string): void {
    backupDatabase(this.db, backupPath);
  }

  // ==================== ZONES ====================

  /**
   * Create a new zone
   */
  createZone(zone: Omit<Zone, 'lastUpdated'>): Zone {
    const stmt = this.db.prepare(`
      INSERT INTO zones (id, name, coordinates, risk_level, risk_score)
      VALUES (?, ?, ?, ?, ?)
    `);

    try {
      stmt.run(
        zone.id,
        zone.name,
        JSON.stringify(zone.coordinates),
        zone.riskLevel,
        zone.riskScore
      );

      return this.getZone(zone.id)!;
    } catch (error) {
      this.logError('createZone', error);
      throw error;
    }
  }

  /**
   * Get zone by ID
   */
  getZone(id: string): Zone | null {
    const stmt = this.db.prepare('SELECT * FROM zones WHERE id = ?');
    const row = stmt.get(id) as any;

    if (!row) return null;

    return {
      id: row.id,
      name: row.name,
      coordinates: JSON.parse(row.coordinates),
      riskLevel: row.risk_level,
      riskScore: row.risk_score,
      lastUpdated: new Date(row.last_updated),
      deployedSensors: this.getSensorDeploymentsByZone(row.id).map(d => d.id)
    };
  }

  /**
   * Get all zones
   */
  getAllZones(): Zone[] {
    const stmt = this.db.prepare('SELECT * FROM zones ORDER BY name');
    const rows = stmt.all() as any[];

    return rows.map(row => ({
      id: row.id,
      name: row.name,
      coordinates: JSON.parse(row.coordinates),
      riskLevel: row.risk_level,
      riskScore: row.risk_score,
      lastUpdated: new Date(row.last_updated),
      deployedSensors: this.getSensorDeploymentsByZone(row.id).map(d => d.id)
    }));
  }

  /**
   * Update zone
   */
  updateZone(id: string, updates: Partial<Omit<Zone, 'id' | 'deployedSensors'>>): Zone | null {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.name !== undefined) {
      fields.push('name = ?');
      values.push(updates.name);
    }
    if (updates.coordinates !== undefined) {
      fields.push('coordinates = ?');
      values.push(JSON.stringify(updates.coordinates));
    }
    if (updates.riskLevel !== undefined) {
      fields.push('risk_level = ?');
      values.push(updates.riskLevel);
    }
    if (updates.riskScore !== undefined) {
      fields.push('risk_score = ?');
      values.push(updates.riskScore);
    }

    if (fields.length === 0) return this.getZone(id);

    fields.push('last_updated = CURRENT_TIMESTAMP');
    values.push(id);

    const stmt = this.db.prepare(`
      UPDATE zones SET ${fields.join(', ')} WHERE id = ?
    `);

    try {
      stmt.run(...values);
      return this.getZone(id);
    } catch (error) {
      this.logError('updateZone', error);
      throw error;
    }
  }

  /**
   * Delete zone
   */
  deleteZone(id: string): boolean {
    const stmt = this.db.prepare('DELETE FROM zones WHERE id = ?');
    try {
      const result = stmt.run(id);
      return result.changes > 0;
    } catch (error) {
      this.logError('deleteZone', error);
      throw error;
    }
  }

  // ==================== SENSOR DEPLOYMENTS ====================

  /**
   * Create sensor deployment
   */
  createSensorDeployment(deployment: Omit<SensorDeployment, 'deployedAt' | 'lastSeen'>): SensorDeployment {
    const stmt = this.db.prepare(`
      INSERT INTO sensor_deployments (id, zone_id, module_type, ip_address, status, configuration)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    try {
      stmt.run(
        deployment.id,
        deployment.zoneId,
        deployment.moduleType,
        deployment.ipAddress,
        deployment.status,
        JSON.stringify(deployment.configuration)
      );

      return this.getSensorDeployment(deployment.id)!;
    } catch (error) {
      this.logError('createSensorDeployment', error);
      throw error;
    }
  }

  /**
   * Get sensor deployment by ID
   */
  getSensorDeployment(id: string): SensorDeployment | null {
    const stmt = this.db.prepare('SELECT * FROM sensor_deployments WHERE id = ?');
    const row = stmt.get(id) as any;

    if (!row) return null;

    return {
      id: row.id,
      zoneId: row.zone_id,
      moduleType: row.module_type,
      ipAddress: row.ip_address,
      deployedAt: new Date(row.deployed_at),
      status: row.status,
      lastSeen: row.last_seen ? new Date(row.last_seen) : new Date(),
      configuration: JSON.parse(row.configuration || '{}')
    };
  }

  /**
   * Get all sensor deployments for a zone
   */
  getSensorDeploymentsByZone(zoneId: string): SensorDeployment[] {
    const stmt = this.db.prepare('SELECT * FROM sensor_deployments WHERE zone_id = ?');
    const rows = stmt.all(zoneId) as any[];

    return rows.map(row => ({
      id: row.id,
      zoneId: row.zone_id,
      moduleType: row.module_type,
      ipAddress: row.ip_address,
      deployedAt: new Date(row.deployed_at),
      status: row.status,
      lastSeen: row.last_seen ? new Date(row.last_seen) : new Date(),
      configuration: JSON.parse(row.configuration || '{}')
    }));
  }

  /**
   * Get all sensor deployments
   */
  getAllSensorDeployments(): SensorDeployment[] {
    const stmt = this.db.prepare('SELECT * FROM sensor_deployments ORDER BY deployed_at DESC');
    const rows = stmt.all() as any[];

    return rows.map(row => ({
      id: row.id,
      zoneId: row.zone_id,
      moduleType: row.module_type,
      ipAddress: row.ip_address,
      deployedAt: new Date(row.deployed_at),
      status: row.status,
      lastSeen: row.last_seen ? new Date(row.last_seen) : new Date(),
      configuration: JSON.parse(row.configuration || '{}')
    }));
  }

  /**
   * Update sensor deployment
   */
  updateSensorDeployment(
    id: string,
    updates: Partial<Omit<SensorDeployment, 'id' | 'zoneId' | 'deployedAt'>>
  ): SensorDeployment | null {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.status !== undefined) {
      fields.push('status = ?');
      values.push(updates.status);
    }
    if (updates.ipAddress !== undefined) {
      fields.push('ip_address = ?');
      values.push(updates.ipAddress);
    }
    if (updates.configuration !== undefined) {
      fields.push('configuration = ?');
      values.push(JSON.stringify(updates.configuration));
    }
    if (updates.lastSeen !== undefined) {
      fields.push('last_seen = ?');
      values.push(updates.lastSeen.toISOString());
    }

    if (fields.length === 0) return this.getSensorDeployment(id);

    values.push(id);

    const stmt = this.db.prepare(`
      UPDATE sensor_deployments SET ${fields.join(', ')} WHERE id = ?
    `);

    try {
      stmt.run(...values);
      return this.getSensorDeployment(id);
    } catch (error) {
      this.logError('updateSensorDeployment', error);
      throw error;
    }
  }

  /**
   * Delete sensor deployment
   */
  deleteSensorDeployment(id: string): boolean {
    const stmt = this.db.prepare('DELETE FROM sensor_deployments WHERE id = ?');
    try {
      const result = stmt.run(id);
      return result.changes > 0;
    } catch (error) {
      this.logError('deleteSensorDeployment', error);
      throw error;
    }
  }

  // ==================== ENVIRONMENTAL READINGS ====================

  /**
   * Create environmental reading
   */
  createEnvironmentalReading(reading: Omit<EnvironmentalReading, 'id' | 'timestamp'>): number {
    const stmt = this.db.prepare(`
      INSERT INTO environmental_readings (
        deployment_id, temperature_bmp, temperature_mpu, pressure, soil_moisture,
        accel_x, accel_y, accel_z, gyro_x, gyro_y, gyro_z, wifi_rssi
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    try {
      const result = stmt.run(
        reading.deploymentId,
        reading.temperatureBmp,
        reading.temperatureMpu,
        reading.pressure,
        reading.soilMoisture,
        reading.accelX,
        reading.accelY,
        reading.accelZ,
        reading.gyroX,
        reading.gyroY,
        reading.gyroZ,
        reading.wifiRssi
      );

      return result.lastInsertRowid as number;
    } catch (error) {
      this.logError('createEnvironmentalReading', error);
      throw error;
    }
  }

  /**
   * Get environmental readings for a deployment
   */
  getEnvironmentalReadings(
    deploymentId: string,
    limit: number = 100,
    offset: number = 0
  ): EnvironmentalReading[] {
    const stmt = this.db.prepare(`
      SELECT * FROM environmental_readings 
      WHERE deployment_id = ? 
      ORDER BY timestamp DESC 
      LIMIT ? OFFSET ?
    `);

    const rows = stmt.all(deploymentId, limit, offset) as any[];

    return rows.map(row => ({
      id: row.id,
      deploymentId: row.deployment_id,
      timestamp: new Date(row.timestamp),
      temperatureBmp: row.temperature_bmp,
      temperatureMpu: row.temperature_mpu,
      pressure: row.pressure,
      soilMoisture: row.soil_moisture,
      accelX: row.accel_x,
      accelY: row.accel_y,
      accelZ: row.accel_z,
      gyroX: row.gyro_x,
      gyroY: row.gyro_y,
      gyroZ: row.gyro_z,
      wifiRssi: row.wifi_rssi
    }));
  }

  /**
   * Get latest environmental reading for a deployment
   */
  getLatestEnvironmentalReading(deploymentId: string): EnvironmentalReading | null {
    const readings = this.getEnvironmentalReadings(deploymentId, 1);
    return readings.length > 0 ? readings[0] : null;
  }

  /**
   * Delete old environmental readings
   */
  deleteOldEnvironmentalReadings(beforeDate: Date): number {
    const stmt = this.db.prepare('DELETE FROM environmental_readings WHERE timestamp < ?');
    try {
      const result = stmt.run(beforeDate.toISOString());
      return result.changes;
    } catch (error) {
      this.logError('deleteOldEnvironmentalReadings', error);
      throw error;
    }
  }

  // ==================== RADAR READINGS ====================

  /**
   * Create radar reading
   */
  createRadarReading(reading: Omit<RadarReading, 'id' | 'timestamp'>): number {
    const stmt = this.db.prepare(`
      INSERT INTO radar_readings (deployment_id, angle, distance, rain_percent, rain_status)
      VALUES (?, ?, ?, ?, ?)
    `);

    try {
      const result = stmt.run(
        reading.deploymentId,
        reading.angle,
        reading.distance,
        reading.rainPercent,
        reading.rainStatus
      );

      return result.lastInsertRowid as number;
    } catch (error) {
      this.logError('createRadarReading', error);
      throw error;
    }
  }

  /**
   * Get radar readings for a deployment
   */
  getRadarReadings(
    deploymentId: string,
    limit: number = 100,
    offset: number = 0
  ): RadarReading[] {
    const stmt = this.db.prepare(`
      SELECT * FROM radar_readings 
      WHERE deployment_id = ? 
      ORDER BY timestamp DESC 
      LIMIT ? OFFSET ?
    `);

    const rows = stmt.all(deploymentId, limit, offset) as any[];

    return rows.map(row => ({
      id: row.id,
      deploymentId: row.deployment_id,
      timestamp: new Date(row.timestamp),
      angle: row.angle,
      distance: row.distance,
      rainPercent: row.rain_percent,
      rainStatus: row.rain_status
    }));
  }

  /**
   * Get latest radar reading for a deployment
   */
  getLatestRadarReading(deploymentId: string): RadarReading | null {
    const readings = this.getRadarReadings(deploymentId, 1);
    return readings.length > 0 ? readings[0] : null;
  }

  /**
   * Delete old radar readings
   */
  deleteOldRadarReadings(beforeDate: Date): number {
    const stmt = this.db.prepare('DELETE FROM radar_readings WHERE timestamp < ?');
    try {
      const result = stmt.run(beforeDate.toISOString());
      return result.changes;
    } catch (error) {
      this.logError('deleteOldRadarReadings', error);
      throw error;
    }
  }

  // ==================== PREDICTIONS ====================

  /**
   * Create prediction
   */
  createPrediction(prediction: Omit<RockfallPrediction, 'createdAt'>): RockfallPrediction {
    const stmt = this.db.prepare(`
      INSERT INTO predictions (
        id, zone_id, predicted_date, confidence_lower, confidence_upper,
        risk_level, confidence, factors, recommended_actions, model_version
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    try {
      stmt.run(
        prediction.id,
        prediction.zoneId,
        prediction.predictedDate.toISOString(),
        prediction.confidenceInterval.lower.toISOString(),
        prediction.confidenceInterval.upper.toISOString(),
        prediction.riskLevel,
        prediction.confidence,
        JSON.stringify(prediction.contributingFactors),
        JSON.stringify(prediction.recommendedActions),
        prediction.modelVersion
      );

      return this.getPrediction(prediction.id)!;
    } catch (error) {
      this.logError('createPrediction', error);
      throw error;
    }
  }

  /**
   * Get prediction by ID
   */
  getPrediction(id: string): RockfallPrediction | null {
    const stmt = this.db.prepare('SELECT * FROM predictions WHERE id = ?');
    const row = stmt.get(id) as any;

    if (!row) return null;

    return {
      id: row.id,
      zoneId: row.zone_id,
      predictedDate: new Date(row.predicted_date),
      confidenceInterval: {
        lower: new Date(row.confidence_lower),
        upper: new Date(row.confidence_upper)
      },
      riskLevel: row.risk_level,
      confidence: row.confidence,
      contributingFactors: JSON.parse(row.factors),
      recommendedActions: JSON.parse(row.recommended_actions),
      createdAt: new Date(row.created_at),
      modelVersion: row.model_version
    };
  }

  /**
   * Get predictions for a zone
   */
  getPredictionsByZone(zoneId: string, limit: number = 10): RockfallPrediction[] {
    const stmt = this.db.prepare(`
      SELECT * FROM predictions 
      WHERE zone_id = ? 
      ORDER BY created_at DESC 
      LIMIT ?
    `);

    const rows = stmt.all(zoneId, limit) as any[];

    return rows.map(row => ({
      id: row.id,
      zoneId: row.zone_id,
      predictedDate: new Date(row.predicted_date),
      confidenceInterval: {
        lower: new Date(row.confidence_lower),
        upper: new Date(row.confidence_upper)
      },
      riskLevel: row.risk_level,
      confidence: row.confidence,
      contributingFactors: JSON.parse(row.factors),
      recommendedActions: JSON.parse(row.recommended_actions),
      createdAt: new Date(row.created_at),
      modelVersion: row.model_version
    }));
  }

  /**
   * Get all predictions
   */
  getAllPredictions(limit: number = 50): RockfallPrediction[] {
    const stmt = this.db.prepare(`
      SELECT * FROM predictions 
      ORDER BY created_at DESC 
      LIMIT ?
    `);

    const rows = stmt.all(limit) as any[];

    return rows.map(row => ({
      id: row.id,
      zoneId: row.zone_id,
      predictedDate: new Date(row.predicted_date),
      confidenceInterval: {
        lower: new Date(row.confidence_lower),
        upper: new Date(row.confidence_upper)
      },
      riskLevel: row.risk_level,
      confidence: row.confidence,
      contributingFactors: JSON.parse(row.factors),
      recommendedActions: JSON.parse(row.recommended_actions),
      createdAt: new Date(row.created_at),
      modelVersion: row.model_version
    }));
  }

  /**
   * Delete prediction
   */
  deletePrediction(id: string): boolean {
    const stmt = this.db.prepare('DELETE FROM predictions WHERE id = ?');
    try {
      const result = stmt.run(id);
      return result.changes > 0;
    } catch (error) {
      this.logError('deletePrediction', error);
      throw error;
    }
  }

  // ==================== SYSTEM LOGS ====================

  /**
   * Create system log
   */
  createLog(log: Omit<SystemLog, 'id' | 'timestamp'>): number {
    const stmt = this.db.prepare(`
      INSERT INTO system_logs (level, module, message, details)
      VALUES (?, ?, ?, ?)
    `);

    try {
      const result = stmt.run(
        log.level,
        log.module,
        log.message,
        log.details ? JSON.stringify(log.details) : null
      );

      return result.lastInsertRowid as number;
    } catch (error) {
      console.error('Failed to create log:', error);
      throw error;
    }
  }

  /**
   * Get system logs
   */
  getLogs(
    level?: 'info' | 'warning' | 'error',
    limit: number = 100,
    offset: number = 0
  ): SystemLog[] {
    let query = 'SELECT * FROM system_logs';
    const params: any[] = [];

    if (level) {
      query += ' WHERE level = ?';
      params.push(level);
    }

    query += ' ORDER BY timestamp DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const stmt = this.db.prepare(query);
    const rows = stmt.all(...params) as any[];

    return rows.map(row => ({
      id: row.id,
      timestamp: new Date(row.timestamp),
      level: row.level,
      module: row.module,
      message: row.message,
      details: row.details ? JSON.parse(row.details) : undefined
    }));
  }

  /**
   * Delete old logs
   */
  deleteOldLogs(beforeDate: Date): number {
    const stmt = this.db.prepare('DELETE FROM system_logs WHERE timestamp < ?');
    try {
      const result = stmt.run(beforeDate.toISOString());
      return result.changes;
    } catch (error) {
      this.logError('deleteOldLogs', error);
      throw error;
    }
  }

  // ==================== UTILITY METHODS ====================

  /**
   * Log error to system logs
   */
  private logError(module: string, error: any): void {
    try {
      this.createLog({
        level: 'error',
        module: `DataService.${module}`,
        message: error.message || 'Unknown error',
        details: {
          stack: error.stack,
          code: error.code
        }
      });
    } catch (logError) {
      console.error('Failed to log error:', logError);
    }
  }

  /**
   * Execute raw SQL query (use with caution)
   */
  executeRaw(sql: string, params: any[] = []): any {
    const stmt = this.db.prepare(sql);
    return stmt.all(...params);
  }

  /**
   * Begin transaction
   */
  transaction<T>(fn: () => T): T {
    const txn = this.db.transaction(fn);
    return txn();
  }

  // ==================== RISK MAPS ====================

  /**
   * Create a new risk map
   */
  createRiskMap(riskMap: Omit<RiskMapData, 'zones'>): string {
    const stmt = this.db.prepare(`
      INSERT INTO risk_maps (id, timestamp, model_version, data_source, mine_area_id, grid_config, statistics, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    try {
      stmt.run(
        riskMap.id,
        riskMap.timestamp.getTime(),
        riskMap.modelVersion,
        riskMap.dataSource,
        riskMap.mineArea.id,
        JSON.stringify(riskMap.gridConfig),
        JSON.stringify(riskMap.statistics),
        Date.now(),
        Date.now()
      );

      // Log history
      this.createRiskMapHistory(riskMap.id, 'created', false);

      return riskMap.id;
    } catch (error) {
      this.logError('createRiskMap', error);
      throw error;
    }
  }

  /**
   * Get risk map by ID
   */
  getRiskMap(id: string): RiskMapData | null {
    const stmt = this.db.prepare('SELECT * FROM risk_maps WHERE id = ?');
    const row = stmt.get(id) as any;

    if (!row) return null;

    // Get FoS results for this risk map
    const fosResults = this.getFoSResultsByRiskMap(id);

    return {
      id: row.id,
      timestamp: new Date(row.timestamp),
      modelVersion: row.model_version,
      dataSource: row.data_source,
      mineArea: JSON.parse(row.mine_area_id), // Simplified - should query mine_area table
      gridConfig: JSON.parse(row.grid_config),
      zones: fosResults,
      statistics: JSON.parse(row.statistics)
    };
  }

  /**
   * Get all risk maps
   */
  getAllRiskMaps(): RiskMapData[] {
    const stmt = this.db.prepare('SELECT * FROM risk_maps ORDER BY timestamp DESC');
    const rows = stmt.all() as any[];

    return rows.map(row => ({
      id: row.id,
      timestamp: new Date(row.timestamp),
      modelVersion: row.model_version,
      dataSource: row.data_source,
      mineArea: JSON.parse(row.mine_area_id),
      gridConfig: JSON.parse(row.grid_config),
      zones: [],
      statistics: JSON.parse(row.statistics)
    }));
  }

  /**
   * Get latest risk map
   */
  getLatestRiskMap(): RiskMapData | null {
    const stmt = this.db.prepare('SELECT * FROM risk_maps ORDER BY timestamp DESC LIMIT 1');
    const row = stmt.get() as any;

    if (!row) return null;

    const fosResults = this.getFoSResultsByRiskMap(row.id);

    return {
      id: row.id,
      timestamp: new Date(row.timestamp),
      modelVersion: row.model_version,
      dataSource: row.data_source,
      mineArea: JSON.parse(row.mine_area_id),
      gridConfig: JSON.parse(row.grid_config),
      zones: fosResults,
      statistics: JSON.parse(row.statistics)
    };
  }

  /**
   * Delete risk map
   */
  deleteRiskMap(id: string): void {
    const stmt = this.db.prepare('DELETE FROM risk_maps WHERE id = ?');
    stmt.run(id);
  }

  // ==================== FOS RESULTS ====================

  /**
   * Store Factor of Safety results for zones
   */
  storeFoSResults(riskMapId: string, results: FoSResult[]): void {
    const stmt = this.db.prepare(`
      INSERT INTO zone_fos_results (risk_map_id, zone_id, factor_of_safety, risk_level, confidence, features, calculated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const insertMany = this.db.transaction((results: FoSResult[]) => {
      for (const result of results) {
        stmt.run(
          riskMapId,
          result.zoneId,
          result.factorOfSafety,
          result.riskLevel,
          result.confidence,
          JSON.stringify(result.features),
          result.calculatedAt.getTime()
        );
      }
    });

    try {
      insertMany(results);
    } catch (error) {
      this.logError('storeFoSResults', error);
      throw error;
    }
  }

  /**
   * Get FoS results by risk map ID
   */
  getFoSResultsByRiskMap(riskMapId: string): FoSResult[] {
    const stmt = this.db.prepare('SELECT * FROM zone_fos_results WHERE risk_map_id = ?');
    const rows = stmt.all(riskMapId) as any[];

    return rows.map(row => ({
      zoneId: row.zone_id,
      factorOfSafety: row.factor_of_safety,
      riskLevel: row.risk_level,
      confidence: row.confidence,
      calculatedAt: new Date(row.calculated_at),
      modelVersion: '', // Retrieved from risk_map
      features: JSON.parse(row.features)
    }));
  }

  /**
   * Get FoS result for specific zone
   */
  getFoSResultForZone(zoneId: string, riskMapId?: string): FoSResult | null {
    let stmt;
    let row;

    if (riskMapId) {
      stmt = this.db.prepare('SELECT * FROM zone_fos_results WHERE zone_id = ? AND risk_map_id = ?');
      row = stmt.get(zoneId, riskMapId) as any;
    } else {
      // Get latest FoS result for zone
      stmt = this.db.prepare(`
        SELECT zfr.* FROM zone_fos_results zfr
        JOIN risk_maps rm ON zfr.risk_map_id = rm.id
        WHERE zfr.zone_id = ?
        ORDER BY rm.timestamp DESC
        LIMIT 1
      `);
      row = stmt.get(zoneId) as any;
    }

    if (!row) return null;

    return {
      zoneId: row.zone_id,
      factorOfSafety: row.factor_of_safety,
      riskLevel: row.risk_level,
      confidence: row.confidence,
      calculatedAt: new Date(row.calculated_at),
      modelVersion: '',
      features: JSON.parse(row.features)
    };
  }

  // ==================== TOPOLOGICAL FEATURES ====================

  /**
   * Store topological features for a zone
   */
  storeTopologicalFeatures(zoneId: string, features: TopologicalFeatures, dataSource: string = 'simulated'): number {
    const stmt = this.db.prepare(`
      INSERT INTO topological_features (
        zone_id, timestamp, slope_angle, slope_length, slope_height,
        deformation_rate, rock_type, weathering_degree, joint_spacing,
        groundwater_level, rainfall_intensity, seismic_activity, data_source, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    try {
      const result = stmt.run(
        zoneId,
        Date.now(),
        features.slopeAngle,
        features.slopeLength,
        features.slopeHeight,
        features.deformationRate,
        features.rockType,
        features.weatheringDegree,
        features.jointSpacing,
        features.groundwaterLevel,
        features.rainfallIntensity,
        features.seismicActivity,
        dataSource,
        Date.now()
      );

      return result.lastInsertRowid as number;
    } catch (error) {
      this.logError('storeTopologicalFeatures', error);
      throw error;
    }
  }

  /**
   * Get latest topological features for a zone
   */
  getTopologicalFeatures(zoneId: string): TopologicalFeatures | null {
    const stmt = this.db.prepare(`
      SELECT * FROM topological_features 
      WHERE zone_id = ? 
      ORDER BY timestamp DESC 
      LIMIT 1
    `);
    const row = stmt.get(zoneId) as any;

    if (!row) return null;

    return {
      slopeAngle: row.slope_angle,
      slopeLength: row.slope_length,
      slopeHeight: row.slope_height,
      deformationRate: row.deformation_rate,
      rockType: row.rock_type,
      weatheringDegree: row.weathering_degree,
      jointSpacing: row.joint_spacing,
      groundwaterLevel: row.groundwater_level,
      rainfallIntensity: row.rainfall_intensity,
      seismicActivity: row.seismic_activity
    };
  }

  /**
   * Get topological features history for a zone
   */
  getTopologicalFeaturesHistory(zoneId: string, limit: number = 100): TopologicalFeatures[] {
    const stmt = this.db.prepare(`
      SELECT * FROM topological_features 
      WHERE zone_id = ? 
      ORDER BY timestamp DESC 
      LIMIT ?
    `);
    const rows = stmt.all(zoneId, limit) as any[];

    return rows.map(row => ({
      slopeAngle: row.slope_angle,
      slopeLength: row.slope_length,
      slopeHeight: row.slope_height,
      deformationRate: row.deformation_rate,
      rockType: row.rock_type,
      weatheringDegree: row.weathering_degree,
      jointSpacing: row.joint_spacing,
      groundwaterLevel: row.groundwater_level,
      rainfallIntensity: row.rainfall_intensity,
      seismicActivity: row.seismic_activity
    }));
  }

  // ==================== RISK MAP HISTORY ====================

  /**
   * Create risk map history record
   */
  createRiskMapHistory(
    riskMapId: string,
    action: 'created' | 'updated' | 'imported' | 'exported' | 'rolled_back',
    userAction: boolean,
    changesSummary?: string
  ): number {
    const stmt = this.db.prepare(`
      INSERT INTO risk_map_history (risk_map_id, action, user_action, changes_summary, timestamp)
      VALUES (?, ?, ?, ?, ?)
    `);

    try {
      const result = stmt.run(
        riskMapId,
        action,
        userAction ? 1 : 0,
        changesSummary || null,
        Date.now()
      );

      return result.lastInsertRowid as number;
    } catch (error) {
      this.logError('createRiskMapHistory', error);
      throw error;
    }
  }

  /**
   * Get risk map history
   */
  getRiskMapHistory(riskMapId?: string, limit: number = 50): RiskMapHistoryRecord[] {
    let stmt;
    let rows;

    if (riskMapId) {
      stmt = this.db.prepare(`
        SELECT * FROM risk_map_history 
        WHERE risk_map_id = ? 
        ORDER BY timestamp DESC 
        LIMIT ?
      `);
      rows = stmt.all(riskMapId, limit) as any[];
    } else {
      stmt = this.db.prepare(`
        SELECT * FROM risk_map_history 
        ORDER BY timestamp DESC 
        LIMIT ?
      `);
      rows = stmt.all(limit) as any[];
    }

    return rows.map(row => ({
      id: row.id,
      riskMapId: row.risk_map_id,
      action: row.action,
      userAction: row.user_action === 1,
      changesSummary: row.changes_summary,
      timestamp: new Date(row.timestamp)
    }));
  }

  /**
   * Add risk map history record
   */
  private addRiskMapHistoryRecord(
    riskMapId: string,
    action: RiskMapHistoryRecord['action'],
    userAction: boolean,
    changesSummary?: string
  ): void {
    const stmt = this.db.prepare(`
      INSERT INTO risk_map_history (risk_map_id, action, user_action, changes_summary, timestamp)
      VALUES (?, ?, ?, ?, ?)
    `);

    try {
      stmt.run(
        riskMapId,
        action,
        userAction ? 1 : 0,
        changesSummary || null,
        Date.now()
      );
    } catch (error) {
      this.logError('addRiskMapHistoryRecord', error);
      throw error;
    }
  }

  // ==================== RISK MAP SCHEDULE ====================

  /**
   * Get risk map schedule configuration
   */
  getRiskMapSchedule(): RiskMapSchedule | null {
    const stmt = this.db.prepare('SELECT * FROM risk_map_schedule WHERE id = 1');
    const row = stmt.get() as any;

    if (!row) return null;

    return {
      id: row.id,
      enabled: row.enabled === 1,
      intervalDays: row.interval_days,
      lastUpdate: row.last_update ? new Date(row.last_update) : null,
      nextUpdate: row.next_update ? new Date(row.next_update) : null,
      autoBackup: row.auto_backup === 1,
      notifyBeforeUpdate: row.notify_before_update === 1,
      notifyHoursBefore: row.notify_hours_before,
      updatedAt: new Date(row.updated_at)
    };
  }

  /**
   * Update risk map schedule configuration
   */
  updateRiskMapSchedule(schedule: Partial<Omit<RiskMapSchedule, 'id' | 'updatedAt'>>): void {
    const fields: string[] = [];
    const values: any[] = [];

    if (schedule.enabled !== undefined) {
      fields.push('enabled = ?');
      values.push(schedule.enabled ? 1 : 0);
    }
    if (schedule.intervalDays !== undefined) {
      fields.push('interval_days = ?');
      values.push(schedule.intervalDays);
    }
    if (schedule.lastUpdate !== undefined) {
      fields.push('last_update = ?');
      values.push(schedule.lastUpdate ? schedule.lastUpdate.getTime() : null);
    }
    if (schedule.nextUpdate !== undefined) {
      fields.push('next_update = ?');
      values.push(schedule.nextUpdate ? schedule.nextUpdate.getTime() : null);
    }
    if (schedule.autoBackup !== undefined) {
      fields.push('auto_backup = ?');
      values.push(schedule.autoBackup ? 1 : 0);
    }
    if (schedule.notifyBeforeUpdate !== undefined) {
      fields.push('notify_before_update = ?');
      values.push(schedule.notifyBeforeUpdate ? 1 : 0);
    }
    if (schedule.notifyHoursBefore !== undefined) {
      fields.push('notify_hours_before = ?');
      values.push(schedule.notifyHoursBefore);
    }

    fields.push('updated_at = ?');
    values.push(Date.now());

    const sql = `UPDATE risk_map_schedule SET ${fields.join(', ')} WHERE id = 1`;
    const stmt = this.db.prepare(sql);

    try {
      stmt.run(...values);
    } catch (error) {
      this.logError('updateRiskMapSchedule', error);
      throw error;
    }
  }

  // ==================== CLEANUP AND ARCHIVAL ====================

  /**
   * Archive old risk maps (older than specified days)
   * @param olderThanDays - Archive risk maps older than this many days
   * @returns Number of risk maps archived
   */
  archiveOldRiskMaps(olderThanDays: number = 90): number {
    const cutoffDate = Date.now() - (olderThanDays * 24 * 60 * 60 * 1000);
    
    // Get risk maps to archive
    const stmt = this.db.prepare(`
      SELECT id FROM risk_maps 
      WHERE timestamp < ? 
      ORDER BY timestamp ASC
    `);
    
    const riskMapsToArchive = stmt.all(cutoffDate) as Array<{ id: string }>;
    
    if (riskMapsToArchive.length === 0) {
      return 0;
    }
    
    // For now, we'll just mark them as archived in history
    // In a real system, you might move them to a separate archive table
    for (const riskMap of riskMapsToArchive) {
      this.addRiskMapHistoryRecord(
        riskMap.id,
        'archived',
        false,
        `Archived after ${olderThanDays} days`
      );
    }
    
    return riskMapsToArchive.length;
  }

  /**
   * Delete old risk maps (older than specified days)
   * @param olderThanDays - Delete risk maps older than this many days
   * @param keepMinimum - Minimum number of risk maps to keep
   * @returns Number of risk maps deleted
   */
  deleteOldRiskMaps(olderThanDays: number = 180, keepMinimum: number = 10): number {
    // Get total count
    const countStmt = this.db.prepare('SELECT COUNT(*) as count FROM risk_maps');
    const { count } = countStmt.get() as { count: number };
    
    if (count <= keepMinimum) {
      return 0; // Don't delete if we're at or below minimum
    }
    
    const cutoffDate = Date.now() - (olderThanDays * 24 * 60 * 60 * 1000);
    
    // Get risk maps to delete (but keep minimum)
    const stmt = this.db.prepare(`
      SELECT id FROM risk_maps 
      WHERE timestamp < ? 
      ORDER BY timestamp ASC
      LIMIT ?
    `);
    
    const maxToDelete = Math.max(0, count - keepMinimum);
    const riskMapsToDelete = stmt.all(cutoffDate, maxToDelete) as Array<{ id: string }>;
    
    if (riskMapsToDelete.length === 0) {
      return 0;
    }
    
    // Delete risk maps and associated data
    const deleteTransaction = this.db.transaction(() => {
      for (const riskMap of riskMapsToDelete) {
        // Delete FoS results
        this.db.prepare('DELETE FROM zone_fos_results WHERE risk_map_id = ?').run(riskMap.id);
        
        // Delete topological features
        this.db.prepare('DELETE FROM topological_features WHERE zone_id LIKE ?').run(`${riskMap.id}%`);
        
        // Delete history records
        this.db.prepare('DELETE FROM risk_map_history WHERE risk_map_id = ?').run(riskMap.id);
        
        // Delete risk map
        this.db.prepare('DELETE FROM risk_maps WHERE id = ?').run(riskMap.id);
      }
    });
    
    try {
      deleteTransaction();
      return riskMapsToDelete.length;
    } catch (error) {
      this.logError('deleteOldRiskMaps', error);
      throw error;
    }
  }

  /**
   * Cleanup orphaned data (FoS results without risk maps, etc.)
   * @returns Object with counts of cleaned up records
   */
  cleanupOrphanedData(): {
    fosResults: number;
    topologicalFeatures: number;
    historyRecords: number;
  } {
    const transaction = this.db.transaction(() => {
      // Delete FoS results without risk maps
      const fosStmt = this.db.prepare(`
        DELETE FROM zone_fos_results 
        WHERE risk_map_id NOT IN (SELECT id FROM risk_maps)
      `);
      const fosResult = fosStmt.run();
      
      // Delete topological features without zones
      // (This is tricky since we don't have a zones table in risk map schema)
      // For now, we'll skip this or implement based on your zone management
      
      // Delete history records without risk maps
      const historyStmt = this.db.prepare(`
        DELETE FROM risk_map_history 
        WHERE risk_map_id NOT IN (SELECT id FROM risk_maps)
      `);
      const historyResult = historyStmt.run();
      
      return {
        fosResults: fosResult.changes,
        topologicalFeatures: 0, // Placeholder
        historyRecords: historyResult.changes
      };
    });
    
    try {
      return transaction();
    } catch (error) {
      this.logError('cleanupOrphanedData', error);
      throw error;
    }
  }

  /**
   * Vacuum database to reclaim space and optimize performance
   */
  vacuumDatabase(): void {
    try {
      this.db.prepare('VACUUM').run();
    } catch (error) {
      this.logError('vacuumDatabase', error);
      throw error;
    }
  }

  /**
   * Get database statistics
   */
  getDatabaseStatistics(): {
    riskMaps: number;
    fosResults: number;
    topologicalFeatures: number;
    historyRecords: number;
    databaseSize: number; // bytes
  } {
    const riskMapsCount = this.db.prepare('SELECT COUNT(*) as count FROM risk_maps').get() as { count: number };
    const fosCount = this.db.prepare('SELECT COUNT(*) as count FROM zone_fos_results').get() as { count: number };
    const topoCount = this.db.prepare('SELECT COUNT(*) as count FROM topological_features').get() as { count: number };
    const historyCount = this.db.prepare('SELECT COUNT(*) as count FROM risk_map_history').get() as { count: number };
    
    // Get database page count and page size to calculate size
    const pageCount = this.db.prepare('PRAGMA page_count').get() as { page_count: number };
    const pageSize = this.db.prepare('PRAGMA page_size').get() as { page_size: number };
    const databaseSize = (pageCount as any).page_count * (pageSize as any).page_size;
    
    return {
      riskMaps: riskMapsCount.count,
      fosResults: fosCount.count,
      topologicalFeatures: topoCount.count,
      historyRecords: historyCount.count,
      databaseSize
    };
  }

  /**
   * Compare two risk maps
   * @param riskMapId1 - First risk map ID
   * @param riskMapId2 - Second risk map ID
   * @returns Comparison result
   */
  compareRiskMaps(riskMapId1: string, riskMapId2: string): {
    riskMap1: RiskMapData | null;
    riskMap2: RiskMapData | null;
    zonesChanged: number;
    riskIncreased: number;
    riskDecreased: number;
    averageFoSChange: number;
  } {
    const riskMap1 = this.getRiskMap(riskMapId1);
    const riskMap2 = this.getRiskMap(riskMapId2);
    
    if (!riskMap1 || !riskMap2) {
      return {
        riskMap1,
        riskMap2,
        zonesChanged: 0,
        riskIncreased: 0,
        riskDecreased: 0,
        averageFoSChange: 0
      };
    }
    
    // Create maps for quick lookup
    const map1Zones = new Map(riskMap1.zones.map(z => [z.zoneId, z]));
    const map2Zones = new Map(riskMap2.zones.map(z => [z.zoneId, z]));
    
    let zonesChanged = 0;
    let riskIncreased = 0;
    let riskDecreased = 0;
    let totalFoSChange = 0;
    let comparedZones = 0;
    
    const riskLevels: RiskLevel[] = ['safe', 'low', 'medium', 'high', 'very-high', 'critical'];
    
    // Compare zones that exist in both
    for (const [zoneId, zone1] of map1Zones) {
      const zone2 = map2Zones.get(zoneId);
      if (!zone2) continue;
      
      comparedZones++;
      
      // Check if risk level changed
      if (zone1.riskLevel !== zone2.riskLevel) {
        zonesChanged++;
        
        const level1Index = riskLevels.indexOf(zone1.riskLevel);
        const level2Index = riskLevels.indexOf(zone2.riskLevel);
        
        if (level2Index > level1Index) {
          riskIncreased++;
        } else {
          riskDecreased++;
        }
      }
      
      // Track FoS change
      totalFoSChange += zone2.factorOfSafety - zone1.factorOfSafety;
    }
    
    const averageFoSChange = comparedZones > 0 ? totalFoSChange / comparedZones : 0;
    
    return {
      riskMap1,
      riskMap2,
      zonesChanged,
      riskIncreased,
      riskDecreased,
      averageFoSChange
    };
  }
}

