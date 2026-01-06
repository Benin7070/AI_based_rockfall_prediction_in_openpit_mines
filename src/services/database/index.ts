/**
 * Database module exports
 */

export { DataService } from '../DataService';
export type { DataServiceConfig } from '../DataService';
export { initializeDatabase, backupDatabase } from './init';
export type { DatabaseConfig } from './init';
export { MigrationManager } from './migrations';
export type { Migration } from './migrations';
export { SCHEMA_VERSION, CREATE_TABLES, CREATE_INDEXES } from './schema';
