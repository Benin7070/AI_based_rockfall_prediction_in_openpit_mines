import { useEffect, useState, Suspense } from 'react';
import { 
  MineMap, 
  SensorDashboard, 
  RiskPrediction, 
  ConfigurationPanel,
  ErrorBoundary,
  SetupWizard
} from './components';
import { ErrorNotification } from './components/ErrorNotification';
import { RiskMapTestPage } from './RiskMapTestPage';
import { Tooltip, Badge } from './components/ui';
import { useZonesStore } from './stores/useZonesStore';
import { useSensorDeploymentsStore } from './stores/useSensorDeploymentsStore';
import { usePredictionsStore } from './stores/usePredictionsStore';
import { useStoreInitialization } from './stores/useStoreInitialization';
import type { SetupConfiguration } from './components/SetupWizard';

type ViewMode = 'map' | 'sensors' | 'predictions' | 'configuration' | 'riskmap';

function App() {
  // Initialize stores and IPC listeners
  useStoreInitialization();
  
  // Theme
  const [uiScale] = useState<'normal' | 'large'>('large');
  
  // Setup wizard state
  const [showSetupWizard, setShowSetupWizard] = useState(false);
  const [checkingFirstLaunch, setCheckingFirstLaunch] = useState(true);
  
  // View mode state
  const [viewMode, setViewMode] = useState<ViewMode>('map');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  // Config route params for deep-linking
  const [configRoute, setConfigRoute] = useState<{ zoneId?: string; openAddModule?: boolean; defaultType?: 'environmental' | 'radar' } | null>(null);
  
  // Get zones and sensor deployments from stores
  const { zones, selectedZoneId, selectZone } = useZonesStore();
  const { deployments } = useSensorDeploymentsStore();
  const { predictions } = usePredictionsStore();
  
  // Check if this is first launch
  useEffect(() => {
    const checkFirstLaunch = async () => {
      try {
        // Check if electronAPI is available
        if (!window.electronAPI || !(window.electronAPI as any).isFirstLaunch) {
          // Silent return - browser mode is already logged in useStoreInitialization
          setCheckingFirstLaunch(false);
          return;
        }
        
        const result = await (window.electronAPI as any).isFirstLaunch();
        if (result.success && result.isFirstLaunch) {
          setShowSetupWizard(true);
        }
      } catch (error) {
        console.error('Error checking first launch:', error);
      } finally {
        setCheckingFirstLaunch(false);
      }
    };
    
    // Small delay to ensure Electron API is loaded
    const timer = setTimeout(checkFirstLaunch, 100);
    return () => clearTimeout(timer);
  }, []);

  // Global navigation events (e.g., from RiskMapTestPage Deploy button)
  useEffect(() => {
    const handler = (event: Event) => {
      const anyEvt = event as CustomEvent<any>;
      const detail = anyEvt.detail || {};
      if (detail.viewMode) {
        setViewMode(detail.viewMode);
      }
      if (detail.viewMode === 'configuration') {
        setConfigRoute({
          zoneId: detail.zoneId,
          openAddModule: !!detail.openAddModule,
          defaultType: detail.type === 'radar' ? 'radar' : detail.type === 'environmental' ? 'environmental' : undefined,
        });
        if (detail.zoneId) {
          try { useZonesStore.getState().selectZone(detail.zoneId); } catch {}
        }
      }
    };
    window.addEventListener('app:navigate', handler as EventListener);
    return () => {
      window.removeEventListener('app:navigate', handler as EventListener);
    };
  }, []);

  // Apply global UI text scale by changing root rem size
  useEffect(() => {
    const root = document.documentElement;
    root.style.fontSize = uiScale === 'large' ? '18px' : '16px';
    return () => {
      // optional cleanup back to default
      // root.style.fontSize = '16px';
    };
  }, [uiScale]);
  
  // Handle setup wizard completion
  const handleSetupComplete = async (config: SetupConfiguration) => {
    try {
      const result = await (window.electronAPI as any).completeSetup({
        mineName: config.mineName,
        mapCenter: config.mapCenter,
        zones: config.zones,
        modules: config.modules,
      });
      
      if (result.success) {
        // Update zones in store
        useZonesStore.getState().setZones(config.zones);
        
        // Close setup wizard
        setShowSetupWizard(false);
        
        console.log(`Setup completed: ${result.connectedModules}/${result.totalModules} modules connected`);
      } else {
        console.error('Setup failed:', result.error);
      }
    } catch (error) {
      console.error('Error completing setup:', error);
    }
  };
  
  // Handle setup wizard skip
  const handleSetupSkip = () => {
    setShowSetupWizard(false);
  };
  
  const handleZoneSelect = (zoneId: string) => {
    selectZone(zoneId);
  };

  // Calculate system status indicators
  const activeModules = deployments.filter(d => d.status === 'active').length;
  const totalModules = deployments.length;
  const highRiskZones = zones.filter(z => z.riskLevel === 'high' || z.riskLevel === 'very-high').length;
  const activePredictions = predictions.filter(p => {
    const predictedDate = new Date(p.predictedDate);
    return predictedDate > new Date();
  }).length;
  
  // Show loading while checking first launch
  if (checkingFirstLaunch) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900 dark:bg-gray-950">
        <div className="text-center animate-fade-in">
          <div className="relative">
            <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-500 mx-auto mb-4"></div>
            <div className="absolute inset-0 rounded-full h-16 w-16 border-t-2 border-blue-400 mx-auto animate-spin-slow opacity-50"></div>
          </div>
          <p className="text-gray-400 animate-pulse-slow">Loading Rockfall Prediction System...</p>
        </div>
      </div>
    );
  }
  
  // Show setup wizard if needed
  if (showSetupWizard) {
    return (
      <SetupWizard
        onComplete={handleSetupComplete}
        onSkip={handleSetupSkip}
      />
    );
  }
  
  return (
    <ErrorBoundary>
      <div className="flex flex-col h-[100dvh] min-h-0 bg-gray-900 dark:bg-gray-950 text-white transition-colors duration-200">
        {/* Header with System Status */}
        <header className="bg-gray-800 dark:bg-gray-900 p-4 shadow-lg flex-shrink-0 border-b border-gray-700 dark:border-gray-800 animate-slide-in-left">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3">
                <div className="text-3xl animate-bounce-subtle">⛰️</div>
                <div>
                  <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-blue-600 bg-clip-text text-transparent">
                    Rockfall Prediction System
                  </h1>
                  <p className="text-sm text-gray-400 mt-1">Bingham Canyon Mine - Real-time Monitoring</p>
                </div>
              </div>
            </div>
            
            {/* System Status Indicators */}
            <div className="flex items-center gap-3">
              <Tooltip content={`${activeModules} of ${totalModules} modules are currently active and transmitting data`}>
                <div className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-all duration-200 ${
                  activeModules > 0 
                    ? 'bg-green-900/30 border border-green-700/50 shadow-glow-green' 
                    : 'bg-red-900/30 border border-red-700/50 shadow-glow-red'
                }`}>
                  <div className={`w-2 h-2 rounded-full ${activeModules > 0 ? 'bg-green-500' : 'bg-red-500'} animate-pulse`}></div>
                  <span className="text-sm font-semibold">{activeModules}/{totalModules} Modules</span>
                </div>
              </Tooltip>
              
              <Tooltip content={`${highRiskZones} zones are currently classified as high or very high risk`}>
                <div className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-all duration-200 ${
                  highRiskZones > 0 
                    ? 'bg-yellow-900/30 border border-yellow-700/50 shadow-glow-yellow' 
                    : 'bg-gray-700 border border-gray-600'
                }`}>
                  <span className="text-sm">⚠️</span>
                  <Badge variant={highRiskZones > 0 ? 'warning' : 'default'} size="sm">
                    {highRiskZones} High Risk
                  </Badge>
                </div>
              </Tooltip>
              
              <Tooltip content={`${activePredictions} active predictions for upcoming rockfall events`}>
                <div className="flex items-center gap-2 px-3 py-2 bg-gray-700 dark:bg-gray-800 border border-gray-600 rounded-lg hover:bg-gray-600 transition-all duration-200">
                  <span className="text-sm">🔮</span>
                  <Badge variant="info" size="sm">
                    {activePredictions} Predictions
                  </Badge>
                </div>
              </Tooltip>
              
              <Tooltip content="Current system time">
                <div className="flex items-center gap-2 px-3 py-2 bg-gray-700 dark:bg-gray-800 border border-gray-600 rounded-lg">
                  <span className="text-sm">⏰</span>
                  <span className="text-sm font-semibold font-mono">{new Date().toLocaleTimeString()}</span>
                </div>
              </Tooltip>
              
              {/* Theme toggle and text-size controls removed per request */}
            </div>
          </div>
          
          {/* Navigation Tabs */}
          <div className="flex gap-2 mt-4 overflow-x-auto pb-1">
            {[
              { id: 'map', icon: '🗺️', label: 'Map', tooltip: 'View mine map with risk zones' },
              { id: 'riskmap', icon: '🎯', label: 'Risk Map', tooltip: 'Factor of Safety risk mapping' },
              { id: 'sensors', icon: '📊', label: 'Sensors', tooltip: 'Monitor real-time sensor data' },
              { id: 'predictions', icon: '🔮', label: 'Predictions', tooltip: 'View rockfall predictions' },
              { id: 'configuration', icon: '⚙️', label: 'Configuration', tooltip: 'Configure modules and settings' },
            ].map((tab) => (
              <Tooltip key={tab.id} content={tab.tooltip} position="bottom">
                <button
                  onClick={() => setViewMode(tab.id as ViewMode)}
                  className={`px-4 py-2 rounded-lg font-semibold transition-all duration-200 whitespace-nowrap ${
                    viewMode === tab.id
                      ? 'bg-blue-600 text-white shadow-glow-md scale-105'
                      : 'bg-gray-700 dark:bg-gray-800 text-gray-300 hover:bg-gray-600 dark:hover:bg-gray-700 hover:scale-105'
                  }`}
                >
                  <span className="mr-2">{tab.icon}</span>
                  {tab.label}
                </button>
              </Tooltip>
            ))}
          </div>
        </header>
      
        {/* Main Content Area with Sidebar */}
        <div className="flex-1 flex overflow-hidden relative">
          {/* Sidebar for Zone List and Quick Actions */}
          {!sidebarCollapsed && (
            <aside className="w-64 bg-gray-800 dark:bg-gray-900 border-r border-gray-700 dark:border-gray-800 flex flex-col animate-slide-in-left shadow-xl">
              <div className="p-4 border-b border-gray-700 dark:border-gray-800 bg-gradient-to-r from-gray-800 to-gray-700 dark:from-gray-900 dark:to-gray-800">
                <h2 className="text-lg font-bold mb-2 flex items-center gap-2">
                  <span>🗂️</span>
                  Zones
                </h2>
              </div>
              
              <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
                <div className="space-y-2">
                  {zones.map((zone, index) => {
                    const zoneSensors = deployments.filter(d => d.zoneId === zone.id);
                    const zonePredictions = predictions.filter(p => p.zoneId === zone.id);
                    
                    return (
                      <Tooltip
                        key={zone.id}
                        content={`Risk Score: ${zone.riskScore?.toFixed(1) ?? 'N/A'} | ${zoneSensors.length} sensors deployed`}
                        position="right"
                      >
                        <button
                          onClick={() => selectZone(zone.id)}
                          className={`w-full text-left p-3 rounded-lg transition-all duration-200 animate-fade-in-up ${
                            selectedZoneId === zone.id
                              ? 'bg-blue-600 text-white shadow-glow-md scale-105'
                              : 'bg-gray-700 dark:bg-gray-800 text-gray-300 hover:bg-gray-600 dark:hover:bg-gray-700 hover:scale-102'
                          }`}
                          style={{ animationDelay: `${index * 50}ms` }}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-semibold text-sm truncate pr-2">{zone.name}</span>
                            <div
                              className="w-3 h-3 rounded-full flex-shrink-0 animate-pulse-slow"
                              style={{
                                backgroundColor:
                                  zone.riskLevel === 'safe'
                                    ? '#10b981'
                                    : zone.riskLevel === 'low'
                                    ? '#eab308'
                                    : zone.riskLevel === 'medium'
                                    ? '#f97316'
                                    : '#ef4444',
                                boxShadow: `0 0 10px ${
                                  zone.riskLevel === 'safe'
                                    ? '#10b981'
                                    : zone.riskLevel === 'low'
                                    ? '#eab308'
                                    : zone.riskLevel === 'medium'
                                    ? '#f97316'
                                    : '#ef4444'
                                }`,
                              }}
                            ></div>
                          </div>
                          <div className="text-xs opacity-75 font-mono">
                            Score: {zone.riskScore?.toFixed(1) ?? 'N/A'}
                          </div>
                          <div className="flex gap-2 mt-2">
                            <Badge variant="default" size="sm">
                              {zoneSensors.length} 📡
                            </Badge>
                            {zonePredictions.length > 0 && (
                              <Badge variant="warning" size="sm">
                                {zonePredictions.length} 🔮
                              </Badge>
                            )}
                          </div>
                        </button>
                      </Tooltip>
                    );
                  })}
                </div>
              </div>
            </aside>
          )}
          
          {/* Sidebar Toggle Button */}
          <div
            className="absolute top-1/2 -translate-y-1/2 z-50"
            style={{ left: sidebarCollapsed ? '0' : '256px' }}
          >
            <Tooltip content={sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'} position="right" offset={2}>
              <button
                onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                className="bg-gray-700 dark:bg-gray-800 hover:bg-gray-600 dark:hover:bg-gray-700 p-2 rounded-r-lg transition-all duration-200 shadow-lg hover:shadow-glow-sm border border-gray-600"
                aria-label={sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'}
              >
                {sidebarCollapsed ? '→' : '←'}
              </button>
            </Tooltip>
          </div>
          
          {/* Main Content */}
          <main className="flex-1 flex overflow-hidden">
            <Suspense fallback={<LoadingSpinner />}>
              {/* Map View */}
              {viewMode === 'map' && (
                <>
                  <div className="flex-1 relative">
                    <MineMap
                      zones={zones}
                      selectedZone={selectedZoneId}
                      onZoneSelect={handleZoneSelect}
                      deployedSensors={deployments}
                    />
                  </div>
                  
                  {/* Side Panel for Selected Zone Info */}
                  {selectedZoneId && (
                    <div className="w-80 bg-gray-800 p-4 overflow-y-auto border-l border-gray-700">
                      <ZoneDetailPanel 
                        zoneId={selectedZoneId} 
                        zones={zones}
                        deployments={deployments}
                        onClose={() => selectZone(null)}
                      />
                    </div>
                  )}
                </>
              )}
              
              {/* Sensor Dashboard View */}
              {viewMode === 'sensors' && (
                <div className="flex-1 overflow-hidden">
                  {selectedZoneId ? (
                    <SensorDashboard zoneId={selectedZoneId} />
                  ) : (
                    <EmptyState
                      icon="📊"
                      title="No Zone Selected"
                      message="Select a zone from the sidebar to view sensor data"
                      action={{
                        label: "Select First Zone",
                        onClick: () => zones.length > 0 && selectZone(zones[0].id)
                      }}
                    />
                  )}
                </div>
              )}
              
              {/* Predictions View */}
              {viewMode === 'predictions' && (
                <div className="flex-1 overflow-auto p-6">
                  {selectedZoneId ? (
                    <RiskPrediction zoneId={selectedZoneId} />
                  ) : (
                    <div className="space-y-6">
                      <h2 className="text-2xl font-bold">All Predictions</h2>
                      {zones.map(zone => {
                        const zonePredictions = predictions.filter(p => p.zoneId === zone.id);
                        if (zonePredictions.length === 0) return null;
                        
                        return (
                          <div key={zone.id} className="bg-gray-800 rounded-lg p-4">
                            <h3 className="text-xl font-semibold mb-4">{zone.name}</h3>
                            <RiskPrediction zoneId={zone.id} />
                          </div>
                        );
                      })}
                      {predictions.length === 0 && (
                        <EmptyState
                          icon="🔮"
                          title="No Predictions Available"
                          message="Deploy sensors to zones to generate predictions"
                        />
                      )}
                    </div>
                  )}
                </div>
              )}
              
              {/* Configuration View */}
              {viewMode === 'configuration' && (
                <div className="flex-1 overflow-auto p-6">
                  <ConfigurationPanel 
                    zoneId={configRoute?.zoneId}
                    openAddModule={configRoute?.openAddModule}
                    defaultType={configRoute?.defaultType}
                  />
                </div>
              )}
              
              {/* Risk Map View */}
              {viewMode === 'riskmap' && (
                <div className="flex-1 overflow-hidden">
                  <RiskMapTestPage />
                </div>
              )}
            </Suspense>
          </main>
        </div>
      </div>
      
      {/* Error Notifications */}
      <ErrorNotification autoHideDuration={5000} maxNotifications={3} />
    </ErrorBoundary>
  );
}

// Helper Components
function LoadingSpinner() {
  return (
    <div className="flex-1 flex items-center justify-center bg-gray-900 dark:bg-gray-950">
      <div className="text-center animate-fade-in">
        <div className="relative">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <div className="absolute inset-0 rounded-full h-16 w-16 border-t-2 border-blue-400 mx-auto animate-spin-slow opacity-50"></div>
        </div>
        <p className="text-gray-400 animate-pulse-slow">Loading data...</p>
      </div>
    </div>
  );
}

interface EmptyStateProps {
  icon: string;
  title: string;
  message: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

function EmptyState({ icon, title, message, action }: EmptyStateProps) {
  return (
    <div className="flex-1 flex items-center justify-center bg-gray-900 dark:bg-gray-950 p-8">
      <div className="text-center text-gray-400 max-w-md animate-fade-in-up">
        <div className="text-6xl mb-4 animate-bounce-subtle">{icon}</div>
        <h3 className="text-xl font-semibold mb-2 text-white">{title}</h3>
        <p className="text-sm mb-6 leading-relaxed">{message}</p>
        {action && (
          <button
            onClick={action.onClick}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all duration-200 shadow-lg hover:shadow-glow-md hover:scale-105 font-semibold"
          >
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}

interface ZoneDetailPanelProps {
  zoneId: string;
  zones: any[];
  deployments: any[];
  onClose: () => void;
}

function ZoneDetailPanel({ zoneId, zones, deployments, onClose }: ZoneDetailPanelProps) {
  const zone = zones.find(z => z.id === zoneId);
  if (!zone) return null;
  
  const zoneSensors = deployments.filter(d => d.zoneId === zoneId);
  
  const riskColor = 
    zone.riskLevel === 'safe' ? '#10b981'
    : zone.riskLevel === 'low' ? '#eab308'
    : zone.riskLevel === 'medium' ? '#f97316'
    : '#ef4444';
  
  return (
    <div className="animate-slide-in">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-700">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <span>📍</span>
          {zone.name}
        </h2>
        <Tooltip content="Close panel">
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-all duration-200 hover:scale-110 p-1 rounded hover:bg-gray-700"
          >
            ✕
          </button>
        </Tooltip>
      </div>
      
      <div className="space-y-4">
        <div className="bg-gray-700 dark:bg-gray-800 rounded-lg p-4 border border-gray-600 shadow-lg animate-fade-in-up">
          <h3 className="text-sm font-semibold text-gray-400 mb-3 flex items-center gap-2">
            <span>⚠️</span>
            Risk Assessment
          </h3>
          <div className="flex items-center justify-between mb-3">
            <span className="text-base font-semibold">Risk Score:</span>
            <span className="text-3xl font-bold font-mono" style={{ color: riskColor }}>
              {zone.riskScore?.toFixed(1) ?? 'N/A'}
            </span>
          </div>
          <div className="mt-3">
            <span className="text-sm text-gray-400 block mb-2">Risk Level:</span>
            <div
              className="px-4 py-3 rounded-lg text-center font-bold text-white shadow-lg animate-pulse-slow"
              style={{
                backgroundColor: riskColor,
                boxShadow: `0 0 20px ${riskColor}`,
              }}
            >
              {zone.riskLevel.toUpperCase().replace('-', ' ')}
            </div>
          </div>
        </div>
        
        <div className="bg-gray-700 dark:bg-gray-800 rounded-lg p-4 border border-gray-600 shadow-lg animate-fade-in-up" style={{ animationDelay: '100ms' }}>
          <h3 className="text-sm font-semibold text-gray-400 mb-3 flex items-center gap-2">
            <span>📡</span>
            Deployed Sensors
          </h3>
          {zoneSensors.length === 0 ? (
            <div className="text-center py-4">
              <p className="text-sm text-gray-400">No sensors deployed</p>
              <p className="text-xs text-gray-500 mt-1">Deploy sensors to start monitoring</p>
            </div>
          ) : (
            <div className="space-y-2">
              {zoneSensors.map((sensor, index) => (
                <div 
                  key={sensor.id} 
                  className="bg-gray-600 dark:bg-gray-700 rounded-lg p-3 text-sm border border-gray-500 hover:border-gray-400 transition-all duration-200 animate-fade-in"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold flex items-center gap-1">
                      {sensor.moduleType === 'environmental' ? '🌡️ Environmental' : '📡 Radar'}
                    </span>
                    <Badge 
                      variant={sensor.status === 'active' ? 'success' : sensor.status === 'error' ? 'danger' : 'default'}
                      size="sm"
                      pulse={sensor.status === 'active'}
                    >
                      {sensor.status}
                    </Badge>
                  </div>
                  <div className="text-xs text-gray-300 font-mono bg-gray-700 dark:bg-gray-800 px-2 py-1 rounded">
                    {sensor.ipAddress}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        
        <div className="bg-gray-700 dark:bg-gray-800 rounded-lg p-4 border border-gray-600 shadow-lg animate-fade-in-up" style={{ animationDelay: '200ms' }}>
          <h3 className="text-sm font-semibold text-gray-400 mb-2 flex items-center gap-2">
            <span>🕐</span>
            Last Updated
          </h3>
          <p className="text-sm font-mono">{new Date(zone.lastUpdated).toLocaleString()}</p>
        </div>
      </div>
    </div>
  );
}

export default App;
