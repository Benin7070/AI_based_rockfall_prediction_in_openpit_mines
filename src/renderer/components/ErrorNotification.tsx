/**
 * ErrorNotification - Display error notifications from ErrorHandler
 */

import React, { useEffect, useState } from 'react';
import { ErrorSeverity } from '../../services/ErrorHandler';

interface ErrorNotificationData {
  message: string;
  severity: ErrorSeverity;
  category: string;
  timestamp: Date;
}

interface ErrorNotificationProps {
  autoHideDuration?: number; // milliseconds
  maxNotifications?: number;
}

export const ErrorNotification: React.FC<ErrorNotificationProps> = ({
  autoHideDuration = 5000,
  maxNotifications = 3
}) => {
  const [notifications, setNotifications] = useState<(ErrorNotificationData & { id: string })[]>([]);

  useEffect(() => {
    // Check if electron API is available
    if (!window.electron || typeof window.electron.on !== 'function') {
      // Silent return - browser mode is already logged elsewhere
      return;
    }

    // Listen for error notifications from main process
    const handleError = (_event: any, errorData: ErrorNotificationData) => {
      const notification = {
        ...errorData,
        id: `${Date.now()}-${Math.random()}`,
        timestamp: new Date(errorData.timestamp)
      };

      setNotifications(prev => {
        const updated = [notification, ...prev];
        // Keep only the most recent notifications
        return updated.slice(0, maxNotifications);
      });

      // Auto-hide after duration (except for critical errors)
      if (errorData.severity !== ErrorSeverity.CRITICAL) {
        setTimeout(() => {
          setNotifications(prev => prev.filter(n => n.id !== notification.id));
        }, autoHideDuration);
      }
    };

    window.electron.on('error-notification', handleError);

    return () => {
      if (window.electron && typeof window.electron.off === 'function') {
        window.electron.off('error-notification', handleError);
      }
    };
  }, [autoHideDuration, maxNotifications]);

  const dismissNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const getSeverityStyles = (severity: ErrorSeverity) => {
    switch (severity) {
      case ErrorSeverity.INFO:
        return 'bg-blue-50 border-blue-200 text-blue-800';
      case ErrorSeverity.WARNING:
        return 'bg-yellow-50 border-yellow-200 text-yellow-800';
      case ErrorSeverity.ERROR:
        return 'bg-orange-50 border-orange-200 text-orange-800';
      case ErrorSeverity.CRITICAL:
        return 'bg-red-50 border-red-200 text-red-800';
      default:
        return 'bg-gray-50 border-gray-200 text-gray-800';
    }
  };

  const getSeverityIcon = (severity: ErrorSeverity) => {
    switch (severity) {
      case ErrorSeverity.INFO:
        return (
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
          </svg>
        );
      case ErrorSeverity.WARNING:
        return (
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
        );
      case ErrorSeverity.ERROR:
      case ErrorSeverity.CRITICAL:
        return (
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
          </svg>
        );
      default:
        return null;
    }
  };

  if (notifications.length === 0) {
    return null;
  }

  return (
    <div className="fixed top-4 right-4 z-50 space-y-2 max-w-md">
      {notifications.map(notification => (
        <div
          key={notification.id}
          className={`flex items-start p-4 border rounded-lg shadow-lg animate-slide-in ${getSeverityStyles(notification.severity)}`}
        >
          <div className="flex-shrink-0">
            {getSeverityIcon(notification.severity)}
          </div>
          <div className="ml-3 flex-1">
            <p className="text-sm font-medium">
              {notification.message}
            </p>
            <p className="text-xs mt-1 opacity-75">
              {notification.timestamp.toLocaleTimeString()}
            </p>
          </div>
          <button
            onClick={() => dismissNotification(notification.id)}
            className="ml-3 flex-shrink-0 inline-flex text-gray-400 hover:text-gray-600 focus:outline-none"
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
};
