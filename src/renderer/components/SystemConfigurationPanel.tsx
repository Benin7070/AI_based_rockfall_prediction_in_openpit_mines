import React, { useState } from 'react';
import { useConfigStore } from '../stores/useConfigStore';

interface SystemConfigurationPanelProps {
  onClose?: () => void;
}

export const SystemConfigurationPanel: React.FC<SystemConfigurationPanelProps> = ({ onClose }) => {
  const { config, updateMineConfig, updateHardwareConfig, updateMLConfig, updateAlertsConfig, updateDatabaseConfig, isDirty, markClean } = useConfigStore();
  
  const [activeTab, setActiveTab] = useState<'mine' | 'hardware' | 'ml' | 'alerts' | 'database'>('mine');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');

  // Mine configuration state
  const [mineName, setMineName] = useState(config.mine.name);
  const [mapLat, setMapLat] = useState(config.mine.mapCenter[0].toString());
  const [mapLng, setMapLng] = useState(config.mine.mapCenter[1].toString());

  // Hardware configuration state
  const [envInterval, setEnvInterval] = useState(config.hardware.pollingIntervals.environmental.toString());
  const [radarInterval, setRadarInterval] = useState(config.hardware.pollingIntervals.radar.toString());
  const [connectionTimeout, setConnectionTimeout] = useState(config.hardware.connectionTimeout.toString());
  const [maxRetries, setMaxRetries] = useState(config.hardware.maxRetries.toString());

  // ML configuration state
  const [simulationMode, setSimulationMode] = useState(config.ml.simulationMode);
  const [modelEndpoint, setModelEndpoint] = useState(config.ml.modelEndpoint);
  const [confidenceThreshold, setConfidenceThreshold] = useState(config.ml.confidenceThreshold.toString());

  // Alerts configuration state
  const [enableSound, setEnableSound] = useState(config.alerts.enableSound);
  const [enableNotifications, setEnableNotifications] = useState(config.alerts.enableNotifications);
  const [vibrationThreshold, setVibrationThreshold] = useState(config.alerts.criticalThresholds.vibration.toString());
  const [deformationThreshold, setDeformationThreshold] = useState(config.alerts.criticalThresholds.deformation.toString());
  const [timeToEventThreshold, setTimeToEventThreshold] = useState(config.alerts.criticalThresholds.timeToEvent.toString());

  // Database configuration state
  const [dbPath, setDbPath] = useState(config.database.path);
  const [backupInterval, setBackupInterval] = useState((config.database.backupInterval / 3600000).toString()); // Convert to hours

  const handleSave = async () => {
    try {
      setSaveStatus('saving');
      setErrorMessage('');

      // Update all configurations
      updateMineConfig({
        name: mineName,
        mapCenter: [parseFloat(mapLat), parseFloat(mapLng)],
      });

      updateHardwareConfig({
        pollingIntervals: {
          environmental: parseInt(envInterval),
          radar: parseInt(radarInterval),
        },
        connectionTimeout: parseInt(connectionTimeout),
        maxRetries: parseInt(maxRetries),
      });

      updateMLConfig({
        simulationMode,
        modelEndpoint,
        confidenceThreshold: parseFloat(confidenceThreshold),
      });

      updateAlertsConfig({
        enableSound,
        enableNotifications,
        criticalThresholds: {
          vibration: parseFloat(vibrationThreshold),
          deformation: parseFloat(deformationThreshold),
          timeToEvent: parseFloat(timeToEventThreshold),
        },
      });

      updateDatabaseConfig({
        path: dbPath,
        backupInterval: parseFloat(backupInterval) * 3600000, // Convert hours to ms
      });

      // Save to file via IPC
      await window.electronAPI.updateConfiguration(config);
      
      markClean();
      setSaveStatus('saved');
      
      setTimeout(() => {
        setSaveStatus('idle');
      }, 2000);
    } catch (error) {
      console.error('Error saving configuration:', error);
      setSaveStatus('error');
      setErrorMessage(error instanceof Error ? error.message : 'Failed to save configuration');
    }
  };

  const handleReset = () => {
    // Reset to current config values
    setMineName(config.mine.name);
    setMapLat(config.mine.mapCenter[0].toString());
    setMapLng(config.mine.mapCenter[1].toString());
    setEnvInterval(config.hardware.pollingIntervals.environmental.toString());
    setRadarInterval(config.hardware.pollingIntervals.radar.toString());
    setConnectionTimeout(config.hardware.connectionTimeout.toString());
    setMaxRetries(config.hardware.maxRetries.toString());
    setSimulationMode(config.ml.simulationMode);
    setModelEndpoint(config.ml.modelEndpoint);
    setConfidenceThreshold(config.ml.confidenceThreshold.toString());
    setEnableSound(config.alerts.enableSound);
    setEnableNotifications(config.alerts.enableNotifications);
    setVibrationThreshold(config.alerts.criticalThresholds.vibration.toString());
    setDeformationThreshold(config.alerts.criticalThresholds.deformation.toString());
    setTimeToEventThreshold(config.alerts.criticalThresholds.timeToEvent.toString());
    setDbPath(config.database.path);
    setBackupInterval((config.database.backupInterval / 3600000).toString());
  };

  const handleExport = async () => {
    try {
      const result = await (window.electronAPI as any).exportConfiguration();
      if (result.success) {
        alert(`Configuration exported to: ${result.path}`);
      } else {
        alert(`Export failed: ${result.error}`);
      }
    } catch (error) {
      console.error('Error exporting configuration:', error);
      alert('Failed to export configuration');
    }
  };

  const handleImport = async () => {
    try {
      const result = await (window.electronAPI as any).importConfiguration();
      if (result.success) {
        alert('Configuration imported successfully. Please restart the application.');
        window.location.reload();
      } else {
        alert(`Import failed: ${result.error}`);
      }
    } catch (error) {
      console.error('Error importing configuration:', error);
      alert('Failed to import configuration');
    }
  };

  const handleBackup = async () => {
    try {
      const result = await (window.electronAPI as any).backupConfiguration();
      if (result.success) {
        alert('Configuration backup created successfully');
      } else {
        alert(`Backup failed: ${result.error}`);
      }
    } catch (error) {
      console.error('Error creating backup:', error);
      alert('Failed to create backup');
    }
  };

  const handleRestore = async () => {
    if (!confirm('Are you sure you want to restore from backup? This will overwrite current settings.')) {
      return;
    }

    try {
      const result = await (window.electronAPI as any).restoreConfiguration();
      if (result.success) {
        alert('Configuration restored from backup. Please restart the application.');
        window.location.reload();
      } else {
        alert(`Restore failed: ${result.error}`);
      }
    } catch (error) {
      console.error('Error restoring configuration:', error);
      alert('Failed to restore from backup');
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 max-w-4xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">System Configuration</h2>
        {onClose && (
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            ✕
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 mb-6">
        <button
          onClick={() => setActiveTab('mine')}
          className={`px-4 py-2 font-medium ${
            activeTab === 'mine'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-600 hover:text-gray-800'
          }`}
        >
          Mine
        </button>
        <button
          onClick={() => setActiveTab('hardware')}
          className={`px-4 py-2 font-medium ${
            activeTab === 'hardware'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-600 hover:text-gray-800'
          }`}
        >
          Hardware
        </button>
        <button
          onClick={() => setActiveTab('ml')}
          className={`px-4 py-2 font-medium ${
            activeTab === 'ml'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-600 hover:text-gray-800'
          }`}
        >
          ML Model
        </button>
        <button
          onClick={() => setActiveTab('alerts')}
          className={`px-4 py-2 font-medium ${
            activeTab === 'alerts'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-600 hover:text-gray-800'
          }`}
        >
          Alerts
        </button>
        <button
          onClick={() => setActiveTab('database')}
          className={`px-4 py-2 font-medium ${
            activeTab === 'database'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-600 hover:text-gray-800'
          }`}
        >
          Database
        </button>
      </div>

      {/* Tab Content */}
      <div className="space-y-4 mb-6">
        {activeTab === 'mine' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Mine Name
              </label>
              <input
                type="text"
                value={mineName}
                onChange={(e) => setMineName(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Map Center Latitude
                </label>
                <input
                  type="number"
                  step="0.0001"
                  value={mapLat}
                  onChange={(e) => setMapLat(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Map Center Longitude
                </label>
                <input
                  type="number"
                  step="0.0001"
                  value={mapLng}
                  onChange={(e) => setMapLng(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'hardware' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Environmental Polling Interval (ms)
                </label>
                <input
                  type="number"
                  min="100"
                  max="10000"
                  value={envInterval}
                  onChange={(e) => setEnvInterval(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">Range: 100-10000ms</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Radar Polling Interval (ms)
                </label>
                <input
                  type="number"
                  min="100"
                  max="10000"
                  value={radarInterval}
                  onChange={(e) => setRadarInterval(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">Range: 100-10000ms</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Connection Timeout (ms)
                </label>
                <input
                  type="number"
                  min="1000"
                  max="30000"
                  value={connectionTimeout}
                  onChange={(e) => setConnectionTimeout(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">Range: 1000-30000ms</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Max Retries
                </label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={maxRetries}
                  onChange={(e) => setMaxRetries(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">Range: 1-10</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'ml' && (
          <div className="space-y-4">
            <div className="flex items-center">
              <input
                type="checkbox"
                id="simulationMode"
                checked={simulationMode}
                onChange={(e) => setSimulationMode(e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label htmlFor="simulationMode" className="ml-2 block text-sm text-gray-700">
                Simulation Mode (use simulated ML models)
              </label>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Model Endpoint URL
              </label>
              <input
                type="text"
                value={modelEndpoint}
                onChange={(e) => setModelEndpoint(e.target.value)}
                disabled={simulationMode}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Confidence Threshold
              </label>
              <input
                type="number"
                min="0"
                max="1"
                step="0.1"
                value={confidenceThreshold}
                onChange={(e) => setConfidenceThreshold(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-500 mt-1">Range: 0-1</p>
            </div>
          </div>
        )}

        {activeTab === 'alerts' && (
          <div className="space-y-4">
            <div className="flex items-center">
              <input
                type="checkbox"
                id="enableSound"
                checked={enableSound}
                onChange={(e) => setEnableSound(e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label htmlFor="enableSound" className="ml-2 block text-sm text-gray-700">
                Enable Sound Alerts
              </label>
            </div>
            <div className="flex items-center">
              <input
                type="checkbox"
                id="enableNotifications"
                checked={enableNotifications}
                onChange={(e) => setEnableNotifications(e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label htmlFor="enableNotifications" className="ml-2 block text-sm text-gray-700">
                Enable Desktop Notifications
              </label>
            </div>
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-2">Critical Thresholds</h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">
                    Vibration Threshold
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="1000"
                    value={vibrationThreshold}
                    onChange={(e) => setVibrationThreshold(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-xs text-gray-500 mt-1">Range: 0-1000</p>
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">
                    Deformation Threshold (mm)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="1000"
                    value={deformationThreshold}
                    onChange={(e) => setDeformationThreshold(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-xs text-gray-500 mt-1">Range: 0-1000mm</p>
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">
                    Time to Event Threshold (hours)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="168"
                    value={timeToEventThreshold}
                    onChange={(e) => setTimeToEventThreshold(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-xs text-gray-500 mt-1">Range: 1-168 hours (1 week)</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'database' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Database Path
              </label>
              <input
                type="text"
                value={dbPath}
                onChange={(e) => setDbPath(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Backup Interval (hours)
              </label>
              <input
                type="number"
                min="1"
                max="168"
                value={backupInterval}
                onChange={(e) => setBackupInterval(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-500 mt-1">Range: 1-168 hours (1 week)</p>
            </div>
          </div>
        )}
      </div>

      {/* Error Message */}
      {errorMessage && (
        <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
          {errorMessage}
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex justify-between items-center pt-4 border-t border-gray-200">
        <div className="space-x-2">
          <button
            onClick={handleExport}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
          >
            Export
          </button>
          <button
            onClick={handleImport}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
          >
            Import
          </button>
          <button
            onClick={handleBackup}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
          >
            Backup
          </button>
          <button
            onClick={handleRestore}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
          >
            Restore
          </button>
        </div>
        <div className="space-x-2">
          <button
            onClick={handleReset}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
          >
            Reset
          </button>
          <button
            onClick={handleSave}
            disabled={saveStatus === 'saving'}
            className={`px-4 py-2 text-sm font-medium text-white rounded-md ${
              saveStatus === 'saving'
                ? 'bg-gray-400 cursor-not-allowed'
                : saveStatus === 'saved'
                ? 'bg-green-600 hover:bg-green-700'
                : saveStatus === 'error'
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'saved' ? 'Saved!' : 'Save Changes'}
          </button>
        </div>
      </div>

      {isDirty && saveStatus === 'idle' && (
        <p className="text-sm text-yellow-600 mt-2 text-right">
          You have unsaved changes
        </p>
      )}
    </div>
  );
};
