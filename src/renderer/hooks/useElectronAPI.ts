/**
 * useElectronAPI - Safe hook for accessing Electron API
 * Ensures the API is available before use
 */

import { useEffect, useState } from 'react';

export function useElectronAPI() {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    // Check if Electron API is available
    const checkAPI = () => {
      if (window.electronAPI && window.electron) {
        setIsReady(true);
        return true;
      }
      return false;
    };

    // Try immediately
    if (checkAPI()) {
      return;
    }

    // If not ready, check periodically
    const interval = setInterval(() => {
      if (checkAPI()) {
        clearInterval(interval);
      }
    }, 50);

    // Timeout after 5 seconds
    const timeout = setTimeout(() => {
      clearInterval(interval);
      if (!isReady) {
        console.error('Electron API failed to load within 5 seconds');
      }
    }, 5000);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, []);

  return {
    isReady,
    electronAPI: isReady ? window.electronAPI : null,
    electron: isReady ? window.electron : null
  };
}

/**
 * Safe wrapper for Electron API calls
 */
export async function safeElectronCall<T>(
  fn: () => Promise<T>,
  fallback?: T
): Promise<T | undefined> {
  try {
    if (!window.electronAPI) {
      console.warn('Electron API not available');
      return fallback;
    }
    return await fn();
  } catch (error) {
    console.error('Electron API call failed:', error);
    return fallback;
  }
}
