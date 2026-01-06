/**
 * Custom hook for initializing stores with data from the main process
 */

import { useEffect, useState } from 'react';
import { initializeIPCListeners, cleanupIPCListeners } from './ipcListeners';

// Extend Window interface for browser mode tracking
declare global {
  interface Window {
    electronAPIMsgShown?: boolean;
  }
}

interface InitializationStatus {
  isInitialized: boolean;
  isLoading: boolean;
  error: string | null;
}

/**
 * Hook to initialize all stores with data from the main process
 * Should be called once at the app root level
 */
export function useStoreInitialization(): InitializationStatus {
  const [status, setStatus] = useState<InitializationStatus>({
    isInitialized: false,
    isLoading: true,
    error: null,
  });

  useEffect(() => {
    let isMounted = true;

    async function initializeStores() {
      try {
        if (!window.electronAPI) {
          // Running in browser mode (development)
          // Only log once to avoid console spam
          if (isMounted && !window.electronAPIMsgShown) {
            console.info('ℹ️ Running in browser mode with mock data (Electron APIs not available)');
            window.electronAPIMsgShown = true;
          }
        }

        // Initialize IPC listeners (will start browser fallbacks if Electron API is unavailable)
        initializeIPCListeners();

        // Load initial data from main process (if methods are available)
        // Note: These methods will be implemented in future tasks
        // For now, stores will be updated via IPC events
        console.log('Stores initialized. Waiting for IPC events from main process.');

        if (isMounted) {
          setStatus({
            isInitialized: true,
            isLoading: false,
            error: null,
          });
        }
      } catch (error) {
        console.error('Failed to initialize stores:', error);
        if (isMounted) {
          setStatus({
            isInitialized: false,
            isLoading: false,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      }
    }

    initializeStores();

    return () => {
      isMounted = false;
      cleanupIPCListeners();
    };
  }, []);

  return status;
}

/**
 * Hook to load data for a specific zone
 * Useful for zone detail pages
 */
export function useZoneData(zoneId: string | null) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!zoneId || !window.electronAPI) return;

    let isMounted = true;

    async function loadZoneData() {
      setIsLoading(true);
      setError(null);

      try {
        // Note: Data query methods (getZone, getDeployments, getPredictions) 
        // will be implemented in future tasks
        // For now, zone data will be updated via IPC events
        console.log(`Loading data for zone: ${zoneId}`);

        if (isMounted) {
          setIsLoading(false);
        }
      } catch (err) {
        console.error('Failed to load zone data:', err);
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Unknown error');
          setIsLoading(false);
        }
      }
    }

    loadZoneData();

    return () => {
      isMounted = false;
    };
  }, [zoneId]);

  return { isLoading, error };
}
