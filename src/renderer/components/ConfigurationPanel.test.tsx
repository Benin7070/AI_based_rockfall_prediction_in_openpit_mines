import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ConfigurationPanel } from './ConfigurationPanel';
import { useSensorDeploymentsStore } from '../stores/useSensorDeploymentsStore';
import { useConfigStore } from '../stores/useConfigStore';

// Mock stores
vi.mock('../stores/useSensorDeploymentsStore');
vi.mock('../stores/useConfigStore');

// Mock electron API
const mockElectronAPI = {
  connectModule: vi.fn(),
  disconnectModule: vi.fn(),
  calibrateSoilSensor: vi.fn(),
  updateConfiguration: vi.fn(),
  getConfiguration: vi.fn(),
};

(global as any).window = {
  electronAPI: mockElectronAPI,
};

describe('ConfigurationPanel', () => {
  const mockDeployments = [
    {
      id: 'deployment-1',
      zoneId: 'zone-1',
      moduleType: 'environmental' as const,
      ipAddress: '192.168.1.100',
      deployedAt: new Date(),
      status: 'active' as const,
      lastSeen: new Date(),
      configuration: {
        pollingInterval: 1000,
        thresholds: {},
      },
    },
    {
      id: 'deployment-2',
      zoneId: 'zone-1',
      moduleType: 'radar' as const,
      ipAddress: '192.168.1.101',
      deployedAt: new Date(),
      status: 'active' as const,
      lastSeen: new Date(),
      configuration: {
        pollingInterval: 500,
        thresholds: {},
      },
    },
  ];

  const mockConnectionStatuses = new Map([
    [
      'deployment-1',
      {
        moduleId: 'deployment-1',
        connected: true,
        lastSeen: new Date(),
        latency: 50,
        errorCount: 0,
        status: 'connected' as const,
      },
    ],
    [
      'deployment-2',
      {
        moduleId: 'deployment-2',
        connected: true,
        lastSeen: new Date(),
        latency: 75,
        errorCount: 0,
        status: 'connected' as const,
      },
    ],
  ]);

  const mockConfig = {
    mine: {
      name: 'Bingham Canyon Mine',
      mapCenter: [40.5233, -112.1508] as [number, number],
    },
    hardware: {
      pollingIntervals: {
        environmental: 1000,
        radar: 500,
      },
      connectionTimeout: 5000,
      maxRetries: 3,
    },
    ml: {
      simulationMode: true,
      modelEndpoint: 'http://localhost:5000/predict',
      confidenceThreshold: 0.7,
    },
    alerts: {
      enableSound: true,
      enableNotifications: true,
      criticalThresholds: {
        vibration: 50,
        deformation: 10,
        timeToEvent: 24,
      },
    },
    database: {
      path: './data/rockfall.db',
      backupInterval: 86400000,
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    (useSensorDeploymentsStore as any).mockReturnValue({
      deployments: mockDeployments,
      connectionStatuses: mockConnectionStatuses,
      addDeployment: vi.fn(),
      updateDeployment: vi.fn(),
    });

    (useConfigStore as any).mockReturnValue({
      config: mockConfig,
      updateHardwareConfig: vi.fn(),
      updateAlertsConfig: vi.fn(),
      markClean: vi.fn(),
    });
  });

  describe('Rendering', () => {
    it('should render the configuration panel', () => {
      render(<ConfigurationPanel />);
      expect(screen.getByText('Configuration Panel')).toBeInTheDocument();
    });

    it('should render all tabs', () => {
      render(<ConfigurationPanel />);
      expect(screen.getByText('Module Management')).toBeInTheDocument();
      expect(screen.getByText('Thresholds')).toBeInTheDocument();
      expect(screen.getByText('System Settings')).toBeInTheDocument();
    });

    it('should show module management tab by default', () => {
      render(<ConfigurationPanel />);
      expect(screen.getByText('Connected Modules')).toBeInTheDocument();
      expect(screen.getByText('+ Add Module')).toBeInTheDocument();
    });
  });

  describe('Module Management', () => {
    it('should display connected modules', () => {
      render(<ConfigurationPanel />);
      expect(screen.getByText('🌡️ Environmental Sensor')).toBeInTheDocument();
      expect(screen.getByText('📡 Radar Module')).toBeInTheDocument();
    });

    it('should filter modules by zone when zoneId prop is provided', () => {
      const { rerender } = render(<ConfigurationPanel zoneId="zone-1" />);
      expect(screen.getAllByText(/zone-1/i)).toHaveLength(2);

      // Mock different zone
      (useSensorDeploymentsStore as any).mockReturnValue({
        deployments: [mockDeployments[0]],
        connectionStatuses: mockConnectionStatuses,
        addDeployment: vi.fn(),
        updateDeployment: vi.fn(),
      });

      rerender(<ConfigurationPanel zoneId="zone-2" />);
    });

    it('should show add module form when clicking Add Module button', () => {
      render(<ConfigurationPanel />);
      const addButton = screen.getByText('+ Add Module');
      fireEvent.click(addButton);
      expect(screen.getByText('Add New Module')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('192.168.1.100')).toBeInTheDocument();
    });

    it('should validate IP address format', () => {
      render(<ConfigurationPanel />);
      fireEvent.click(screen.getByText('+ Add Module'));

      const ipInput = screen.getByPlaceholderText('192.168.1.100');
      
      // Invalid IP
      fireEvent.change(ipInput, { target: { value: '999.999.999.999' } });
      expect(screen.getByText('Invalid IP address format')).toBeInTheDocument();

      // Valid IP
      fireEvent.change(ipInput, { target: { value: '192.168.1.100' } });
      expect(screen.queryByText('Invalid IP address format')).not.toBeInTheDocument();
    });

    it('should handle module connection', async () => {
      mockElectronAPI.connectModule.mockResolvedValue({
        success: true,
        deploymentId: 'new-deployment',
      });

      render(<ConfigurationPanel />);
      fireEvent.click(screen.getByText('+ Add Module'));

      // Fill form
      fireEvent.change(screen.getByPlaceholderText('192.168.1.100'), {
        target: { value: '192.168.1.102' },
      });
      fireEvent.change(screen.getByPlaceholderText('zone-1'), {
        target: { value: 'zone-1' },
      });

      // Submit
      const connectButton = screen.getByText('Connect Module');
      fireEvent.click(connectButton);

      await waitFor(() => {
        expect(mockElectronAPI.connectModule).toHaveBeenCalledWith({
          type: 'environmental',
          ipAddress: '192.168.1.102',
          zoneId: 'zone-1',
          configuration: {
            pollingInterval: 1000,
            thresholds: {},
          },
        });
      });
    });

    it('should handle module disconnection', async () => {
      mockElectronAPI.disconnectModule.mockResolvedValue({ success: true });
      
      // Mock window.confirm
      global.confirm = vi.fn(() => true);

      render(<ConfigurationPanel />);
      
      const disconnectButtons = screen.getAllByText('Disconnect');
      fireEvent.click(disconnectButtons[0]);

      await waitFor(() => {
        expect(mockElectronAPI.disconnectModule).toHaveBeenCalledWith('deployment-1');
      });
    });

    it('should handle soil sensor calibration', async () => {
      mockElectronAPI.calibrateSoilSensor.mockResolvedValue({ success: true });

      render(<ConfigurationPanel />);
      
      const calDryButton = screen.getByText('Cal. Dry');
      fireEvent.click(calDryButton);

      await waitFor(() => {
        expect(mockElectronAPI.calibrateSoilSensor).toHaveBeenCalledWith('deployment-1', 'dry');
      });
    });
  });

  describe('Thresholds Tab', () => {
    it('should display threshold configuration', () => {
      render(<ConfigurationPanel />);
      fireEvent.click(screen.getByText('Thresholds'));

      expect(screen.getByText('Critical Alert Thresholds')).toBeInTheDocument();
      expect(screen.getByText('Vibration Threshold (m/s²)')).toBeInTheDocument();
      expect(screen.getByText('Deformation Threshold (mm)')).toBeInTheDocument();
    });

    it('should update threshold values', () => {
      const mockUpdateAlertsConfig = vi.fn();
      (useConfigStore as any).mockReturnValue({
        config: mockConfig,
        updateHardwareConfig: vi.fn(),
        updateAlertsConfig: mockUpdateAlertsConfig,
        markClean: vi.fn(),
      });

      render(<ConfigurationPanel />);
      fireEvent.click(screen.getByText('Thresholds'));

      const vibrationInput = screen.getByDisplayValue('50');
      fireEvent.change(vibrationInput, { target: { value: '60' } });

      expect(mockUpdateAlertsConfig).toHaveBeenCalledWith({
        criticalThresholds: {
          vibration: 60,
          deformation: 10,
          timeToEvent: 24,
        },
      });
    });

    it('should toggle alert settings', () => {
      const mockUpdateAlertsConfig = vi.fn();
      (useConfigStore as any).mockReturnValue({
        config: mockConfig,
        updateHardwareConfig: vi.fn(),
        updateAlertsConfig: mockUpdateAlertsConfig,
        markClean: vi.fn(),
      });

      render(<ConfigurationPanel />);
      fireEvent.click(screen.getByText('Thresholds'));

      const soundCheckbox = screen.getByLabelText('Enable sound alerts');
      fireEvent.click(soundCheckbox);

      expect(mockUpdateAlertsConfig).toHaveBeenCalledWith({ enableSound: false });
    });
  });

  describe('System Settings Tab', () => {
    it('should display system settings', () => {
      render(<ConfigurationPanel />);
      fireEvent.click(screen.getByText('System Settings'));

      expect(screen.getByText('Hardware Communication Settings')).toBeInTheDocument();
      expect(screen.getByText('Environmental Module Polling (ms)')).toBeInTheDocument();
      expect(screen.getByText('Radar Module Polling (ms)')).toBeInTheDocument();
    });

    it('should update polling intervals', () => {
      const mockUpdateHardwareConfig = vi.fn();
      (useConfigStore as any).mockReturnValue({
        config: mockConfig,
        updateHardwareConfig: mockUpdateHardwareConfig,
        updateAlertsConfig: vi.fn(),
        markClean: vi.fn(),
      });

      render(<ConfigurationPanel />);
      fireEvent.click(screen.getByText('System Settings'));

      const envPollingInput = screen.getByDisplayValue('1000');
      fireEvent.change(envPollingInput, { target: { value: '2000' } });

      expect(mockUpdateHardwareConfig).toHaveBeenCalledWith({
        pollingIntervals: {
          environmental: 2000,
          radar: 500,
        },
      });
    });
  });

  describe('Configuration Saving', () => {
    it('should save configuration', async () => {
      mockElectronAPI.updateConfiguration.mockResolvedValue({ success: true });
      const mockMarkClean = vi.fn();

      (useConfigStore as any).mockReturnValue({
        config: mockConfig,
        updateHardwareConfig: vi.fn(),
        updateAlertsConfig: vi.fn(),
        markClean: mockMarkClean,
      });

      render(<ConfigurationPanel />);
      
      const saveButton = screen.getByText('Save Configuration');
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(mockElectronAPI.updateConfiguration).toHaveBeenCalledWith(mockConfig);
        expect(mockMarkClean).toHaveBeenCalled();
      });
    });

    it('should show save status', async () => {
      mockElectronAPI.updateConfiguration.mockResolvedValue({ success: true });

      render(<ConfigurationPanel />);
      
      const saveButton = screen.getByText('Save Configuration');
      fireEvent.click(saveButton);

      expect(screen.getByText('Saving...')).toBeInTheDocument();

      await waitFor(() => {
        expect(screen.getByText('✓ Saved')).toBeInTheDocument();
      });
    });
  });

  describe('Module Health Display', () => {
    it('should display connection status', () => {
      render(<ConfigurationPanel />);
      expect(screen.getAllByText('Connected')).toHaveLength(2);
    });

    it('should display latency with color coding', () => {
      render(<ConfigurationPanel />);
      expect(screen.getAllByText('Excellent Latency')).toHaveLength(2);
    });

    it('should display error count when present', () => {
      const statusWithErrors = new Map([
        [
          'deployment-1',
          {
            moduleId: 'deployment-1',
            connected: false,
            lastSeen: new Date(),
            latency: 1000,
            errorCount: 5,
            status: 'error' as const,
          },
        ],
      ]);

      (useSensorDeploymentsStore as any).mockReturnValue({
        deployments: [mockDeployments[0]],
        connectionStatuses: statusWithErrors,
        addDeployment: vi.fn(),
        updateDeployment: vi.fn(),
      });

      render(<ConfigurationPanel />);
      expect(screen.getByText('5')).toBeInTheDocument();
    });
  });
});
