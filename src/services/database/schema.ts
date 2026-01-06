/**
 * Database Schema Definitions
 * Contains all SQL statements for creating tables and indexes
 */

export const SCHEMA_VERSION = 1;

export const CREATE_TABLES = {
  zones: `
    CREATE TABLE IF NOT EXISTS zones (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      coordinates TEXT NOT NULL,
      risk_level TEXT NOT NULL CHECK(risk_level IN ('safe', 'low', 'medium', 'high', 'very-high')),
      risk_score REAL,
      last_updated DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `,

  sensor_deployments: `
    CREATE TABLE IF NOT EXISTS sensor_deployments (
      id TEXT PRIMARY KEY,
      zone_id TEXT NOT NULL,
      module_type TEXT NOT NULL CHECK(module_type IN ('environmental', 'radar')),
      ip_address TEXT NOT NULL,
      deployed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      status TEXT NOT NULL CHECK(status IN ('active', 'inactive', 'error')),
      configuration TEXT,
      last_seen DATETIME,
      FOREIGN KEY (zone_id) REFERENCES zones(id) ON DELETE CASCADE
    )
  `,

  environmental_readings: `
    CREATE TABLE IF NOT EXISTS environmental_readings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deployment_id TEXT NOT NULL,
      timestamp DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      temperature_bmp REAL,
      temperature_mpu REAL,
      pressure REAL,
      soil_moisture INTEGER,
      accel_x REAL,
      accel_y REAL,
      accel_z REAL,
      gyro_x REAL,
      gyro_y REAL,
      gyro_z REAL,
      wifi_rssi INTEGER,
      FOREIGN KEY (deployment_id) REFERENCES sensor_deployments(id) ON DELETE CASCADE
    )
  `,

  radar_readings: `
    CREATE TABLE IF NOT EXISTS radar_readings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deployment_id TEXT NOT NULL,
      timestamp DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      angle INTEGER NOT NULL,
      distance REAL,
      rain_percent REAL,
      rain_status TEXT,
      FOREIGN KEY (deployment_id) REFERENCES sensor_deployments(id) ON DELETE CASCADE
    )
  `,

  predictions: `
    CREATE TABLE IF NOT EXISTS predictions (
      id TEXT PRIMARY KEY,
      zone_id TEXT NOT NULL,
      predicted_date DATETIME NOT NULL,
      confidence_lower DATETIME,
      confidence_upper DATETIME,
      risk_level TEXT NOT NULL CHECK(risk_level IN ('low', 'medium', 'high', 'very-high')),
      confidence REAL,
      factors TEXT,
      recommended_actions TEXT,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      model_version TEXT,
      FOREIGN KEY (zone_id) REFERENCES zones(id) ON DELETE CASCADE
    )
  `,

  system_logs: `
    CREATE TABLE IF NOT EXISTS system_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      level TEXT NOT NULL CHECK(level IN ('info', 'warning', 'error')),
      module TEXT NOT NULL,
      message TEXT NOT NULL,
      details TEXT
    )
  `,

  schema_version: `
    CREATE TABLE IF NOT EXISTS schema_version (
      version INTEGER PRIMARY KEY,
      applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `
};

export const CREATE_INDEXES = {
  environmental_readings_deployment_timestamp: `
    CREATE INDEX IF NOT EXISTS idx_env_readings_deployment_timestamp 
    ON environmental_readings(deployment_id, timestamp DESC)
  `,
  
  radar_readings_deployment_timestamp: `
    CREATE INDEX IF NOT EXISTS idx_radar_readings_deployment_timestamp 
    ON radar_readings(deployment_id, timestamp DESC)
  `,
  
  predictions_zone_created: `
    CREATE INDEX IF NOT EXISTS idx_predictions_zone_created 
    ON predictions(zone_id, created_at DESC)
  `,
  
  system_logs_timestamp: `
    CREATE INDEX IF NOT EXISTS idx_system_logs_timestamp 
    ON system_logs(timestamp DESC)
  `,
  
  sensor_deployments_zone: `
    CREATE INDEX IF NOT EXISTS idx_sensor_deployments_zone 
    ON sensor_deployments(zone_id)
  `
};
