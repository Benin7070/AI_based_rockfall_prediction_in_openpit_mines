/**
 * AlertNotification - UI component for displaying alerts
 * Shows active alerts with severity indicators and acknowledgment
 */

import React, { useState } from 'react';
import { Alert } from '../../shared/types';

interface AlertNotificationProps {
  alerts: Alert[];
  onAcknowledge: (alertId: string) => void;
  onDismiss?: (alertId: string) => void;
  maxVisible?: number;
}

export const AlertNotification: React.FC<AlertNotificationProps> = ({
  alerts,
  onAcknowledge,
  onDismiss,
  maxVisible = 5
}) => {
  const [expandedAlerts, setExpandedAlerts] = useState<Set<string>>(new Set());

  const unacknowledgedAlerts = alerts
    .filter(alert => !alert.acknowledged)
    .sort((a, b) => {
      // Sort by severity (critical first) then by timestamp (newest first)
      const severityOrder = { critical: 0, warning: 1, info: 2 };
      const severityDiff = severityOrder[a.severity] - severityOrder[b.severity];
      if (severityDiff !== 0) return severityDiff;
      return b.timestamp.getTime() - a.timestamp.getTime();
    })
    .slice(0, maxVisible);

  const toggleExpanded = (alertId: string) => {
    setExpandedAlerts(prev => {
      const next = new Set(prev);
      if (next.has(alertId)) {
        next.delete(alertId);
      } else {
        next.add(alertId);
      }
      return next;
    });
  };

  const getSeverityStyles = (severity: Alert['severity']) => {
    switch (severity) {
      case 'critical':
        return {
          bg: 'bg-red-50 border-red-500',
          text: 'text-red-900',
          icon: 'text-red-600',
          badge: 'bg-red-600 text-white'
        };
      case 'warning':
        return {
          bg: 'bg-yellow-50 border-yellow-500',
          text: 'text-yellow-900',
          icon: 'text-yellow-600',
          badge: 'bg-yellow-600 text-white'
        };
      case 'info':
        return {
          bg: 'bg-blue-50 border-blue-500',
          text: 'text-blue-900',
          icon: 'text-blue-600',
          badge: 'bg-blue-600 text-white'
        };
    }
  };

  const getAlertIcon = (type: Alert['type']) => {
    switch (type) {
      case 'threshold_exceeded':
        return '⚠️';
      case 'prediction_critical':
        return '🚨';
      case 'connection_lost':
        return '📡';
      case 'system_error':
        return '❌';
    }
  };

  const formatTimestamp = (date: Date) => {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return date.toLocaleString();
  };

  if (unacknowledgedAlerts.length === 0) {
    return null;
  }

  return (
    <div className="fixed top-4 right-4 z-50 w-96 max-w-full space-y-2">
      {unacknowledgedAlerts.map(alert => {
        const styles = getSeverityStyles(alert.severity);
        const isExpanded = expandedAlerts.has(alert.id);

        return (
          <div
            key={alert.id}
            className={`${styles.bg} border-l-4 rounded-lg shadow-lg p-4 animate-slide-in`}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 flex-1">
                <span className={`text-2xl ${styles.icon}`}>
                  {getAlertIcon(alert.type)}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`${styles.badge} text-xs font-semibold px-2 py-0.5 rounded uppercase`}>
                      {alert.severity}
                    </span>
                    <span className="text-xs text-gray-500">
                      {formatTimestamp(alert.timestamp)}
                    </span>
                  </div>
                  <p className={`${styles.text} font-medium text-sm`}>
                    {alert.message}
                  </p>
                </div>
              </div>
              
              {/* Close button */}
              {onDismiss && (
                <button
                  onClick={() => onDismiss(alert.id)}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                  aria-label="Dismiss"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Details (expandable) */}
            {alert.details && Object.keys(alert.details).length > 0 && (
              <div className="mt-2">
                <button
                  onClick={() => toggleExpanded(alert.id)}
                  className="text-xs text-gray-600 hover:text-gray-800 underline"
                >
                  {isExpanded ? 'Hide details' : 'Show details'}
                </button>
                
                {isExpanded && (
                  <div className="mt-2 p-2 bg-white bg-opacity-50 rounded text-xs space-y-1">
                    {Object.entries(alert.details).map(([key, value]) => (
                      <div key={key} className="flex gap-2">
                        <span className="font-semibold text-gray-700">{key}:</span>
                        <span className="text-gray-600">
                          {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => onAcknowledge(alert.id)}
                className={`${styles.badge} px-3 py-1 rounded text-xs font-medium hover:opacity-90 transition-opacity`}
              >
                Acknowledge
              </button>
              
              {alert.details?.recommendedActions && (
                <button
                  onClick={() => toggleExpanded(alert.id)}
                  className="bg-white text-gray-700 px-3 py-1 rounded text-xs font-medium hover:bg-gray-100 transition-colors border border-gray-300"
                >
                  View Actions
                </button>
              )}
            </div>

            {/* Recommended Actions */}
            {isExpanded && alert.details?.recommendedActions && (
              <div className="mt-3 p-2 bg-white bg-opacity-50 rounded">
                <p className="text-xs font-semibold text-gray-700 mb-1">Recommended Actions:</p>
                <ul className="text-xs text-gray-600 space-y-1 list-disc list-inside">
                  {alert.details.recommendedActions.map((action: string, idx: number) => (
                    <li key={idx}>{action}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        );
      })}

      {alerts.filter(a => !a.acknowledged).length > maxVisible && (
        <div className="bg-gray-100 border border-gray-300 rounded-lg p-2 text-center text-xs text-gray-600">
          +{alerts.filter(a => !a.acknowledged).length - maxVisible} more alerts
        </div>
      )}
    </div>
  );
};
