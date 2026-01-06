/**
 * DataExportPanel - UI for data export and archival management
 */

import React, { useState, useEffect } from 'react';

interface ExportOptions {
  type: 'environmental' | 'radar' | 'predictions' | 'logs' | 'all';
  format: 'csv' | 'json';
  dateRange?: { start: Date; end: Date };
  zoneId?: string;
  deploymentId?: string;
}

interface StorageInfo {
  totalSpace: number;
  usedSpace: number;
  freeSpace: number;
  usagePercent: number;
  databaseSize: number;
}

interface ExportFile {
  name: string;
  size: number;
  created: Date;
}

export const DataExportPanel: React.FC = () => {
  const [exportType, setExportType] = useState<'environmental' | 'radar' | 'predictions' | 'logs' | 'all'>('all');
  const [exportFormat, setExportFormat] = useState<'csv' | 'json'>('json');
  const [useDataRange, setUseDataRange] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState('');
  
  const [storageInfo, setStorageInfo] = useState<StorageInfo | null>(null);
  const [exports, setExports] = useState<ExportFile[]>([]);
  const [archives, setArchives] = useState<ExportFile[]>([]);
  
  const [archivalDays, setArchivalDays] = useState(90);
  const [archivalTypes, setArchivalTypes] = useState<('environmental' | 'radar' | 'logs')[]>(['environmental', 'radar', 'logs']);
  const [deleteAfterArchive, setDeleteAfterArchive] = useState(true);
  const [isArchiving, setIsArchiving] = useState(false);
  const [archivalMessage, setArchivalMessage] = useState('');
  
  const [archivalStatus, setArchivalStatus] = useState<any>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    // Load storage info
    const storageResult = await window.electronAPI.getStorageInfo();
    if (storageResult.success && storageResult.storageInfo) {
      setStorageInfo(storageResult.storageInfo);
    }

    // Load exports list
    const exportsResult = await window.electronAPI.listExports();
    if (exportsResult.success && exportsResult.exports) {
      setExports(exportsResult.exports);
    }

    // Load archives list
    const archivesResult = await window.electronAPI.listArchives();
    if (archivesResult.success && archivesResult.archives) {
      setArchives(archivesResult.archives);
    }

    // Load archival status
    const statusResult = await window.electronAPI.getArchivalStatus();
    if (statusResult.success) {
      setArchivalStatus(statusResult);
      if (statusResult.config) {
        setArchivalDays(statusResult.config.retentionDays);
        setArchivalTypes(statusResult.config.types);
        setDeleteAfterArchive(statusResult.config.deleteAfterArchive);
      }
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    setExportMessage('');

    try {
      const options: ExportOptions = {
        type: exportType,
        format: exportFormat
      };

      if (useDataRange && startDate && endDate) {
        options.dateRange = {
          start: new Date(startDate),
          end: new Date(endDate)
        };
      }

      if (zoneId) {
        options.zoneId = zoneId;
      }

      const result = await window.electronAPI.exportData(options);

      if (result.success) {
        setExportMessage(`Export successful! File saved to: ${result.path}`);
        loadData(); // Refresh exports list
      } else {
        setExportMessage(`Export failed: ${result.error}`);
      }
    } catch (error) {
      setExportMessage(`Export error: ${(error as Error).message}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleArchival = async () => {
    setIsArchiving(true);
    setArchivalMessage('');

    try {
      const result = await window.electronAPI.triggerArchival({
        olderThanDays: archivalDays,
        types: archivalTypes,
        deleteAfterArchive
      });

      if (result.success) {
        setArchivalMessage(`Archival successful! ${result.archived} records archived.`);
        loadData(); // Refresh storage info and archives list
      } else {
        setArchivalMessage(`Archival failed: ${result.error}`);
      }
    } catch (error) {
      setArchivalMessage(`Archival error: ${(error as Error).message}`);
    } finally {
      setIsArchiving(false);
    }
  };

  const handleCleanupExports = async () => {
    try {
      const result = await window.electronAPI.cleanupExports(30);
      if (result.success) {
        setExportMessage(`Cleaned up ${result.deletedCount} old export files`);
        loadData();
      }
    } catch (error) {
      setExportMessage(`Cleanup error: ${(error as Error).message}`);
    }
  };

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  const formatDate = (date: Date | string): string => {
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toLocaleString();
  };

  return (
    <div className="p-6 space-y-6">
      <h2 className="text-2xl font-bold text-gray-800">Data Export & Archival</h2>

      {/* Storage Information */}
      {storageInfo && (
        <div className="bg-white rounded-lg shadow p-4">
          <h3 className="text-lg font-semibold mb-3">Storage Information</h3>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-gray-600">Database Size:</span>
              <span className="font-medium">{formatBytes(storageInfo.databaseSize)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Storage Usage:</span>
              <span className="font-medium">{storageInfo.usagePercent.toFixed(2)}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2.5">
              <div
                className={`h-2.5 rounded-full ${
                  storageInfo.usagePercent > 80 ? 'bg-red-600' :
                  storageInfo.usagePercent > 60 ? 'bg-yellow-500' :
                  'bg-green-600'
                }`}
                style={{ width: `${Math.min(storageInfo.usagePercent, 100)}%` }}
              ></div>
            </div>
          </div>
        </div>
      )}

      {/* Export Section */}
      <div className="bg-white rounded-lg shadow p-4">
        <h3 className="text-lg font-semibold mb-4">Export Data</h3>
        
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Data Type
              </label>
              <select
                value={exportType}
                onChange={(e) => setExportType(e.target.value as any)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Data</option>
                <option value="environmental">Environmental Sensors</option>
                <option value="radar">Radar Sensors</option>
                <option value="predictions">Predictions</option>
                <option value="logs">System Logs</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Format
              </label>
              <select
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as 'csv' | 'json')}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="json">JSON</option>
                <option value="csv">CSV</option>
              </select>
            </div>
          </div>

          <div>
            <label className="flex items-center space-x-2">
              <input
                type="checkbox"
                checked={useDataRange}
                onChange={(e) => setUseDataRange(e.target.checked)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-sm font-medium text-gray-700">Use Date Range</span>
            </label>
          </div>

          {useDataRange && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Start Date
                </label>
                <input
                  type="datetime-local"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  End Date
                </label>
                <input
                  type="datetime-local"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Zone ID (Optional)
            </label>
            <input
              type="text"
              value={zoneId}
              onChange={(e) => setZoneId(e.target.value)}
              placeholder="Leave empty for all zones"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <button
            onClick={handleExport}
            disabled={isExporting}
            className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
          >
            {isExporting ? 'Exporting...' : 'Export Data'}
          </button>

          {exportMessage && (
            <div className={`p-3 rounded-md ${exportMessage.includes('successful') ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
              {exportMessage}
            </div>
          )}
        </div>
      </div>

      {/* Archival Section */}
      <div className="bg-white rounded-lg shadow p-4">
        <h3 className="text-lg font-semibold mb-4">Data Archival</h3>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Archive data older than (days)
            </label>
            <input
              type="number"
              value={archivalDays}
              onChange={(e) => setArchivalDays(parseInt(e.target.value))}
              min="1"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Data Types to Archive
            </label>
            <div className="space-y-2">
              {(['environmental', 'radar', 'logs'] as const).map((type) => (
                <label key={type} className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={archivalTypes.includes(type)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setArchivalTypes([...archivalTypes, type]);
                      } else {
                        setArchivalTypes(archivalTypes.filter(t => t !== type));
                      }
                    }}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm text-gray-700 capitalize">{type}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="flex items-center space-x-2">
              <input
                type="checkbox"
                checked={deleteAfterArchive}
                onChange={(e) => setDeleteAfterArchive(e.target.checked)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-sm font-medium text-gray-700">Delete data after archiving</span>
            </label>
          </div>

          {archivalStatus && (
            <div className="p-3 bg-blue-50 rounded-md">
              <p className="text-sm text-blue-800">
                Automatic archival: <span className="font-medium">{archivalStatus.isRunning ? 'Enabled' : 'Disabled'}</span>
              </p>
              {archivalStatus.config && (
                <p className="text-sm text-blue-800">
                  Schedule: {archivalStatus.config.schedule}
                </p>
              )}
            </div>
          )}

          <button
            onClick={handleArchival}
            disabled={isArchiving || archivalTypes.length === 0}
            className="w-full bg-purple-600 text-white py-2 px-4 rounded-md hover:bg-purple-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
          >
            {isArchiving ? 'Archiving...' : 'Archive Now'}
          </button>

          {archivalMessage && (
            <div className={`p-3 rounded-md ${archivalMessage.includes('successful') ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
              {archivalMessage}
            </div>
          )}
        </div>
      </div>

      {/* Recent Exports */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold">Recent Exports</h3>
          <button
            onClick={handleCleanupExports}
            className="text-sm text-red-600 hover:text-red-700"
          >
            Cleanup Old Files
          </button>
        </div>
        
        {exports.length > 0 ? (
          <div className="space-y-2">
            {exports.slice(0, 5).map((file, index) => (
              <div key={index} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                <div>
                  <p className="text-sm font-medium text-gray-800">{file.name}</p>
                  <p className="text-xs text-gray-500">{formatDate(file.created)}</p>
                </div>
                <span className="text-sm text-gray-600">{formatBytes(file.size)}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500">No exports available</p>
        )}
      </div>

      {/* Recent Archives */}
      <div className="bg-white rounded-lg shadow p-4">
        <h3 className="text-lg font-semibold mb-4">Recent Archives</h3>
        
        {archives.length > 0 ? (
          <div className="space-y-2">
            {archives.slice(0, 5).map((file, index) => (
              <div key={index} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                <div>
                  <p className="text-sm font-medium text-gray-800">{file.name}</p>
                  <p className="text-xs text-gray-500">{formatDate(file.created)}</p>
                </div>
                <span className="text-sm text-gray-600">{formatBytes(file.size)}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500">No archives available</p>
        )}
      </div>
    </div>
  );
};
