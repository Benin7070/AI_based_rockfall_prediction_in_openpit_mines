/**
 * AlertPanel - Full alert management panel
 * Shows all alerts with filtering and management capabilities
 */

import React, { useState, useMemo } from 'react';
import { Alert } from '../../shared/types';

interface AlertPanelProps {
  alerts: Alert[];
  onAcknowledge: (alertId: string) => void;
  onClearAll?: () => void;
  audioEnabled: boolean;
  onToggleAudio: (enabled: boolean) => void;
}

export const AlertPanel: React.FC<AlertPanelProps> = ({
  alerts,
  onAcknowledge,
  onClearAll,
  audioEnabled,
  onToggleAudio
}) => {
  const [filterSeverity, setFilterSeverity] = useState<Alert['severity'] | 'all'>('all');
  const [filterType, setFilterType] = useState<Alert['type'] | 'all'>('all');
  const [showAcknowledged, setShowAcknowledged] = useState(false);

  const filteredAlerts = useMemo(() => {
    return alerts
      .filter(alert => {
        if (!showAcknowledged && alert.acknowledged) return false;
        if (filterSeverity !== 'all' && alert.severity !== filterSeverity) return false;
        if (filterType !== 'all' && alert.type !== filterType) return false;
        return true;
      })
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }, [alerts, filterSeverity, filterType, showAcknowledged]);

  const stats = useMemo(() => {
    const unacknowledged = alerts.filter(a => !a.acknowledged);
    return {
      total: alerts.length,
      unacknowledged: unacknowledged.length,
      critical: unacknowledged.filter(a => a.severity === 'critical').length,
      warning: unacknowledged.filter(a => a.severity === 'warning').length,
      info: unacknowledged.filter(a => a.severity === 'info').length
    };
  }, [alerts]);

  const getSeverityColor = (severity: Alert['severity']) => {
    switch (severity) {
      case 'critical': return 'text-red-600 bg-red-100';
      case 'warning': return 'text-yellow-600 bg-yellow-100';
      case 'info': return 'text-blue-600 bg-blue-100';
    }
  };

  const getTypeLabel = (type: Alert['type']) => {
    switch (type) {
      case 'threshold_exceeded': return 'Threshold Exceeded';
      case 'prediction_critical': return 'Critical Prediction';
      case 'connection_lost': return 'Connection Lost';
      case 'system_error': return 'System Error';
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Alert Management</h2>
          <p className="text-sm text-gray-600 mt-1">
            {stats.unacknowledged} unacknowledged alert{stats.unacknowledged !== 1 ? 's' : ''}
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          {/* Audio toggle */}
          <button
            onClick={() => onToggleAudio(!audioEnabled)}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${
              audioEnabled 
                ? 'bg-blue-100 text-blue-700 hover:bg-blue-200' 
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
            title={audioEnabled ? 'Disable audio alerts' : 'Enable audio alerts'}
          >
            <span className="text-lg">{audioEnabled ? '🔊' : '🔇'}</span>
            <span className="text-sm font-medium">Audio</span>
          </button>

          {/* Clear all button */}
          {onClearAll && stats.total > 0 && (
            <button
              onClick={onClearAll}
              className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm font-medium"
            >
              Clear All
            </button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="bg-gray-50 rounded-lg p-3">
          <div className="text-2xl font-bold text-gray-900">{stats.total}</div>
          <div className="text-xs text-gray-600">Total Alerts</div>
        </div>
        <div className="bg-red-50 rounded-lg p-3">
          <div className="text-2xl font-bold text-red-600">{stats.critical}</div>
          <div className="text-xs text-red-700">Critical</div>
        </div>
        <div className="bg-yellow-50 rounded-lg p-3">
          <div className="text-2xl font-bold text-yellow-600">{stats.warning}</div>
          <div className="text-xs text-yellow-700">Warning</div>
        </div>
        <div className="bg-blue-50 rounded-lg p-3">
          <div className="text-2xl font-bold text-blue-600">{stats.info}</div>
          <div className="text-xs text-blue-700">Info</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6 pb-6 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-gray-700">Severity:</label>
          <select
            value={filterSeverity}
            onChange={(e) => setFilterSeverity(e.target.value as any)}
            className="px-3 py-1 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All</option>
            <option value="critical">Critical</option>
            <option value="warning">Warning</option>
            <option value="info">Info</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-gray-700">Type:</label>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as any)}
            className="px-3 py-1 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All</option>
            <option value="threshold_exceeded">Threshold Exceeded</option>
            <option value="prediction_critical">Critical Prediction</option>
            <option value="connection_lost">Connection Lost</option>
            <option value="system_error">System Error</option>
          </select>
        </div>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={showAcknowledged}
            onChange={(e) => setShowAcknowledged(e.target.checked)}
            className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
          />
          <span className="text-sm font-medium text-gray-700">Show acknowledged</span>
        </label>
      </div>

      {/* Alert list */}
      <div className="space-y-3 max-h-96 overflow-y-auto">
        {filteredAlerts.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <div className="text-4xl mb-2">✓</div>
            <p>No alerts to display</p>
          </div>
        ) : (
          filteredAlerts.map(alert => (
            <div
              key={alert.id}
              className={`border rounded-lg p-4 ${
                alert.acknowledged ? 'bg-gray-50 border-gray-200' : 'bg-white border-gray-300'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`px-2 py-1 rounded text-xs font-semibold uppercase ${getSeverityColor(alert.severity)}`}>
                      {alert.severity}
                    </span>
                    <span className="text-xs text-gray-500">
                      {getTypeLabel(alert.type)}
                    </span>
                    {alert.acknowledged && (
                      <span className="text-xs text-green-600 font-medium">✓ Acknowledged</span>
                    )}
                  </div>
                  
                  <p className="text-sm text-gray-900 font-medium mb-1">
                    {alert.message}
                  </p>
                  
                  <p className="text-xs text-gray-500">
                    {alert.timestamp.toLocaleString()}
                  </p>

                  {alert.details && Object.keys(alert.details).length > 0 && (
                    <details className="mt-2">
                      <summary className="text-xs text-blue-600 cursor-pointer hover:text-blue-800">
                        View details
                      </summary>
                      <div className="mt-2 p-2 bg-gray-100 rounded text-xs space-y-1">
                        {Object.entries(alert.details).map(([key, value]) => (
                          <div key={key}>
                            <span className="font-semibold">{key}:</span>{' '}
                            <span className="text-gray-600">
                              {typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </div>

                {!alert.acknowledged && (
                  <button
                    onClick={() => onAcknowledge(alert.id)}
                    className="px-3 py-1 bg-blue-600 text-white rounded text-xs font-medium hover:bg-blue-700 transition-colors whitespace-nowrap"
                  >
                    Acknowledge
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
