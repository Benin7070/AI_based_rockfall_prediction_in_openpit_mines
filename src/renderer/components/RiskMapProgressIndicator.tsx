import React from 'react';

export type ProgressStage = 
  | 'idle'
  | 'generating-grid'
  | 'fetching-data'
  | 'calculating-fos'
  | 'storing-results'
  | 'complete'
  | 'error';

interface RiskMapProgressIndicatorProps {
  stage: ProgressStage;
  progress?: number; // 0-100
  message?: string;
  error?: string;
  totalZones?: number;
  processedZones?: number;
}

const STAGE_INFO: Record<ProgressStage, { label: string; icon: string; color: string }> = {
  idle: { label: 'Ready', icon: '⏸️', color: 'text-gray-500' },
  'generating-grid': { label: 'Generating Grid', icon: '🗺️', color: 'text-blue-600' },
  'fetching-data': { label: 'Fetching Sentinel Data', icon: '🛰️', color: 'text-purple-600' },
  'calculating-fos': { label: 'Calculating Factor of Safety', icon: '🧮', color: 'text-orange-600' },
  'storing-results': { label: 'Storing Results', icon: '💾', color: 'text-green-600' },
  complete: { label: 'Complete', icon: '✅', color: 'text-green-600' },
  error: { label: 'Error', icon: '❌', color: 'text-red-600' },
};

/**
 * RiskMapProgressIndicator Component
 * 
 * Displays progress for risk map generation operations:
 * - Grid generation
 * - Data fetching
 * - FoS calculation
 * - Result storage
 */
export const RiskMapProgressIndicator: React.FC<RiskMapProgressIndicatorProps> = ({
  stage,
  progress = 0,
  message,
  error,
  totalZones,
  processedZones,
}) => {
  const stageInfo = STAGE_INFO[stage];
  const isActive = stage !== 'idle' && stage !== 'complete' && stage !== 'error';

  if (stage === 'idle') {
    return null;
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-4 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <span className="text-2xl">{stageInfo.icon}</span>
          <span className={`font-semibold ${stageInfo.color}`}>
            {stageInfo.label}
          </span>
        </div>
        
        {isActive && (
          <div className="flex items-center space-x-2">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
            <span className="text-sm text-gray-600">{Math.round(progress)}%</span>
          </div>
        )}
        
        {stage === 'complete' && (
          <span className="text-sm font-medium text-green-600">Done!</span>
        )}
      </div>

      {/* Progress Bar */}
      {isActive && (
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div
            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {/* Message */}
      {message && (
        <p className="text-sm text-gray-600">{message}</p>
      )}

      {/* Zone Progress */}
      {totalZones && processedZones !== undefined && (
        <div className="text-sm text-gray-600">
          Processing zones: {processedZones} / {totalZones}
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Stage Steps */}
      {isActive && (
        <div className="flex items-center justify-between text-xs text-gray-500 pt-2 border-t">
          <div className={stage === 'generating-grid' ? 'font-semibold text-blue-600' : ''}>
            Grid
          </div>
          <div className="flex-1 h-px bg-gray-300 mx-2" />
          <div className={stage === 'fetching-data' ? 'font-semibold text-blue-600' : ''}>
            Data
          </div>
          <div className="flex-1 h-px bg-gray-300 mx-2" />
          <div className={stage === 'calculating-fos' ? 'font-semibold text-blue-600' : ''}>
            Calculate
          </div>
          <div className="flex-1 h-px bg-gray-300 mx-2" />
          <div className={stage === 'storing-results' ? 'font-semibold text-blue-600' : ''}>
            Store
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Compact version for inline display
 */
export const RiskMapProgressBadge: React.FC<{ stage: ProgressStage; progress?: number }> = ({
  stage,
  progress = 0,
}) => {
  const stageInfo = STAGE_INFO[stage];
  const isActive = stage !== 'idle' && stage !== 'complete' && stage !== 'error';

  if (stage === 'idle') {
    return null;
  }

  return (
    <div className="inline-flex items-center space-x-2 px-3 py-1 bg-gray-100 rounded-full">
      <span className="text-sm">{stageInfo.icon}</span>
      <span className={`text-xs font-medium ${stageInfo.color}`}>
        {stageInfo.label}
      </span>
      {isActive && (
        <>
          <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-blue-600"></div>
          <span className="text-xs text-gray-600">{Math.round(progress)}%</span>
        </>
      )}
    </div>
  );
};
