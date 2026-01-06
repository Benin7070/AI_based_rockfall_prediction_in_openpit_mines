import React from 'react';
import { ConnectionStatus } from '../../shared/types';

interface ConnectionStatusIndicatorProps {
  status: ConnectionStatus | undefined;
  moduleType: 'environmental' | 'radar';
  ipAddress: string;
}

export const ConnectionStatusIndicator: React.FC<ConnectionStatusIndicatorProps> = ({
  status,
  ipAddress,
}) => {
  if (!status) {
    return (
      <div className="flex items-center gap-2 bg-gray-700 rounded-lg px-3 py-2">
        <div className="w-3 h-3 rounded-full bg-gray-500" />
        <div className="text-sm">
          <div className="font-semibold text-gray-400">No Status</div>
          <div className="text-xs text-gray-500">{ipAddress}</div>
        </div>
      </div>
    );
  }

  const getStatusColor = (status: ConnectionStatus['status']) => {
    switch (status) {
      case 'connected':
        return 'bg-green-400';
      case 'connecting':
        return 'bg-yellow-400 animate-pulse';
      case 'disconnected':
        return 'bg-gray-500';
      case 'error':
        return 'bg-red-400';
      default:
        return 'bg-gray-500';
    }
  };

  const getStatusLabel = (status: ConnectionStatus['status']) => {
    switch (status) {
      case 'connected':
        return 'Connected';
      case 'connecting':
        return 'Connecting...';
      case 'disconnected':
        return 'Disconnected';
      case 'error':
        return 'Error';
      default:
        return 'Unknown';
    }
  };

  const getLatencyColor = (latency: number) => {
    if (latency < 100) return 'text-green-400';
    if (latency < 300) return 'text-yellow-400';
    return 'text-red-400';
  };

  const formatLastSeen = (lastSeen: Date): string => {
    const now = new Date();
    const diff = now.getTime() - new Date(lastSeen).getTime();
    const seconds = Math.floor(diff / 1000);

    if (seconds < 5) return 'just now';
    if (seconds < 60) return `${seconds}s ago`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    return `${hours}h ago`;
  };

  return (
    <div className="flex items-center gap-3 bg-gray-700 rounded-lg px-4 py-2">
      {/* Status Indicator */}
      <div className="flex items-center gap-2">
        <div className={`w-3 h-3 rounded-full ${getStatusColor(status.status)}`} />
        <div className="text-sm">
          <div className="font-semibold text-white">{getStatusLabel(status.status)}</div>
          <div className="text-xs text-gray-400">{ipAddress}</div>
        </div>
      </div>

      {/* Connection Details */}
      {status.connected && (
        <div className="flex items-center gap-4 border-l border-gray-600 pl-3">
          {/* Latency */}
          <div className="text-xs">
            <div className="text-gray-400">Latency</div>
            <div className={`font-semibold ${getLatencyColor(status.latency)}`}>
              {status.latency}ms
            </div>
          </div>

          {/* Last Seen */}
          <div className="text-xs">
            <div className="text-gray-400">Last Seen</div>
            <div className="font-semibold text-white">{formatLastSeen(status.lastSeen)}</div>
          </div>

          {/* Error Count */}
          {status.errorCount > 0 && (
            <div className="text-xs">
              <div className="text-gray-400">Errors</div>
              <div className="font-semibold text-red-400">{status.errorCount}</div>
            </div>
          )}
        </div>
      )}

      {/* Disconnected Info */}
      {!status.connected && (
        <div className="text-xs border-l border-gray-600 pl-3">
          <div className="text-gray-400">Last Seen</div>
          <div className="font-semibold text-gray-300">{formatLastSeen(status.lastSeen)}</div>
        </div>
      )}
    </div>
  );
};
