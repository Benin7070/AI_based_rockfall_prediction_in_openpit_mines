export {};

declare global {
  interface Window {
    electronAPI: {
      // Risk Map Operations
      riskMap: {
        // Risk Map Generation
        generate: (mineArea: any) => Promise<{ success: boolean; data?: any; error?: string }>;
        generateFromDemDrone: (demPath: string, dronePath: string, options?: any) => Promise<{ success: boolean; data?: any; error?: string }>;
        selectFile: (options?: { title?: string; filters?: { name: string; extensions: string[] }[] }) => Promise<{ success: boolean; data?: { path: string }; error?: string }>;
        get: (riskMapId: string) => Promise<{ success: boolean; data?: any; error?: string }>;
        getAll: () => Promise<{ success: boolean; data?: any[]; error?: string }>;
        getHistory: (riskMapId?: string) => Promise<{ success: boolean; data?: any[]; error?: string }>;
        delete: (riskMapId: string) => Promise<{ success: boolean; error?: string }>;
        // Scheduler Control
        startScheduler: (intervalDays: number, mineArea: any) => Promise<{ success: boolean; error?: string }>;
        stopScheduler: () => Promise<{ success: boolean; error?: string }>;
        getSchedulerStatus: () => Promise<{ success: boolean; data?: any; error?: string }>;
        updateSchedulerConfig: (config: any) => Promise<{ success: boolean; error?: string }>;
        // Import/Export
        importFile: () => Promise<{ success: boolean; data?: any; error?: string }>;
        exportFile: (riskMapId: string, format: string) => Promise<{ success: boolean; data?: any; error?: string }>;
        // Zone Grid Generation
        generateGrid: (mineArea: any, options?: any) => Promise<{ success: boolean; data?: any[]; error?: string }>;
        getGridPresets: () => Promise<{ success: boolean; data?: any[]; error?: string }>;
        validateGridConfig: (mineArea: any, options?: any) => Promise<{ success: boolean; data?: any; error?: string }>;
        // Factor of Safety
        calculateFoSBatch: (zonesWithFeatures: any[]) => Promise<{ success: boolean; data?: any[]; error?: string }>;
        getFoSStatistics: (fosResults: any[]) => Promise<{ success: boolean; data?: any; error?: string }>;
        identifyHighRiskZones: (fosResults: any[]) => Promise<{ success: boolean; data?: any[]; error?: string }>;
        // Database Maintenance
        archiveOldMaps: (olderThanDays: number) => Promise<{ success: boolean; data?: any; error?: string }>;
        cleanupDatabase: () => Promise<{ success: boolean; data?: any; error?: string }>;
        getDatabaseStats: () => Promise<{ success: boolean; data?: any; error?: string }>;
      };
      
      // Module connection
      connectModule: (config: any) => Promise<boolean>;
      disconnectModule: (moduleId: string) => Promise<void>;
      
      // Zone assessment
      requestZoneAssessment: (zoneId: string) => Promise<any>;
      
      // Data export
      exportData: (options: any) => Promise<string>;
      
      // Configuration
      updateConfiguration: (config: any) => Promise<void>;
      
      // Event listeners
      onZoneRiskUpdated: (callback: (zoneId: string, risk: any) => void) => void;
      onSensorDataReceived: (callback: (moduleId: string, data: any) => void) => void;
      onPredictionGenerated: (callback: (prediction: any) => void) => void;
      onConnectionStatusChanged: (callback: (moduleId: string, status: any) => void) => void;
      onAlertTriggered: (callback: (alert: any) => void) => void;
    };
  }
}
