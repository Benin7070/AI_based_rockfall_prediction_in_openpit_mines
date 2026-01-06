/**
 * HealthStatusDashboard - System health monitoring dashboard
 * Displays module connectivity, WiFi signal strength, and system resources
 */

import React, { useEffect, useState } from 'react';
import { useElectronAPI } from '../hooks/useElectronAPI';
import type {
  HealthCheckResult,
  ModuleHealth,
  SystemResources,
  HealthIssue
} from '../../services/HealthMonitorService';

interface HealthStatusDashboardProps {
  className?: string;
}

export const HealthStatusDashboard: React.FC<HealthStatusDashboardProps> = ({ className = '' }) => {
  const { isReady, electronAPI } = useElectronAPI();
  const [healthData, setHealthData] = useState<HealthCheckResult | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());

  useEffect(() => {
    // Wait for Electron API to be ready
    if (!isReady || !electronAPI) {
      return;
    }

    // Request initial health check
    if ((electronAPI as any).requestHealthCheck) {
      (electronAPI as any).requestHealthCheck().catch((err: any) => {
        console.error('Failed to request health check:', err);
      });
    }

    // Listen for health check updates
    const unsubscribe = (electronAPI as any).onHealthUpdate?.((data: HealthCheckResult) => {
      setHealthData(data);
      setLastUpdate(new Date());
    });

    // Request health check every 5 seconds
    const interval = setInterval(() => {
      if ((electronAPI as any)?.requestHealthCheck) {
        (electronAPI as any).requestHealthCheck().catch((err: any) => {
          console.error('Failed to request health check:', err);
        });
      }
    }, 5000);

    return () => {
      if (unsubscribe) unsubscribe();
      clearInterval(interval);
    };
  }, [isReady, electronAPI]);

  if (!isReady) {
    return (
      <div className={`p-6 ${className}`}>
        <div className="text-center text-gray-500">Initializing system...</div>
      </div>
    );
  }

  if (!healthData) {
    return (
      <div className={`p-6 ${className}`}>
        <div className="text-center text-gray-500">Loading health data...</div>
      </div>
    );
  }

  return (
    <div className={`p-6 space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-800">System Health</h2>
        <div className="flex items-center space-x-4">
          <OverallStatusBadge status={healthData.overallStatus} />
          <span className="text-sm text-gray-500">
            Last updated: {lastUpdate.toLocaleTimeString()}
          </span>
        </div>
      </div>

      {/* Critical Issues Alert */}
      {healthData.issues.filter(i => i.severity === 'critical').length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-start">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">Critical Issues Detected</h3>
              <div className="mt-2 text-sm text-red-700">
                <ul className="list-disc list-inside space-y-1">
                  {healthData.issues
                    .filter(i => i.severity === 'critical')
                    .map((issue, idx) => (
                      <li key={idx}>{issue.module}: {issue.message}</li>
                    ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Module Health */}
      <div>
        <h3 className="text-lg font-semibold text-gray-800 mb-4">Module Status</h3>
        {healthData.modules.length === 0 ? (
          <div className="text-center text-gray-500 py-8 bg-gray-50 rounded-lg">
            No modules connected
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {healthData.modules.map(module => (
              <ModuleHealthCard key={module.moduleId} module={module} />
            ))}
          </div>
        )}
      </div>

      {/* System Resources */}
      <div>
        <h3 className="text-lg font-semibold text-gray-800 mb-4">System Resources</h3>
        <SystemResourcesPanel resources={healthData.systemResources} />
      </div>

      {/* Issues Log */}
      {healthData.issues.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Issues</h3>
          <IssuesTable issues={healthData.issues} />
        </div>
      )}
    </div>
  );
};

// Overall Status Badge Component
const OverallStatusBadge: React.FC<{ status: 'healthy' | 'degraded' | 'critical' }> = ({ status }) => {
  const styles = {
    healthy: 'bg-green-100 text-green-800 border-green-200',
    degraded: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    critical: 'bg-red-100 text-red-800 border-red-200'
  };

  const icons = {
    healthy: '✓',
    degraded: '⚠',
    critical: '✕'
  };

  return (
    <div className={`px-4 py-2 rounded-full border font-semibold ${styles[status]}`}>
      <span className="mr-2">{icons[status]}</span>
      {status.toUpperCase()}
    </div>
  );
};

// Module Health Card Component
const ModuleHealthCard: React.FC<{ module: ModuleHealth }> = ({ module }) => {
  const statusColors = {
    healthy: 'border-green-500 bg-green-50',
    degraded: 'border-yellow-500 bg-yellow-50',
    critical: 'border-red-500 bg-red-50',
    offline: 'border-gray-500 bg-gray-50'
  };

  const statusIcons = {
    healthy: '✓',
    degraded: '⚠',
    critical: '✕',
    offline: '○'
  };

  const wifiQuality = getWifiQuality(module.wifiRssi);
  const wifiColor = {
    excellent: 'text-green-600',
    good: 'text-blue-600',
    fair: 'text-yellow-600',
    poor: 'text-red-600'
  }[wifiQuality];

  return (
    <div className={`border-l-4 ${statusColors[module.status]} rounded-lg p-4 shadow-sm`}>
      <div className="flex items-start justify-between mb-2">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-lg font-semibold">
              {statusIcons[module.status]}
            </span>
            <h4 className="font-semibold text-gray-800">
              {module.moduleType === 'environmental' ? 'Environmental' : 'Radar'}
            </h4>
          </div>
          <p className="text-xs text-gray-500 mt-1">{module.moduleId}</p>
        </div>
        <span className={`text-xs px-2 py-1 rounded ${
          module.connected ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
        }`}>
          {module.connected ? 'Connected' : 'Offline'}
        </span>
      </div>

      <div className="space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-gray-600">IP Address:</span>
          <span className="font-mono text-gray-800">{module.ipAddress}</span>
        </div>

        <div className="flex justify-between">
          <span className="text-gray-600">Zone:</span>
          <span className="text-gray-800">{module.zoneId}</span>
        </div>

        {module.connected && (
          <>
            <div className="flex justify-between">
              <span className="text-gray-600">Latency:</span>
              <span className={`font-semibold ${
                module.latency > 1000 ? 'text-red-600' : 
                module.latency > 500 ? 'text-yellow-600' : 'text-green-600'
              }`}>
                {module.latency}ms
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-gray-600">WiFi Signal:</span>
              <span className={`font-semibold ${wifiColor}`}>
                {module.wifiRssi} dBm ({wifiQuality})
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-gray-600">Uptime:</span>
              <span className="text-gray-800">{formatUptime(module.uptime)}</span>
            </div>

            <div className="flex justify-between">
              <span className="text-gray-600">Errors:</span>
              <span className={`font-semibold ${
                module.errorCount > 5 ? 'text-red-600' : 
                module.errorCount > 2 ? 'text-yellow-600' : 'text-green-600'
              }`}>
                {module.errorCount}
              </span>
            </div>
          </>
        )}

        {!module.connected && (
          <div className="flex justify-between">
            <span className="text-gray-600">Last Seen:</span>
            <span className="text-gray-800">
              {formatTimeSince(module.lastSeen)}
            </span>
          </div>
        )}
      </div>

      {module.issues.length > 0 && (
        <div className="mt-3 pt-3 border-t border-gray-200">
          <p className="text-xs font-semibold text-gray-700 mb-1">Issues:</p>
          <ul className="text-xs text-gray-600 space-y-1">
            {module.issues.map((issue, idx) => (
              <li key={idx}>• {issue}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

// System Resources Panel Component
const SystemResourcesPanel: React.FC<{ resources: SystemResources }> = ({ resources }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* CPU Usage */}
      <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
        <h4 className="font-semibold text-gray-800 mb-3">CPU</h4>
        <div className="space-y-3">
          <div>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-gray-600">Usage</span>
              <span className={`font-semibold ${
                resources.cpu.usage >= 90 ? 'text-red-600' :
                resources.cpu.usage >= 70 ? 'text-yellow-600' : 'text-green-600'
              }`}>
                {resources.cpu.usage.toFixed(1)}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className={`h-2 rounded-full transition-all ${
                  resources.cpu.usage >= 90 ? 'bg-red-500' :
                  resources.cpu.usage >= 70 ? 'bg-yellow-500' : 'bg-green-500'
                }`}
                style={{ width: `${Math.min(resources.cpu.usage, 100)}%` }}
              />
            </div>
          </div>
          <div className="text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Cores:</span>
              <span className="text-gray-800">{resources.cpu.cores}</span>
            </div>
            <div className="flex justify-between mt-1">
              <span className="text-gray-600">Model:</span>
              <span className="text-gray-800 text-xs truncate ml-2" title={resources.cpu.model}>
                {resources.cpu.model.substring(0, 30)}...
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Memory Usage */}
      <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
        <h4 className="font-semibold text-gray-800 mb-3">Memory</h4>
        <div className="space-y-3">
          <div>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-gray-600">Usage</span>
              <span className={`font-semibold ${
                resources.memory.usagePercent >= 95 ? 'text-red-600' :
                resources.memory.usagePercent >= 80 ? 'text-yellow-600' : 'text-green-600'
              }`}>
                {resources.memory.usagePercent.toFixed(1)}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className={`h-2 rounded-full transition-all ${
                  resources.memory.usagePercent >= 95 ? 'bg-red-500' :
                  resources.memory.usagePercent >= 80 ? 'bg-yellow-500' : 'bg-green-500'
                }`}
                style={{ width: `${Math.min(resources.memory.usagePercent, 100)}%` }}
              />
            </div>
          </div>
          <div className="text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-gray-600">Total:</span>
              <span className="text-gray-800">{formatBytes(resources.memory.total)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Used:</span>
              <span className="text-gray-800">{formatBytes(resources.memory.used)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Free:</span>
              <span className="text-gray-800">{formatBytes(resources.memory.free)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Network */}
      <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
        <h4 className="font-semibold text-gray-800 mb-3">Network</h4>
        <div className="text-sm space-y-2">
          <div className="flex justify-between">
            <span className="text-gray-600">Active Connections:</span>
            <span className="text-gray-800">{resources.network.activeConnections}</span>
          </div>
        </div>
      </div>

      {/* System Uptime */}
      <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
        <h4 className="font-semibold text-gray-800 mb-3">System</h4>
        <div className="text-sm space-y-2">
          <div className="flex justify-between">
            <span className="text-gray-600">Uptime:</span>
            <span className="text-gray-800">{formatUptime(resources.uptime)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

// Issues Table Component
const IssuesTable: React.FC<{ issues: HealthIssue[] }> = ({ issues }) => {
  const sortedIssues = [...issues].sort((a, b) => {
    const severityOrder = { critical: 0, warning: 1, info: 2 };
    return severityOrder[a.severity] - severityOrder[b.severity];
  });

  return (
    <div className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Severity
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Module
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Message
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Time
            </th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {sortedIssues.map((issue, idx) => (
            <tr key={idx} className="hover:bg-gray-50">
              <td className="px-4 py-3 whitespace-nowrap">
                <SeverityBadge severity={issue.severity} />
              </td>
              <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-800">
                {issue.module}
              </td>
              <td className="px-4 py-3 text-sm text-gray-600">
                {issue.message}
              </td>
              <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                {issue.timestamp.toLocaleTimeString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// Severity Badge Component
const SeverityBadge: React.FC<{ severity: 'info' | 'warning' | 'critical' }> = ({ severity }) => {
  const styles = {
    info: 'bg-blue-100 text-blue-800',
    warning: 'bg-yellow-100 text-yellow-800',
    critical: 'bg-red-100 text-red-800'
  };

  return (
    <span className={`px-2 py-1 text-xs font-semibold rounded ${styles[severity]}`}>
      {severity.toUpperCase()}
    </span>
  );
};

// Utility Functions
function getWifiQuality(rssi: number): 'excellent' | 'good' | 'fair' | 'poor' {
  if (rssi >= -50) return 'excellent';
  if (rssi >= -70) return 'good';
  if (rssi >= -80) return 'fair';
  return 'poor';
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  
  return parts.length > 0 ? parts.join(' ') : '< 1m';
}

function formatTimeSince(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}
