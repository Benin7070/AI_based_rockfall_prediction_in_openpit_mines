/**
 * Test script for DataExportService
 */

import { DataService } from './DataService';
import { DataExportService } from './DataExportService';
import { ArchivalScheduler } from './ArchivalScheduler';
import * as path from 'path';
import * as fs from 'fs';

async function testExportService() {
  console.log('=== Testing DataExportService ===\n');

  // Initialize services
  const dbPath = path.resolve('./data/test-export.db');
  const dataService = DataService.getInstance({
    databasePath: dbPath,
    verbose: true
  });

  const exportService = new DataExportService(dataService, './test-exports', './test-archives');

  try {
    // Test 1: Export all data as JSON
    console.log('Test 1: Export all data as JSON');
    const result1 = await exportService.exportData({
      type: 'all',
      format: 'json'
    });
    console.log('Result:', result1);
    console.log('');

    // Test 2: Export environmental data as CSV
    console.log('Test 2: Export environmental data as CSV');
    const result2 = await exportService.exportData({
      type: 'environmental',
      format: 'csv'
    });
    console.log('Result:', result2);
    console.log('');

    // Test 3: Export with date range
    console.log('Test 3: Export with date range');
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - 7 * 24 * 60 * 60 * 1000); // 7 days ago
    const result3 = await exportService.exportData({
      type: 'logs',
      format: 'json',
      dateRange: { start: startDate, end: endDate }
    });
    console.log('Result:', result3);
    console.log('');

    // Test 4: Get storage info
    console.log('Test 4: Get storage info');
    const storageInfo = exportService.getStorageInfo(dbPath);
    console.log('Storage Info:', {
      databaseSize: `${(storageInfo.databaseSize / 1024).toFixed(2)} KB`,
      usagePercent: `${storageInfo.usagePercent.toFixed(2)}%`
    });
    console.log('');

    // Test 5: List exports
    console.log('Test 5: List exports');
    const exports = exportService.listExports();
    console.log(`Found ${exports.length} export files:`);
    exports.slice(0, 3).forEach(file => {
      console.log(`  - ${file.name} (${(file.size / 1024).toFixed(2)} KB)`);
    });
    console.log('');

    // Test 6: Archive old data
    console.log('Test 6: Archive old data (simulation)');
    const archiveResult = await exportService.archiveData({
      olderThanDays: 90,
      types: ['environmental', 'radar', 'logs'],
      deleteAfterArchive: false // Don't delete for testing
    });
    console.log('Archive Result:', archiveResult);
    console.log('');

    // Test 7: List archives
    console.log('Test 7: List archives');
    const archives = exportService.listArchives();
    console.log(`Found ${archives.length} archive files:`);
    archives.slice(0, 3).forEach(file => {
      console.log(`  - ${file.name} (${(file.size / 1024).toFixed(2)} KB)`);
    });
    console.log('');

    // Test 8: Test ArchivalScheduler
    console.log('Test 8: Test ArchivalScheduler');
    const scheduler = new ArchivalScheduler(
      dataService,
      exportService,
      {
        enabled: false, // Don't actually start for testing
        schedule: '0 2 * * *',
        retentionDays: 90,
        types: ['environmental', 'radar', 'logs'],
        deleteAfterArchive: true
      }
    );
    console.log('Scheduler created');
    console.log('Config:', scheduler.getConfig());
    console.log('Is Running:', scheduler.isRunning());
    console.log('');

    console.log('=== All tests completed successfully! ===');
  } catch (error) {
    console.error('Test failed:', error);
  } finally {
    // Cleanup
    dataService.close();
    
    // Clean up test directories
    if (fs.existsSync('./test-exports')) {
      fs.rmSync('./test-exports', { recursive: true, force: true });
    }
    if (fs.existsSync('./test-archives')) {
      fs.rmSync('./test-archives', { recursive: true, force: true });
    }
    if (fs.existsSync(dbPath)) {
      fs.unlinkSync(dbPath);
    }
  }
}

// Run tests
testExportService().catch(console.error);
