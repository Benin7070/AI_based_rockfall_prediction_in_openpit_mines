import { contextBridge, ipcRenderer } from 'electron';

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Module connection
  connectModule: (config: any) => ipcRenderer.invoke('connect-module', config),
  disconnectModule: (moduleId: string) => ipcRenderer.invoke('disconnect-module', moduleId),
  
  // Zone assessment
  requestZoneAssessment: (zoneId: string) => ipcRenderer.invoke('request-zone-assessment', zoneId),
  generatePrediction: (zoneId: string) => ipcRenderer.invoke('generate-prediction', zoneId),
  
  // Data export
  exportData: (options: any) => ipcRenderer.invoke('export-data', options),
  
  // Configuration
  updateConfiguration: (config: any) => ipcRenderer.invoke('update-configuration', config),
  getConfiguration: () => ipcRenderer.invoke('get-configuration'),
  exportConfiguration: () => ipcRenderer.invoke('export-configuration'),
  importConfiguration: () => ipcRenderer.invoke('import-configuration'),
  backupConfiguration: () => ipcRenderer.invoke('backup-configuration'),
  restoreConfiguration: () => ipcRenderer.invoke('restore-configuration'),
  
  // Data queries
  getZones: () => ipcRenderer.invoke('get-zones'),
  getZone: (zoneId: string) => ipcRenderer.invoke('get-zone', zoneId),
  getDeployments: (zoneId?: string) => ipcRenderer.invoke('get-deployments', zoneId),
  getPredictions: (zoneId: string, limit?: number) => ipcRenderer.invoke('get-predictions', zoneId, limit),
  getLogs: (level?: string, limit?: number) => ipcRenderer.invoke('get-logs', level, limit),
  
  // Calibration
  calibrateSoilSensor: (moduleId: string, type: 'dry' | 'wet') => ipcRenderer.invoke('calibrate-soil-sensor', moduleId, type),
  
  // Alert management
  acknowledgeAlert: (alertId: string) => ipcRenderer.invoke('acknowledge-alert', alertId),
  setAudioAlerts: (enabled: boolean) => ipcRenderer.invoke('set-audio-alerts', enabled),
  checkPredictionAlert: (predictionId: string) => ipcRenderer.invoke('check-prediction-alert', predictionId),
  
  // Data export and archival
  getStorageInfo: () => ipcRenderer.invoke('get-storage-info'),
  listExports: () => ipcRenderer.invoke('list-exports'),
  listArchives: () => ipcRenderer.invoke('list-archives'),
  triggerArchival: (options?: any) => ipcRenderer.invoke('trigger-archival', options),
  cleanupExports: (olderThanDays?: number) => ipcRenderer.invoke('cleanup-exports', olderThanDays),
  getArchivalStatus: () => ipcRenderer.invoke('get-archival-status'),
  updateArchivalConfig: (config: any) => ipcRenderer.invoke('update-archival-config', config),
  
  // Health monitoring
  requestHealthCheck: () => ipcRenderer.invoke('request-health-check'),
  getHealthConfig: () => ipcRenderer.invoke('get-health-config'),
  updateHealthConfig: (config: any) => ipcRenderer.invoke('update-health-config', config),
  
  // Setup wizard
  isFirstLaunch: () => ipcRenderer.invoke('is-first-launch'),
  completeSetup: (setupConfig: any) => ipcRenderer.invoke('complete-setup', setupConfig),
  resetSetup: () => ipcRenderer.invoke('reset-setup'),
  testModuleConnection: (ipAddress: string, moduleType: 'environmental' | 'radar') => 
    ipcRenderer.invoke('test-module-connection', ipAddress, moduleType),
  
  // Risk Map Operations
  riskMap: {
    // Risk Map Generation
    generate: (mineArea: any) => ipcRenderer.invoke('risk-map:generate', mineArea),
    generateFromDemDrone: (demPath: string, dronePath: string, options?: any) =>
      ipcRenderer.invoke('risk-map:generate-from-dem-drone', { demPath, dronePath, options }),
    selectFile: (options?: any) => ipcRenderer.invoke('risk-map:select-file', options),
    get: (riskMapId: string) => ipcRenderer.invoke('risk-map:get', riskMapId),
    getAll: () => ipcRenderer.invoke('risk-map:get-all'),
    getHistory: (riskMapId?: string) => ipcRenderer.invoke('risk-map:get-history', riskMapId),
    delete: (riskMapId: string) => ipcRenderer.invoke('risk-map:delete', riskMapId),
    // Scheduler Control
    startScheduler: (intervalDays: number, mineArea: any) => ipcRenderer.invoke('risk-map:start-scheduler', intervalDays, mineArea),
    stopScheduler: () => ipcRenderer.invoke('risk-map:stop-scheduler'),
    getSchedulerStatus: () => ipcRenderer.invoke('risk-map:get-scheduler-status'),
    updateSchedulerConfig: (config: any) => ipcRenderer.invoke('risk-map:update-scheduler-config', config),
    // Import/Export
    importFile: () => ipcRenderer.invoke('risk-map:import-file'),
    exportFile: (riskMapId: string, format: string) => ipcRenderer.invoke('risk-map:export-file', riskMapId, format),
    // Zone Grid Generation
    generateGrid: (mineArea: any, options?: any) => ipcRenderer.invoke('risk-map:generate-grid', mineArea, options),
    getGridPresets: () => ipcRenderer.invoke('risk-map:get-grid-presets'),
    validateGridConfig: (mineArea: any, options?: any) => ipcRenderer.invoke('risk-map:validate-grid-config', mineArea, options),
    // Factor of Safety
    calculateFoSBatch: (zonesWithFeatures: any[]) => ipcRenderer.invoke('risk-map:calculate-fos-batch', zonesWithFeatures),
    getFoSStatistics: (fosResults: any[]) => ipcRenderer.invoke('risk-map:get-fos-statistics', fosResults),
    identifyHighRiskZones: (fosResults: any[]) => ipcRenderer.invoke('risk-map:identify-high-risk-zones', fosResults),
    // Database Maintenance
    archiveOldMaps: (olderThanDays: number) => ipcRenderer.invoke('risk-map:archive-old-maps', olderThanDays),
    cleanupDatabase: () => ipcRenderer.invoke('risk-map:cleanup-database'),
    getDatabaseStats: () => ipcRenderer.invoke('risk-map:get-database-stats'),
  },
  
  // Notifications
  notifications: {
    sendSMS: (to: string | undefined, body: string) => ipcRenderer.invoke('notifications:send-sms', { to, body }),
    sendPush: (title: string, body: string, options?: { icon?: string; urgent?: boolean }) => 
      ipcRenderer.invoke('notifications:send-push', { title, body, ...options }),
  },
  
  // Event listeners (Main -> Renderer)
  onZoneRiskUpdated: (callback: (zoneId: string, risk: any) => void): (() => void) => {
    const listener = (_event: any, zoneId: string, risk: any) => callback(zoneId, risk);
    ipcRenderer.on('zone-risk-updated', listener);
    return () => ipcRenderer.removeListener('zone-risk-updated', listener);
  },
  onSensorDataReceived: (callback: (moduleId: string, data: any) => void): (() => void) => {
    const listener = (_event: any, moduleId: string, data: any) => callback(moduleId, data);
    ipcRenderer.on('sensor-data-received', listener);
    return () => ipcRenderer.removeListener('sensor-data-received', listener);
  },
  onPredictionGenerated: (callback: (prediction: any) => void): (() => void) => {
    const listener = (_event: any, prediction: any) => callback(prediction);
    ipcRenderer.on('prediction-generated', listener);
    return () => ipcRenderer.removeListener('prediction-generated', listener);
  },
  onConnectionStatusChanged: (callback: (moduleId: string, status: any) => void): (() => void) => {
    const listener = (_event: any, moduleId: string, status: any) => callback(moduleId, status);
    ipcRenderer.on('connection-status-changed', listener);
    return () => ipcRenderer.removeListener('connection-status-changed', listener);
  },
  onAlertTriggered: (callback: (alert: any) => void): (() => void) => {
    const listener = (_event: any, alert: any) => callback(alert);
    ipcRenderer.on('alert-triggered', listener);
    return () => ipcRenderer.removeListener('alert-triggered', listener);
  },
  onAlertAcknowledged: (callback: (alertId: string) => void): (() => void) => {
    const listener = (_event: any, alertId: string) => callback(alertId);
    ipcRenderer.on('alert-acknowledged', listener);
    return () => ipcRenderer.removeListener('alert-acknowledged', listener);
  },
  onHealthUpdate: (callback: (health: any) => void): (() => void) => {
    const listener = (_event: any, health: any) => callback(health);
    ipcRenderer.on('health-update', listener);
    return () => ipcRenderer.removeListener('health-update', listener);
  },
});

// Expose electron bridge for generic event handling (e.g., error notifications)
contextBridge.exposeInMainWorld('electron', {
  on: (channel: string, callback: (...args: any[]) => void) => {
    ipcRenderer.on(channel, (_event, ...args) => callback(...args));
  },
  off: (channel: string, callback: (...args: any[]) => void) => {
    ipcRenderer.removeListener(channel, callback);
  },
});
