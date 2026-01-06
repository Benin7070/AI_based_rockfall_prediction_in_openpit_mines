import React, { useState, useEffect } from 'react';

interface RiskMapConfig {
  gridCellSize: number;
  updateIntervalDays: number;
  riskThresholds: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
}

interface RiskMapConfigDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (config: RiskMapConfig) => void;
  initialConfig?: Partial<RiskMapConfig>;
}

const DEFAULT_CONFIG: RiskMapConfig = {
  gridCellSize: 100, // meters
  updateIntervalDays: 6,
  riskThresholds: {
    critical: 1.0,  // FoS < 1.0
    high: 1.5,      // FoS < 1.5
    medium: 2.0,    // FoS < 2.0
    low: 2.5,       // FoS < 2.5
  },
};

/**
 * RiskMapConfigDialog Component
 * 
 * Configuration dialog for risk map settings:
 * - Grid cell size
 * - Update interval
 * - Risk level thresholds
 */
export const RiskMapConfigDialog: React.FC<RiskMapConfigDialogProps> = ({
  isOpen,
  onClose,
  onSave,
  initialConfig,
}) => {
  const [config, setConfig] = useState<RiskMapConfig>({
    ...DEFAULT_CONFIG,
    ...initialConfig,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (initialConfig) {
      setConfig({ ...DEFAULT_CONFIG, ...initialConfig });
    }
  }, [initialConfig]);

  const validateConfig = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (config.gridCellSize < 10 || config.gridCellSize > 500) {
      newErrors.gridCellSize = 'Cell size must be between 10 and 500 meters';
    }

    if (config.updateIntervalDays < 1 || config.updateIntervalDays > 365) {
      newErrors.updateIntervalDays = 'Update interval must be between 1 and 365 days';
    }

    if (config.riskThresholds.critical >= config.riskThresholds.high) {
      newErrors.thresholds = 'Thresholds must be in ascending order';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = () => {
    if (validateConfig()) {
      onSave(config);
      onClose();
    }
  };

  const handleReset = () => {
    setConfig(DEFAULT_CONFIG);
    setErrors({});
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[2000]">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="border-b px-6 py-4 flex justify-between items-center sticky top-0 bg-white">
          <h2 className="text-2xl font-bold text-gray-800">Risk Map Configuration</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 text-2xl leading-none"
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-4 space-y-6">
          {/* Grid Configuration */}
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-gray-800">Grid Configuration</h3>
            
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">
                Grid Cell Size (meters)
              </label>
              <input
                type="number"
                min="10"
                max="500"
                value={config.gridCellSize}
                onChange={(e) => setConfig({ ...config, gridCellSize: parseInt(e.target.value) || 100 })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-900 placeholder-gray-400"
              />
              {errors.gridCellSize && (
                <p className="text-sm text-red-600">{errors.gridCellSize}</p>
              )}
              <p className="text-xs text-gray-500">
                Recommended: 100m for 7.7 km² area (~770 zones)
              </p>
            </div>
          </div>

          {/* Update Schedule */}
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-gray-800">Update Schedule</h3>
            
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">
                Update Interval (days)
              </label>
              <input
                type="number"
                min="1"
                max="365"
                value={config.updateIntervalDays}
                onChange={(e) => setConfig({ ...config, updateIntervalDays: parseInt(e.target.value) || 6 })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-900 placeholder-gray-400"
              />
              {errors.updateIntervalDays && (
                <p className="text-sm text-red-600">{errors.updateIntervalDays}</p>
              )}
              <p className="text-xs text-gray-500">
                Default: 6 days (matches Sentinel satellite revisit time)
              </p>
            </div>
          </div>

          {/* Risk Thresholds */}
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-gray-800">Risk Level Thresholds (Factor of Safety)</h3>
            
            {errors.thresholds && (
              <p className="text-sm text-red-600">{errors.thresholds}</p>
            )}
            
            <div className="space-y-3">
              <div className="flex items-center space-x-4">
                <div className="w-24 h-6 bg-gray-900 rounded flex items-center justify-center">
                  <span className="text-white text-xs font-semibold">Critical</span>
                </div>
                <span className="text-sm text-gray-600">FoS &lt;</span>
                <input
                  type="number"
                  step="0.1"
                  min="0.5"
                  max="3.0"
                  value={config.riskThresholds.critical}
                  onChange={(e) => setConfig({
                    ...config,
                    riskThresholds: { ...config.riskThresholds, critical: parseFloat(e.target.value) || 1.0 }
                  })}
                  className="w-20 px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-900 placeholder-gray-400"
                />
              </div>

              <div className="flex items-center space-x-4">
                <div className="w-24 h-6 bg-red-500 rounded flex items-center justify-center">
                  <span className="text-white text-xs font-semibold">High</span>
                </div>
                <span className="text-sm text-gray-600">FoS &lt;</span>
                <input
                  type="number"
                  step="0.1"
                  min="0.5"
                  max="3.0"
                  value={config.riskThresholds.high}
                  onChange={(e) => setConfig({
                    ...config,
                    riskThresholds: { ...config.riskThresholds, high: parseFloat(e.target.value) || 1.5 }
                  })}
                  className="w-20 px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-900 placeholder-gray-400"
                />
              </div>

              <div className="flex items-center space-x-4">
                <div className="w-24 h-6 bg-orange-500 rounded flex items-center justify-center">
                  <span className="text-white text-xs font-semibold">Medium</span>
                </div>
                <span className="text-sm text-gray-600">FoS &lt;</span>
                <input
                  type="number"
                  step="0.1"
                  min="0.5"
                  max="3.0"
                  value={config.riskThresholds.medium}
                  onChange={(e) => setConfig({
                    ...config,
                    riskThresholds: { ...config.riskThresholds, medium: parseFloat(e.target.value) || 2.0 }
                  })}
                  className="w-20 px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-900 placeholder-gray-400"
                />
              </div>

              <div className="flex items-center space-x-4">
                <div className="w-24 h-6 bg-yellow-500 rounded flex items-center justify-center">
                  <span className="text-white text-xs font-semibold">Low</span>
                </div>
                <span className="text-sm text-gray-600">FoS &lt;</span>
                <input
                  type="number"
                  step="0.1"
                  min="0.5"
                  max="3.0"
                  value={config.riskThresholds.low}
                  onChange={(e) => setConfig({
                    ...config,
                    riskThresholds: { ...config.riskThresholds, low: parseFloat(e.target.value) || 2.5 }
                  })}
                  className="w-20 px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-900 placeholder-gray-400"
                />
              </div>

              <div className="flex items-center space-x-4">
                <div className="w-24 h-6 bg-green-500 rounded flex items-center justify-center">
                  <span className="text-white text-xs font-semibold">Safe</span>
                </div>
                <span className="text-sm text-gray-600">FoS ≥ {config.riskThresholds.low}</span>
              </div>
            </div>
          </div>

          {/* Zone Generation Options removed as requested */}
        </div>

        {/* Footer */}
        <div className="border-t px-6 py-4 flex justify-between items-center sticky bottom-0 bg-white">
          <button
            onClick={handleReset}
            className="px-4 py-2 text-gray-700 hover:text-gray-900 font-medium"
          >
            Reset to Defaults
          </button>
          
          <div className="flex space-x-3">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 font-medium"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 font-medium"
            >
              Save Configuration
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
