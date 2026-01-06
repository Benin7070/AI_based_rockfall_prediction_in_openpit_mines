/**
 * Risk Map Database Schema
 * 
 * Tables for storing risk map data, Factor of Safety results,
 * and topological features for automatic zone classification.
 */

import type { Database as DatabaseType } from 'better-sqlite3';

/**
 * Create risk map tables
 */
export function createRiskMapTables(db: DatabaseType): void {
  // Risk Maps table - stores risk map metadata and configuration
  db.exec(`
    CREATE TABLE IF NOT EXISTS risk_maps (
      id TEXT PRIMARY KEY,
      timestamp INTEGER NOT NULL,
      model_version TEXT NOT NULL,
      data_source TEXT NOT NULL CHECK(data_source IN ('sentinel', 'manual', 'simulated')),
      mine_area_id TEXT,
      grid_config TEXT NOT NULL,
      statistics TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    )
  `);

  // Zone FoS Results table - stores Factor of Safety calculations for each zone
  db.exec(`
    CREATE TABLE IF NOT EXISTS zone_fos_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      risk_map_id TEXT NOT NULL,
      zone_id TEXT NOT NULL,
      factor_of_safety REAL NOT NULL CHECK(factor_of_safety >= 0 AND factor_of_safety <= 10),
      risk_level TEXT NOT NULL CHECK(risk_level IN ('safe', 'low', 'medium', 'high', 'critical')),
      confidence REAL NOT NULL CHECK(confidence >= 0 AND confidence <= 1),
      features TEXT NOT NULL,
      calculated_at INTEGER NOT NULL,
      FOREIGN KEY (risk_map_id) REFERENCES risk_maps(id) ON DELETE CASCADE,
      FOREIGN KEY (zone_id) REFERENCES zones(id) ON DELETE CASCADE
    )
  `);

  // Topological Features table - stores raw topological data for zones
  db.exec(`
    CREATE TABLE IF NOT EXISTS topological_features (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      zone_id TEXT NOT NULL,
      timestamp INTEGER NOT NULL,
      slope_angle REAL NOT NULL CHECK(slope_angle >= 0 AND slope_angle <= 90),
      slope_length REAL NOT NULL CHECK(slope_length >= 0),
      slope_height REAL NOT NULL CHECK(slope_height >= 0),
      deformation_rate REAL NOT NULL,
      rock_type TEXT NOT NULL,
      weathering_degree REAL NOT NULL CHECK(weathering_degree >= 0 AND weathering_degree <= 100),
      joint_spacing REAL NOT NULL CHECK(joint_spacing >= 0),
      groundwater_level REAL NOT NULL CHECK(groundwater_level >= 0),
      rainfall_intensity REAL NOT NULL CHECK(rainfall_intensity >= 0),
      seismic_activity REAL NOT NULL CHECK(seismic_activity >= 0 AND seismic_activity <= 10),
      data_source TEXT NOT NULL CHECK(data_source IN ('sentinel', 'manual', 'simulated')),
      created_at INTEGER NOT NULL,
      FOREIGN KEY (zone_id) REFERENCES zones(id) ON DELETE CASCADE
    )
  `);

  // Risk Map History table - tracks risk map versions and changes
  db.exec(`
    CREATE TABLE IF NOT EXISTS risk_map_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      risk_map_id TEXT NOT NULL,
      action TEXT NOT NULL CHECK(action IN ('created', 'updated', 'imported', 'exported', 'rolled_back')),
      user_action BOOLEAN NOT NULL DEFAULT 0,
      changes_summary TEXT,
      timestamp INTEGER NOT NULL,
      FOREIGN KEY (risk_map_id) REFERENCES risk_maps(id) ON DELETE CASCADE
    )
  `);

  // Risk Map Schedule table - stores update schedule configuration
  db.exec(`
    CREATE TABLE IF NOT EXISTS risk_map_schedule (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      enabled BOOLEAN NOT NULL DEFAULT 1,
      interval_days INTEGER NOT NULL DEFAULT 6 CHECK(interval_days > 0),
      last_update INTEGER,
      next_update INTEGER,
      auto_backup BOOLEAN NOT NULL DEFAULT 1,
      notify_before_update BOOLEAN NOT NULL DEFAULT 1,
      notify_hours_before INTEGER NOT NULL DEFAULT 24,
      updated_at INTEGER NOT NULL
    )
  `);

  // Create indexes for performance
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_risk_maps_timestamp 
    ON risk_maps(timestamp DESC);
  `);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_zone_fos_results_risk_map_id 
    ON zone_fos_results(risk_map_id);
  `);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_zone_fos_results_zone_id 
    ON zone_fos_results(zone_id);
  `);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_zone_fos_results_risk_level 
    ON zone_fos_results(risk_level);
  `);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_topological_features_zone_id 
    ON topological_features(zone_id);
  `);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_topological_features_timestamp 
    ON topological_features(timestamp DESC);
  `);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_risk_map_history_risk_map_id 
    ON risk_map_history(risk_map_id);
  `);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_risk_map_history_timestamp 
    ON risk_map_history(timestamp DESC);
  `);

  // Insert default schedule configuration if not exists
  db.exec(`
    INSERT OR IGNORE INTO risk_map_schedule (id, enabled, interval_days, updated_at)
    VALUES (1, 1, 6, ${Date.now()})
  `);
}

/**
 * Drop risk map tables (for testing/cleanup)
 */
export function dropRiskMapTables(db: DatabaseType): void {
  db.exec('DROP TABLE IF EXISTS risk_map_history');
  db.exec('DROP TABLE IF EXISTS zone_fos_results');
  db.exec('DROP TABLE IF EXISTS topological_features');
  db.exec('DROP TABLE IF EXISTS risk_map_schedule');
  db.exec('DROP TABLE IF EXISTS risk_maps');
}

/**
 * Get risk map table statistics
 */
export function getRiskMapTableStats(db: DatabaseType): {
  riskMaps: number;
  fosResults: number;
  topologicalFeatures: number;
  historyRecords: number;
} {
  const riskMaps = db.prepare('SELECT COUNT(*) as count FROM risk_maps').get() as { count: number };
  const fosResults = db.prepare('SELECT COUNT(*) as count FROM zone_fos_results').get() as { count: number };
  const topologicalFeatures = db.prepare('SELECT COUNT(*) as count FROM topological_features').get() as { count: number };
  const historyRecords = db.prepare('SELECT COUNT(*) as count FROM risk_map_history').get() as { count: number };

  return {
    riskMaps: riskMaps.count,
    fosResults: fosResults.count,
    topologicalFeatures: topologicalFeatures.count,
    historyRecords: historyRecords.count
  };
}
