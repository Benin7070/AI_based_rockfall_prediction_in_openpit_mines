import React, { useState, useEffect } from 'react';
import { useSensorDeploymentsStore } from '../stores/useSensorDeploymentsStore';
import { useConfigStore } from '../stores/useConfigStore';
import { useZonesStore } from '../stores/useZonesStore';
import type { ModuleConfiguration } from '../../shared/types';

interface ModuleFormData {
  type: 'environmental' | 'radar';
  ipAddress: string;
  zoneId: string;
  pollingInterval: number;
  thresholds: {
    temperature?: { min: number; max: number };
    pressure?: { min: number; max: number };
    vibration?: number;
    deformation?: number;
  };
}

interface ConfigurationPanelProps {
  zoneId?: string;
  openAddModule?: boolean;
  defaultType?: 'environmental' | 'radar';
}

export const ConfigurationPanel: React.FC<ConfigurationPanelProps> = ({ zoneId, openAddModule, defaultType }) => {
  const { deployments, connectionStatuses, addDeployment } = useSensorDeploymentsStore();
  const { config, updateHardwareConfig, updateAlertsConfig, markClean } = useConfigStore();
  const { zones } = useZonesStore();

  const [activeTab, setActiveTab] = useState<'modules' | 'thresholds' | 'system'>('modules');
  const [showAddModule, setShowAddModule] = useState(!!openAddModule);
  const [testingConnection, setTestingConnection] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  // Module form state
  const [moduleForm, setModuleForm] = useState<ModuleFormData>({
    type: defaultType || 'environmental',
    ipAddress: '',
    zoneId: zoneId || '',
    pollingInterval: (defaultType || 'environmental') === 'environmental' ? 1000 : 500,
    thresholds: {}
  });

  // Sync with deep-link props
  useEffect(() => {
    if (typeof openAddModule === 'boolean') {
      setShowAddModule(openAddModule);
      if (openAddModule) setActiveTab('modules');
    }
  }, [openAddModule]);

  useEffect(() => {
    if (defaultType) {
      setModuleForm((prev) => ({
        ...prev,
        type: defaultType,
        pollingInterval: defaultType === 'environmental' ? 1000 : 500,
      }));
    }
  }, [defaultType]);

  useEffect(() => {
    if (zoneId) {
      setModuleForm((prev) => ({ ...prev, zoneId }));
    }
  }, [zoneId]);

  // Calibration state
  const [calibratingModule, setCalibratingModule] = useState<string | null>(null);
  const [calibrationType, setCalibrationType] = useState<'dry' | 'wet'>('dry');

  // IP validation - supports IP, IP:port, and URLs
  const validateIP = (address: string): boolean => {
    if (!address) return false;
    
    // Allow URLs (http/https)
    if (address.startsWith('http://') || address.startsWith('https://')) {
      try {
        new URL(address);
        return true;
      } catch {
        return false;
      }
    }
    
    // Allow localhost variations
    if (address.includes('localhost') || address.includes('127.0.0.1')) {
      return true;
    }
    
    // Handle IP:port format
    let ipPart = address;
    let portPart = '';
    
    if (address.includes(':')) {
      const parts = address.split(':');
      if (parts.length !== 2) return false;
      ipPart = parts[0];
      portPart = parts[1];
      
      // Validate port number
      const port = parseInt(portPart, 10);
      if (isNaN(port) || port < 1 || port > 65535) return false;
    }
    
    // Validate IP address
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/;
    if (!ipRegex.test(ipPart)) return false;
    
    const parts = ipPart.split('.');
    return parts.every(part => {
      const num = parseInt(part, 10);
      return num >= 0 && num <= 255;
    });
  };

  // Allow http(s) URLs or ip[:port] when testing connection
  const validateAddressForTest = (addr: string): boolean => {
    if (!addr) return false;
    if (/^https?:\/\//i.test(addr)) {
      try { const u = new URL(addr); return !!u.hostname; } catch { return false; }
    }
    // ip or ip:port
    const ipPortRegex = /^(\d{1,3}\.){3}\d{1,3}(:\d{1,5})?$/;
    return ipPortRegex.test(addr);
  };

  // Browser-compatible module connection test
  const testConnectionBrowser = async (address: string, type: 'environmental' | 'radar') => {
    try {
      const API_BASE = 'http://localhost:3001';
      
      const response = await fetch(`${API_BASE}/api/modules/test-connection`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ address, type })
      });

      const result = await response.json();
      
      if (result.success) {
        const lines = [
          '✅ Module Connection Successful',
          `URL: ${result.triedUrl || 'n/a'}`,
          `Status: ${result.status ?? 'n/a'}`,
          `Valid ${type} module: ${result.valid ? 'Yes' : 'No'}`,
          `Response size: ${result.responseSize || 0} bytes`,
        ];
        alert(lines.join('\n'));
        return true;
      } else {
        const tried = result.lastTried ? `\nURL tried: ${result.lastTried}` : '';
        alert(`❌ Connection failed: ${result.error || 'Unknown error'}${tried}`);
        return false;
      }
    } catch (error) {
      console.error('Browser module test failed:', error);
      alert(`❌ Connection test failed: ${(error as Error).message}\n\nMake sure the browser API server is running:\nnpm run browser-api`);
      return false;
    }
  };

  // Test connection to module (works in both Electron and browser)
  const testConnection = async (address: string, type: 'environmental' | 'radar') => {
    setTestingConnection(address);
    try {
      const api: any = (window as any).electronAPI;
      if (api?.testModuleConnection) {
        // Electron mode - use IPC
        const result = await api.testModuleConnection(address, type);
        if (result?.success) {
          const lines = [
            '✅ Module Connection Successful',
            `URL: ${result.triedUrl || 'n/a'}`,
            `Status: ${result.status ?? 'n/a'}`,
            `Valid ${type} module: ${result.valid ? 'Yes' : 'No'}`,
          ];
          alert(lines.join('\n'));
          return true;
        } else {
          const tried = result?.lastTried ? `\nURL tried: ${result.lastTried}` : '';
          alert(`❌ Connection failed: ${result?.error || 'Unknown error'}${tried}`);
          return false;
        }
      } else {
        // Browser mode - use API server
        return await testConnectionBrowser(address, type);
      }
    } catch (error) {
      alert(`❌ Connection failed: ${(error as Error).message}`);
      return false;
    } finally {
      setTestingConnection(null);
    }
  };

  // Browser-compatible module connection
  const connectModuleBrowser = async () => {
    try {
      const API_BASE = 'http://localhost:3001';
      
      const configuration: ModuleConfiguration = {
        pollingInterval: moduleForm.pollingInterval,
        thresholds: moduleForm.thresholds
      };

      const response = await fetch(`${API_BASE}/api/modules/connect`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: moduleForm.type,
          ipAddress: moduleForm.ipAddress,
          zoneId: moduleForm.zoneId,
          configuration
        })
      });

      const result = await response.json();
      
      if (result.success) {
        // Add the deployment to the store so it shows up in sensors tab
        const deployment = {
          id: result.moduleId,
          zoneId: moduleForm.zoneId,
          moduleType: moduleForm.type,
          ipAddress: moduleForm.ipAddress,
          deployedAt: new Date(),
          status: 'active' as const,
          lastSeen: new Date(),
          configuration: {
            pollingInterval: moduleForm.pollingInterval,
            thresholds: moduleForm.thresholds
          }
        };
        
        // Add to store
        addDeployment(deployment);
        
        // Set initial connection status for browser mode
        if (!(window as any).electronAPI) {
          const { updateConnectionStatus } = useSensorDeploymentsStore.getState();
          const initialStatus = {
            connected: true,
            status: 'connected' as const,
            lastSeen: new Date(),
            responseTime: 100,
            errorCount: 0,
            successCount: 1
          };
          
          updateConnectionStatus(deployment.id, initialStatus);
          console.log('✅ Set initial connection status for browser mode module');
        }
        
        alert(`✅ Module connected successfully!\n\nModule ID: ${result.moduleId}\nType: ${result.type}\nAddress: ${result.ipAddress}\nZone: ${result.zoneId}`);
        setShowAddModule(false);
        setModuleForm({
          type: 'environmental',
          ipAddress: '',
          zoneId: zoneId || '',
          pollingInterval: 1000,
          thresholds: {}
        });
        return true;
      } else {
        alert(`❌ Failed to connect module: ${result.error || 'Unknown error'}`);
        return false;
      }
    } catch (error) {
      console.error('Browser module connection failed:', error);
      alert(`❌ Connection failed: ${(error as Error).message}\n\nMake sure the browser API server is running:\nnpm run browser-api`);
      return false;
    }
  };

  // Connect module (works in both Electron and browser)
  const handleConnectModule = async () => {
    if (!validateIP(moduleForm.ipAddress)) {
      alert('Invalid IP address format');
      return;
    }

    if (!moduleForm.zoneId) {
      alert('Please select a zone');
      return;
    }

    try {
      const api: any = (window as any).electronAPI;
      if (api?.connectModule) {
        // Electron mode - use IPC
        const configuration: ModuleConfiguration = {
          pollingInterval: moduleForm.pollingInterval,
          thresholds: moduleForm.thresholds
        };

        const result: any = await api.connectModule({
          type: moduleForm.type,
          ipAddress: moduleForm.ipAddress,
          zoneId: moduleForm.zoneId,
          configuration
        });

        if (result && result.success) {
          alert('✅ Module connected successfully!');
          setShowAddModule(false);
          setModuleForm({
            type: 'environmental',
            ipAddress: '',
            zoneId: zoneId || '',
            pollingInterval: 1000,
            thresholds: {}
          });
        } else {
          alert(`❌ Failed to connect module: ${result?.error || 'Unknown error'}`);
        }
      } else {
        // Browser mode - use API server
        await connectModuleBrowser();
      }
    } catch (error) {
      alert(`❌ Error connecting module: ${(error as Error).message}`);
    }
  };

  // Disconnect module
  const handleDisconnectModule = async (moduleId: string) => {
    if (!confirm('Are you sure you want to disconnect this module?')) {
      return;
    }

    try {
      const result: any = await window.electronAPI.disconnectModule(moduleId);
      if (result && result.success) {
        alert('Module disconnected successfully');
      } else {
        alert(`Failed to disconnect module: ${result?.error || 'Unknown error'}`);
      }
    } catch (error) {
      alert(`Error disconnecting module: ${(error as Error).message}`);
    }
  };

  // Calibrate soil sensor
  const handleCalibrateSoil = async (moduleId: string, type: 'dry' | 'wet') => {
    setCalibratingModule(moduleId);
    setCalibrationType(type);

    try {
      const result: any = await (window.electronAPI as any).calibrateSoilSensor(moduleId, type);
      if (result && result.success) {
        alert(`Soil sensor ${type} calibration completed successfully!`);
      } else {
        alert(`Calibration failed: ${result?.error || 'Unknown error'}`);
      }
    } catch (error) {
      alert(`Error during calibration: ${(error as Error).message}`);
    } finally {
      setCalibratingModule(null);
    }
  };

  // Save configuration
  const handleSaveConfiguration = async () => {
    setSaveStatus('saving');
    try {
      const result: any = await window.electronAPI.updateConfiguration(config);
      if (result && result.success) {
        setSaveStatus('saved');
        markClean();
        setTimeout(() => setSaveStatus('idle'), 2000);
      } else {
        setSaveStatus('error');
        alert(`Failed to save configuration: ${result?.error || 'Unknown error'}`);
      }
    } catch (error) {
      setSaveStatus('error');
      alert(`Error saving configuration: ${(error as Error).message}`);
    }
  };

  // Filter deployments by zone if zoneId is provided
  const filteredDeployments = zoneId
    ? deployments.filter(d => d.zoneId === zoneId)
    : deployments;

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Configuration Panel</h2>
          <div className="flex items-center gap-2 mt-1">
            <div className="text-sm text-gray-600">
              Mode: {(window as any).electronAPI ? 'Electron' : 'Browser'}
            </div>
            {!(window as any).electronAPI && (
              <div className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full">
                Web Mode
              </div>
            )}
          </div>
        </div>
        <button
          onClick={handleSaveConfiguration}
          disabled={saveStatus === 'saving'}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            saveStatus === 'saved'
              ? 'bg-green-500 text-white'
              : saveStatus === 'error'
              ? 'bg-red-500 text-white'
              : 'bg-blue-500 text-white hover:bg-blue-600'
          }`}
        >
          {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'saved' ? '✓ Saved' : 'Save Configuration'}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex space-x-4 border-b border-gray-200 mb-6">
        <button
          onClick={() => setActiveTab('modules')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'modules'
              ? 'text-blue-600 border-b-2 border-blue-600'
              : 'text-gray-600 hover:text-gray-800'
          }`}
        >
          Module Management
        </button>
        <button
          onClick={() => setActiveTab('thresholds')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'thresholds'
              ? 'text-blue-600 border-b-2 border-blue-600'
              : 'text-gray-600 hover:text-gray-800'
          }`}
        >
          Thresholds
        </button>
        <button
          onClick={() => setActiveTab('system')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'system'
              ? 'text-blue-600 border-b-2 border-blue-600'
              : 'text-gray-600 hover:text-gray-800'
          }`}
        >
          System Settings
        </button>
      </div>

      {/* Module Management Tab */}
      {activeTab === 'modules' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold text-gray-700">Connected Modules</h3>
            <button
              onClick={() => setShowAddModule(!showAddModule)}
              className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
            >
              {showAddModule ? 'Cancel' : '+ Add Module'}
            </button>
          </div>

          {/* Add Module Form */}
          {showAddModule && (
            <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
              <h4 className="font-semibold text-gray-700 dark:text-gray-200 mb-4">Add New Module</h4>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
                    Module Type
                  </label>
                  <select
                    value={moduleForm.type}
                    onChange={(e) => setModuleForm({
                      ...moduleForm,
                      type: e.target.value as 'environmental' | 'radar',
                      pollingInterval: e.target.value === 'environmental' ? 1000 : 500
                    })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 border-gray-300 dark:bg-gray-800 dark:text-gray-100 dark:border-gray-600"
                  >
                    <option value="environmental">Environmental Sensor</option>
                    <option value="radar">Radar Module</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
                    Module Address (IP or URL)
                  </label>
                  <div className="flex space-x-2">
                    <input
                      type="text"
                      value={moduleForm.ipAddress}
                      onChange={(e) => setModuleForm({ ...moduleForm, ipAddress: e.target.value })}
                      placeholder="192.168.1.100 or http://192.168.1.100:8080"
                      className={`flex-1 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 placeholder-gray-400 dark:bg-gray-800 dark:text-gray-100 ${
                        moduleForm.ipAddress && !validateIP(moduleForm.ipAddress)
                          ? 'border-red-500 dark:border-red-500'
                          : 'border-gray-300 dark:border-gray-600'
                      }`}
                    />
                    <button
                      onClick={() => testConnection(moduleForm.ipAddress, moduleForm.type)}
                      disabled={!validateAddressForTest(moduleForm.ipAddress) || testingConnection !== null}
                      className="px-3 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
                    >
                      {testingConnection === moduleForm.ipAddress ? '...' : 'Test'}
                    </button>
                  </div>
                  {moduleForm.ipAddress && !validateIP(moduleForm.ipAddress) && (
                    <p className="text-xs text-red-500 mt-1">Invalid IP address format</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
                    Zone ID
                  </label>
                  <select
                    value={moduleForm.zoneId}
                    onChange={(e) => setModuleForm({ ...moduleForm, zoneId: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 border-gray-300 dark:bg-gray-800 dark:text-gray-100 dark:border-gray-600"
                  >
                    <option value="">Select a zone...</option>
                    {zones.map((zone) => (
                      <option key={zone.id} value={zone.id}>
                        {zone.name} ({zone.id}) - Risk: {zone.riskLevel.toUpperCase()}
                      </option>
                    ))}
                    {zones.length === 0 && (
                      <option value="" disabled>
                        No zones available - Generate a risk map first
                      </option>
                    )}
                  </select>
                  {zones.length === 0 && (
                    <p className="text-xs text-amber-600 mt-1">
                      💡 Generate a risk map first to see available zones
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
                    Polling Interval (ms)
                  </label>
                  <input
                    type="number"
                    value={moduleForm.pollingInterval}
                    onChange={(e) => setModuleForm({ ...moduleForm, pollingInterval: parseInt(e.target.value) })}
                    min="100"
                    max="10000"
                    step="100"
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 placeholder-gray-400 border-gray-300 dark:bg-gray-800 dark:text-gray-100 dark:border-gray-600"
                  />
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  onClick={handleConnectModule}
                  disabled={!validateIP(moduleForm.ipAddress) || !moduleForm.zoneId}
                  className="px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
                >
                  Connect Module
                </button>
              </div>
            </div>
          )}

          {/* Module List */}
          <div className="space-y-4">
            {filteredDeployments.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                No modules connected. Click "Add Module" to get started.
              </div>
            ) : (
              filteredDeployments.map((deployment) => {
                const status = connectionStatuses.get(deployment.id);
                return (
                  <ModuleCard
                    key={deployment.id}
                    deployment={deployment}
                    status={status}
                    onDisconnect={handleDisconnectModule}
                    onCalibrate={handleCalibrateSoil}
                    onTest={testConnection}
                    testingConnection={testingConnection}
                    calibratingModule={calibratingModule}
                    calibrationType={calibrationType}
                  />
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Thresholds Tab */}
      {activeTab === 'thresholds' && (
        <ThresholdsTab
          config={config}
          updateAlertsConfig={updateAlertsConfig}
        />
      )}

      {/* System Settings Tab */}
      {activeTab === 'system' && (
        <SystemSettingsTab
          config={config}
          updateHardwareConfig={updateHardwareConfig}
        />
      )}
    </div>
  );
};

// Module Card Component
interface ModuleCardProps {
  deployment: any;
  status?: any;
  onDisconnect: (moduleId: string) => void;
  onCalibrate: (moduleId: string, type: 'dry' | 'wet') => void;
  onTest: (ip: string, type: 'environmental' | 'radar') => Promise<boolean>;
  testingConnection: string | null;
  calibratingModule: string | null;
  calibrationType: 'dry' | 'wet';
}

const ModuleCard: React.FC<ModuleCardProps> = ({
  deployment,
  status,
  onDisconnect,
  onCalibrate,
  onTest,
  testingConnection,
  calibratingModule,
  calibrationType
}) => {
  const getStatusColor = () => {
    if (!status) return 'bg-gray-400';
    switch (status.status) {
      case 'connected': return 'bg-green-500';
      case 'connecting': return 'bg-yellow-500';
      case 'disconnected': return 'bg-gray-400';
      case 'error': return 'bg-red-500';
      default: return 'bg-gray-400';
    }
  };

  const getStatusText = () => {
    if (!status) return 'Unknown';
    return status.status.charAt(0).toUpperCase() + status.status.slice(1);
  };

  const formatLastSeen = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - new Date(date).getTime();
    const seconds = Math.floor(diff / 1000);
    
    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    return `${Math.floor(seconds / 3600)}h ago`;
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center space-x-3 mb-2">
            <div className={`w-3 h-3 rounded-full ${getStatusColor()}`} />
            <h4 className="font-semibold text-gray-800">
              {deployment.moduleType === 'environmental' ? '🌡️ Environmental Sensor' : '📡 Radar Module'}
            </h4>
            <span className="text-sm text-gray-500">{getStatusText()}</span>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-600">IP Address:</span>
              <span className="ml-2 font-mono text-gray-800">{deployment.ipAddress}</span>
            </div>
            <div>
              <span className="text-gray-600">Zone:</span>
              <span className="ml-2 text-gray-800">{deployment.zoneId}</span>
            </div>
            <div>
              <span className="text-gray-600">Polling:</span>
              <span className="ml-2 text-gray-800">{deployment.configuration.pollingInterval}ms</span>
            </div>
            <div>
              <span className="text-gray-600">Last Seen:</span>
              <span className="ml-2 text-gray-800">
                {status?.lastSeen ? formatLastSeen(status.lastSeen) : 'Never'}
              </span>
            </div>
            {status?.latency && (
              <div>
                <span className="text-gray-600">Latency:</span>
                <span className="ml-2 text-gray-800">{status.latency}ms</span>
              </div>
            )}
            {status?.errorCount !== undefined && status.errorCount > 0 && (
              <div>
                <span className="text-gray-600">Errors:</span>
                <span className="ml-2 text-red-600">{status.errorCount}</span>
              </div>
            )}
          </div>

          {/* Module Health Indicators */}
          <div className="mt-3 flex items-center space-x-4">
            <div className="text-xs">
              <span className="text-gray-600">Health:</span>
              <div className="flex space-x-2 mt-1">
                <div className={`px-2 py-1 rounded ${status?.connected ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                  {status?.connected ? '✓ Connected' : '✗ Disconnected'}
                </div>
                {status?.latency && (
                  <div className={`px-2 py-1 rounded ${
                    status.latency < 100 ? 'bg-green-100 text-green-700' :
                    status.latency < 500 ? 'bg-yellow-100 text-yellow-700' :
                    'bg-red-100 text-red-700'
                  }`}>
                    {status.latency < 100 ? 'Excellent' : status.latency < 500 ? 'Good' : 'Poor'} Latency
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col space-y-2 ml-4">
          <button
            onClick={() => onTest(deployment.ipAddress, deployment.moduleType)}
            disabled={testingConnection !== null}
            className="px-3 py-1 text-sm bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-300 transition-colors"
          >
            {testingConnection === deployment.ipAddress ? 'Testing...' : 'Test'}
          </button>

          {deployment.moduleType === 'environmental' && (
            <div className="flex flex-col space-y-1">
              <button
                onClick={() => onCalibrate(deployment.id, 'dry')}
                disabled={calibratingModule !== null}
                className="px-3 py-1 text-sm bg-yellow-500 text-white rounded hover:bg-yellow-600 disabled:bg-gray-300 transition-colors"
              >
                {calibratingModule === deployment.id && calibrationType === 'dry' ? 'Calibrating...' : 'Cal. Dry'}
              </button>
              <button
                onClick={() => onCalibrate(deployment.id, 'wet')}
                disabled={calibratingModule !== null}
                className="px-3 py-1 text-sm bg-blue-400 text-white rounded hover:bg-blue-500 disabled:bg-gray-300 transition-colors"
              >
                {calibratingModule === deployment.id && calibrationType === 'wet' ? 'Calibrating...' : 'Cal. Wet'}
              </button>
            </div>
          )}

          <button
            onClick={() => onDisconnect(deployment.id)}
            className="px-3 py-1 text-sm bg-red-500 text-white rounded hover:bg-red-600 transition-colors"
          >
            Disconnect
          </button>
        </div>
      </div>
    </div>
  );
};

// Thresholds Tab Component
interface ThresholdsTabProps {
  config: any;
  updateAlertsConfig: (updates: any) => void;
}

const ThresholdsTab: React.FC<ThresholdsTabProps> = ({ config, updateAlertsConfig }) => {
  const [thresholds, setThresholds] = useState(config.alerts.criticalThresholds);

  useEffect(() => {
    setThresholds(config.alerts.criticalThresholds);
  }, [config.alerts.criticalThresholds]);

  const handleThresholdChange = (key: string, value: number) => {
    const newThresholds = { ...thresholds, [key]: value };
    setThresholds(newThresholds);
    updateAlertsConfig({ criticalThresholds: newThresholds });
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-gray-700 mb-4">Critical Alert Thresholds</h3>
        <p className="text-sm text-gray-600 mb-4">
          Configure threshold values that will trigger critical alerts when exceeded.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Vibration Threshold (m/s²)
          </label>
          <input
            type="number"
            value={thresholds.vibration}
            onChange={(e) => handleThresholdChange('vibration', parseFloat(e.target.value))}
            min="0"
            step="1"
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 placeholder-gray-400 border-gray-300 dark:bg-gray-800 dark:text-gray-100 dark:border-gray-600"
          />
          <p className="text-xs text-gray-500 mt-1">
            Alert when accelerometer magnitude exceeds this value
          </p>
        </div>

        <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Deformation Threshold (mm)
          </label>
          <input
            type="number"
            value={thresholds.deformation}
            onChange={(e) => handleThresholdChange('deformation', parseFloat(e.target.value))}
            min="0"
            step="0.1"
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 placeholder-gray-400 border-gray-300 dark:bg-gray-800 dark:text-gray-100 dark:border-gray-600"
          />
          <p className="text-xs text-gray-500 mt-1">
            Alert when radar detects deformation exceeding this value
          </p>
        </div>

        <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Time to Event Threshold (hours)
          </label>
          <input
            type="number"
            value={thresholds.timeToEvent}
            onChange={(e) => handleThresholdChange('timeToEvent', parseFloat(e.target.value))}
            min="0"
            step="1"
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 placeholder-gray-400 border-gray-300 dark:bg-gray-800 dark:text-gray-100 dark:border-gray-600"
          />
          <p className="text-xs text-gray-500 mt-1">
            Trigger critical alert when predicted event is within this timeframe
          </p>
        </div>
      </div>

      <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-900 rounded-lg p-4">
        <h4 className="font-semibold text-blue-800 dark:text-blue-200 mb-2">Alert Settings</h4>
        <div className="space-y-3">
          <label className="flex items-center space-x-3">
            <input
              type="checkbox"
              checked={config.alerts.enableSound}
              onChange={(e) => updateAlertsConfig({ enableSound: e.target.checked })}
              className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-sm text-gray-700 dark:text-gray-200">Enable sound alerts</span>
          </label>
          <label className="flex items-center space-x-3">
            <input
              type="checkbox"
              checked={config.alerts.enableNotifications}
              onChange={(e) => updateAlertsConfig({ enableNotifications: e.target.checked })}
              className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-sm text-gray-700 dark:text-gray-200">Enable desktop notifications</span>
          </label>
        </div>
      </div>
    </div>
  );
};

// System Settings Tab Component
interface SystemSettingsTabProps {
  config: any;
  updateHardwareConfig: (updates: any) => void;
}

const SystemSettingsTab: React.FC<SystemSettingsTabProps> = ({ config, updateHardwareConfig }) => {
  const [settings, setSettings] = useState(config.hardware);

  useEffect(() => {
    setSettings(config.hardware);
  }, [config.hardware]);

  const handleSettingChange = (key: string, value: any) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    updateHardwareConfig({ [key]: value });
  };

  const handlePollingIntervalChange = (type: 'environmental' | 'radar', value: number) => {
    const newIntervals = { ...settings.pollingIntervals, [type]: value };
    setSettings({ ...settings, pollingIntervals: newIntervals });
    updateHardwareConfig({ pollingIntervals: newIntervals });
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-gray-700 mb-4">Hardware Communication Settings</h3>
        <p className="text-sm text-gray-600 mb-4">
          Configure how the system communicates with ESP32 modules.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">
            Environmental Module Polling (ms)
          </label>
          <input
            type="number"
            value={settings.pollingIntervals.environmental}
            onChange={(e) => handlePollingIntervalChange('environmental', parseInt(e.target.value))}
            min="100"
            max="10000"
            step="100"
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 placeholder-gray-400 border-gray-300 dark:bg-gray-800 dark:text-gray-100 dark:border-gray-600"
          />
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            How often to poll environmental sensors (recommended: 1000ms)
          </p>
        </div>

        <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">
            Radar Module Polling (ms)
          </label>
          <input
            type="number"
            value={settings.pollingIntervals.radar}
            onChange={(e) => handlePollingIntervalChange('radar', parseInt(e.target.value))}
            min="100"
            max="10000"
            step="100"
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 placeholder-gray-400 border-gray-300 dark:bg-gray-800 dark:text-gray-100 dark:border-gray-600"
          />
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            How often to poll radar modules (recommended: 500ms)
          </p>
        </div>

        <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">
            Connection Timeout (ms)
          </label>
          <input
            type="number"
            value={settings.connectionTimeout}
            onChange={(e) => handleSettingChange('connectionTimeout', parseInt(e.target.value))}
            min="1000"
            max="30000"
            step="1000"
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 placeholder-gray-400 border-gray-300 dark:bg-gray-800 dark:text-gray-100 dark:border-gray-600"
          />
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Maximum time to wait for module response
          </p>
        </div>

        <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">
            Max Retry Attempts
          </label>
          <input
            type="number"
            value={settings.maxRetries}
            onChange={(e) => handleSettingChange('maxRetries', parseInt(e.target.value))}
            min="1"
            max="10"
            step="1"
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 placeholder-gray-400 border-gray-300 dark:bg-gray-800 dark:text-gray-100 dark:border-gray-600"
          />
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Number of retry attempts before marking connection as failed
          </p>
        </div>
      </div>

      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <h4 className="font-semibold text-yellow-800 mb-2">⚠️ Warning</h4>
        <p className="text-sm text-yellow-700">
          Changing these settings may affect system performance. Lower polling intervals increase data frequency but may impact network performance. Higher timeout values improve reliability but slow down error detection.
        </p>
      </div>
    </div>
  );
};
