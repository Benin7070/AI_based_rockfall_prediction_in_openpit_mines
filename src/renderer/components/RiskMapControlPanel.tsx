import React, { useState, useEffect } from 'react';
import { useRiskMapStore } from '../stores/useRiskMapStore';

interface RiskMapControlPanelProps {
  onGenerateClick?: () => void;
  onImportClick?: () => void;
  onExportClick?: () => void;
  onHistoryClick?: () => void;
  onConfigClick?: () => void;
}

/**
 * RiskMapControlPanel Component
 * 
 * Provides UI controls for risk map operations:
 * - Generate new risk map
 * - Import risk map from file
 * - Export risk map to file
 * - View risk map history
 * - Configure settings
 * - Scheduler controls
 */
export const RiskMapControlPanel: React.FC<RiskMapControlPanelProps> = ({
  onGenerateClick,
  onImportClick,
  onExportClick,
  onHistoryClick,
  onConfigClick,
}) => {
  const {
    currentRiskMap,
    allRiskMaps,
    loading,
    error,
    overlayOpacity,
    showBoundaries,
    setOverlayOpacity,
    setShowBoundaries,
    setCurrentRiskMap,
  } = useRiskMapStore();

  const [schedulerStatus, setSchedulerStatus] = useState<any>(null);
  const [loadingScheduler, setLoadingScheduler] = useState(false);

  // Load scheduler status
  useEffect(() => {
    const loadSchedulerStatus = async () => {
      try {
        if (!window.electronAPI?.riskMap) return;
        
        const result = await window.electronAPI.riskMap.getSchedulerStatus();
        if (result.success && result.data) {
          setSchedulerStatus(result.data);
        }
      } catch (err) {
        console.error('Failed to load scheduler status:', err);
      }
    };

    loadSchedulerStatus();
    
    // Refresh every 30 seconds
    const interval = setInterval(loadSchedulerStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  // Load all risk maps
  useEffect(() => {
    const loadRiskMaps = async () => {
      try {
        if (!window.electronAPI?.riskMap) return;
        
        const result = await window.electronAPI.riskMap.getAll();
        if (result.success && result.data) {
          useRiskMapStore.getState().setAllRiskMaps(result.data);
        }
      } catch (err) {
        console.error('Failed to load risk maps:', err);
      }
    };

    loadRiskMaps();
  }, []);

  const handleGenerateRiskMap = async () => {
    if (onGenerateClick) {
      onGenerateClick();
    }
  };

  const handleImportRiskMap = async () => {
    if (onImportClick) {
      onImportClick();
    } else {
      try {
        if (!window.electronAPI?.riskMap) return;
        
        const result = await window.electronAPI.riskMap.importFile();
        if (result.success) {
          alert('Risk map imported successfully!');
          // Reload risk maps
          const mapsResult = await window.electronAPI.riskMap.getAll();
          if (mapsResult.success && mapsResult.data) {
            useRiskMapStore.getState().setAllRiskMaps(mapsResult.data);
          }
        } else {
          alert(`Import failed: ${result.error}`);
        }
      } catch (err) {
        alert(`Import error: ${err instanceof Error ? err.message : 'Unknown error'}`);
      }
    }
  };

  const handleExportRiskMap = async () => {
    if (onExportClick) {
      onExportClick();
    } else if (currentRiskMap) {
      try {
        if (!window.electronAPI?.riskMap) return;
        
        const result = await window.electronAPI.riskMap.exportFile(currentRiskMap.id, 'json');
        if (result.success) {
          alert('Risk map exported successfully!');
        } else {
          alert(`Export failed: ${result.error}`);
        }
      } catch (err) {
        alert(`Export error: ${err instanceof Error ? err.message : 'Unknown error'}`);
      }
    }
  };

  const handleToggleScheduler = async () => {
    setLoadingScheduler(true);
    try {
      if (!window.electronAPI?.riskMap) return;
      
      if (schedulerStatus?.isRunning) {
        const result = await window.electronAPI.riskMap.stopScheduler();
        if (result.success) {
          setSchedulerStatus({ ...schedulerStatus, isRunning: false });
        }
      } else {
        // Start with default 6-day interval
        const result = await window.electronAPI.riskMap.startScheduler(6, {
          id: 'default-mine',
          name: 'Default Mine Area',
          bounds: { north: 40.53, south: 40.51, east: -112.14, west: -112.16 },
          centerPoint: [40.5233, -112.1508],
          area: 7.7,
        });
        if (result.success) {
          setSchedulerStatus({ ...schedulerStatus, isRunning: true });
        }
      }
    } catch (err) {
      console.error('Failed to toggle scheduler:', err);
    } finally {
      setLoadingScheduler(false);
    }
  };

  const handleTriggerUpdate = async () => {
    try {
      if (!window.electronAPI?.riskMap) return;
      
      const result = await window.electronAPI.riskMap.generate({
        id: 'default-mine',
        name: 'Default Mine Area',
        bounds: { north: 40.53, south: 40.51, east: -112.14, west: -112.16 },
        centerPoint: [40.5233, -112.1508],
        area: 7.7,
      });
      
      if (result.success) {
        alert('Risk map update triggered successfully!');
        // Reload risk maps
        const mapsResult = await window.electronAPI.riskMap.getAll();
        if (mapsResult.success && mapsResult.data) {
          useRiskMapStore.getState().setAllRiskMaps(mapsResult.data);
        }
      } else {
        alert(`Update failed: ${result.error}`);
      }
    } catch (err) {
      alert(`Update error: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-4 space-y-4">
      {/* Header */}
      <div className="border-b pb-3">
        <h2 className="text-xl font-bold text-gray-800">Risk Map Controls</h2>
        <p className="text-sm text-gray-600 mt-1">
          Manage risk maps and scheduler settings
        </p>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Current Risk Map */}
      <div className="space-y-2">
        <label className="block text-sm font-semibold text-gray-700">
          Current Risk Map
        </label>
        <select
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          value={currentRiskMap?.id || ''}
          onChange={(e) => {
            const selected = allRiskMaps.find(m => m.id === e.target.value);
            setCurrentRiskMap(selected || null);
          }}
          disabled={loading}
        >
          <option value="">No risk map selected</option>
          {allRiskMaps.map((map) => (
            <option key={map.id} value={map.id}>
              {new Date(map.timestamp).toLocaleString()} - {map.zones.length} zones
            </option>
          ))}
        </select>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={handleGenerateRiskMap}
          disabled={loading}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors text-sm font-medium"
        >
          🗺️ Generate
        </button>
        
        <button
          onClick={handleImportRiskMap}
          disabled={loading}
          className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors text-sm font-medium"
        >
          📥 Import
        </button>
        
        <button
          onClick={handleExportRiskMap}
          disabled={loading || !currentRiskMap}
          className="px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors text-sm font-medium"
        >
          📤 Export
        </button>
        
        <button
          onClick={onHistoryClick}
          disabled={loading}
          className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors text-sm font-medium"
        >
          📜 History
        </button>
      </div>

      {/* Scheduler Controls */}
      <div className="border-t pt-3 space-y-3">
        <h3 className="text-sm font-semibold text-gray-700">Automatic Updates</h3>
        
        {schedulerStatus && (
          <div className="bg-gray-50 rounded p-3 space-y-2 text-sm">
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Status:</span>
              <span className={`font-semibold ${schedulerStatus.isRunning ? 'text-green-600' : 'text-gray-500'}`}>
                {schedulerStatus.isRunning ? '🟢 Running' : '⚫ Stopped'}
              </span>
            </div>
            
            {schedulerStatus.nextUpdate && (
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Next Update:</span>
                <span className="font-medium text-gray-800">
                  {new Date(schedulerStatus.nextUpdate).toLocaleString()}
                </span>
              </div>
            )}
            
            {schedulerStatus.lastUpdate && (
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Last Update:</span>
                <span className="font-medium text-gray-800">
                  {new Date(schedulerStatus.lastUpdate).toLocaleString()}
                </span>
              </div>
            )}
          </div>
        )}
        
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={handleToggleScheduler}
            disabled={loadingScheduler}
            className={`px-4 py-2 text-white rounded-md transition-colors text-sm font-medium ${
              schedulerStatus?.isRunning
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-green-600 hover:bg-green-700'
            } disabled:bg-gray-400 disabled:cursor-not-allowed`}
          >
            {schedulerStatus?.isRunning ? '⏸️ Stop' : '▶️ Start'}
          </button>
          
          <button
            onClick={handleTriggerUpdate}
            disabled={loading}
            className="px-4 py-2 bg-orange-600 text-white rounded-md hover:bg-orange-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors text-sm font-medium"
          >
            🔄 Update Now
          </button>
        </div>
      </div>

      {/* Display Settings */}
      <div className="border-t pt-3 space-y-3">
        <h3 className="text-sm font-semibold text-gray-700">Display Settings</h3>
        
        {/* Opacity Slider */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label className="text-sm text-gray-600">Opacity</label>
            <span className="text-sm font-medium text-gray-800">
              {Math.round(overlayOpacity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={overlayOpacity * 100}
            onChange={(e) => setOverlayOpacity(parseInt(e.target.value) / 100)}
            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
          />
        </div>
        
        {/* Show Boundaries Toggle */}
        <div className="flex items-center justify-between">
          <label className="text-sm text-gray-600">Show Boundaries</label>
          <button
            onClick={() => setShowBoundaries(!showBoundaries)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              showBoundaries ? 'bg-blue-600' : 'bg-gray-300'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                showBoundaries ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Configuration Button */}
      <button
        onClick={onConfigClick}
        className="w-full px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 transition-colors text-sm font-medium border border-gray-300"
      >
        ⚙️ Advanced Configuration
      </button>
    </div>
  );
};
