/**
 * Database Migration System
 * Handles schema versioning and migrations
 */

import { Database as DatabaseType } from 'better-sqlite3';
import { SCHEMA_VERSION } from './schema';

export interface Migration {
  version: number;
  up: (db: DatabaseType) => void;
  down: (db: DatabaseType) => void;
}

/**
 * Migration definitions
 * Add new migrations here as the schema evolves
 */
export const MIGRATIONS: Migration[] = [
  // Future migrations will be added here
  // Example:
  // {
  //   version: 2,
  //   up: (db) => {
  //     db.exec('ALTER TABLE zones ADD COLUMN new_field TEXT');
  //   },
  //   down: (db) => {
  //     db.exec('ALTER TABLE zones DROP COLUMN new_field');
  //   }
  // }
];

export class MigrationManager {
  constructor(private db: DatabaseType) {}

  /**
   * Get current schema version from database
   */
  getCurrentVersion(): number {
    try {
      const result = this.db
        .prepare('SELECT MAX(version) as version FROM schema_version')
        .get() as { version: number | null };
      return result.version || 0;
    } catch (error) {
      // Table doesn't exist yet
      return 0;
    }
  }

  /**
   * Set schema version in database
   */
  private setVersion(version: number): void {
    this.db
      .prepare('INSERT INTO schema_version (version) VALUES (?)')
      .run(version);
  }

  /**
   * Run all pending migrations
   */
  runMigrations(): void {
    const currentVersion = this.getCurrentVersion();
    
    if (currentVersion === SCHEMA_VERSION) {
      console.log(`Database is up to date (version ${SCHEMA_VERSION})`);
      return;
    }

    console.log(`Migrating database from version ${currentVersion} to ${SCHEMA_VERSION}`);

    // Get migrations that need to be applied
    const pendingMigrations = MIGRATIONS.filter(
      m => m.version > currentVersion && m.version <= SCHEMA_VERSION
    ).sort((a, b) => a.version - b.version);

    // Run migrations in a transaction
    const migrate = this.db.transaction(() => {
      for (const migration of pendingMigrations) {
        console.log(`Applying migration ${migration.version}`);
        migration.up(this.db);
        this.setVersion(migration.version);
      }
    });

    try {
      migrate();
      console.log('Migrations completed successfully');
    } catch (error) {
      console.error('Migration failed:', error);
      throw error;
    }
  }

  /**
   * Rollback to a specific version
   */
  rollbackTo(targetVersion: number): void {
    const currentVersion = this.getCurrentVersion();
    
    if (targetVersion >= currentVersion) {
      console.log('No rollback needed');
      return;
    }

    console.log(`Rolling back database from version ${currentVersion} to ${targetVersion}`);

    // Get migrations that need to be rolled back
    const rollbackMigrations = MIGRATIONS.filter(
      m => m.version > targetVersion && m.version <= currentVersion
    ).sort((a, b) => b.version - a.version); // Reverse order

    // Run rollbacks in a transaction
    const rollback = this.db.transaction(() => {
      for (const migration of rollbackMigrations) {
        console.log(`Rolling back migration ${migration.version}`);
        migration.down(this.db);
        this.db
          .prepare('DELETE FROM schema_version WHERE version = ?')
          .run(migration.version);
      }
    });

    try {
      rollback();
      console.log('Rollback completed successfully');
    } catch (error) {
      console.error('Rollback failed:', error);
      throw error;
    }
  }
}
