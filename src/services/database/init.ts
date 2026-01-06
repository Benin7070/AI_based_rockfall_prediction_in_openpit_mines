/**
 * Database Initialization
 * Sets up SQLite database with schema and indexes
 */

import Database, { Database as DatabaseType } from 'better-sqlite3';
import * as path from 'path';
import * as fs from 'fs';
import { CREATE_TABLES, CREATE_INDEXES, SCHEMA_VERSION } from './schema';
import { MigrationManager } from './migrations';
import { createRiskMapTables } from './risk-map-schema';

export interface DatabaseConfig {
  path: string;
  verbose?: boolean;
  readonly?: boolean;
}

/**
 * Initialize database with schema
 */
export function initializeDatabase(config: DatabaseConfig): DatabaseType {
  // Ensure directory exists
  const dbDir = path.dirname(config.path);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  // Open database connection
  const db = new Database(config.path, {
    verbose: config.verbose ? console.log : undefined,
    readonly: config.readonly || false
  });

  // Enable foreign keys
  db.pragma('foreign_keys = ON');
  
  // Set journal mode to WAL for better concurrency
  db.pragma('journal_mode = WAL');

  // Create tables
  console.log('Creating database tables...');
  for (const [tableName, sql] of Object.entries(CREATE_TABLES)) {
    try {
      db.exec(sql);
      console.log(`✓ Created table: ${tableName}`);
    } catch (error) {
      console.error(`✗ Failed to create table ${tableName}:`, error);
      throw error;
    }
  }

  // Create indexes
  console.log('Creating database indexes...');
  for (const [indexName, sql] of Object.entries(CREATE_INDEXES)) {
    try {
      db.exec(sql);
      console.log(`✓ Created index: ${indexName}`);
    } catch (error) {
      console.error(`✗ Failed to create index ${indexName}:`, error);
      throw error;
    }
  }

  // Create risk map tables
  console.log('Creating risk map tables...');
  try {
    createRiskMapTables(db);
    console.log('✓ Risk map tables created successfully');
  } catch (error) {
    console.error('✗ Failed to create risk map tables:', error);
    throw error;
  }

  // Initialize schema version if this is a new database
  const migrationManager = new MigrationManager(db);
  const currentVersion = migrationManager.getCurrentVersion();
  
  if (currentVersion === 0) {
    console.log(`Setting initial schema version to ${SCHEMA_VERSION}`);
    db.prepare('INSERT INTO schema_version (version) VALUES (?)').run(SCHEMA_VERSION);
  } else {
    // Run any pending migrations
    migrationManager.runMigrations();
  }

  console.log('Database initialization complete');
  return db;
}

/**
 * Create a backup of the database
 */
export function backupDatabase(db: DatabaseType, backupPath: string): void {
  const backupDir = path.dirname(backupPath);
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  db.backup(backupPath)
    .then(() => {
      console.log(`Database backed up to ${backupPath}`);
    })
    .catch((error) => {
      console.error('Database backup failed:', error);
      throw error;
    });
}
