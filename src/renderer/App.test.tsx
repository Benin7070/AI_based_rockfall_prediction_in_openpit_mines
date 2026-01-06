/**
 * App Component Tests
 * Tests for main application layout and routing
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from './App';

// Mock the stores
vi.mock('./stores/useZonesStore', () => ({
  useZonesStore: () => ({
    zones: [
      {
        id: 'zone-1',
        name: 'Test Zone 1',
        coordinates: [[40.5, -112.15], [40.51, -112.14], [40.49, -112.13]],
        riskLevel: 'high',
        riskScore: 75.5,
        lastUpdated: new Date(),
        deployedSensors: [],
      },
      {
        id: 'zone-2',
        name: 'Test Zone 2',
        coordinates: [[40.52, -112.16], [40.53, -112.15], [40.51, -112.14]],
        riskLevel: 'low',
        riskScore: 25.3,
        lastUpdated: new Date(),
        deployedSensors: [],
      },
    ],
    selectedZoneId: null,
    selectZone: vi.fn(),
    setZones: vi.fn(),
  }),
}));

vi.mock('./stores/useSensorDeploymentsStore', () => ({
  useSensorDeploymentsStore: () => ({
    deployments: [
      {
        id: 'deploy-1',
        zoneId: 'zone-1',
        moduleType: 'environmental',
        ipAddress: '192.168.1.100',
        deployedAt: new Date(),
        status: 'active',
        lastSeen: new Date(),
        configuration: {},
      },
    ],
  }),
}));

vi.mock('./stores/usePredictionsStore', () => ({
  usePredictionsStore: () => ({
    predictions: [
      {
        id: 'pred-1',
        zoneId: 'zone-1',
        predictedDate: new Date(Date.now() + 86400000),
        confidenceInterval: {
          lower: new Date(Date.now() + 82800000),
          upper: new Date(Date.now() + 90000000),
        },
        riskLevel: 'high',
        confidence: 0.85,
        contributingFactors: {
          deformation: 0.7,
          vibration: 0.6,
          moisture: 0.5,
          weather: 0.4,
        },
        recommendedActions: ['Monitor closely'],
        createdAt: new Date(),
        modelVersion: '1.0',
      },
    ],
  }),
}));

vi.mock('./stores/useStoreInitialization', () => ({
  useStoreInitialization: vi.fn(),
}));

// Mock components
vi.mock('./components', () => ({
  MineMap: () => <div data-testid="mine-map">Mine Map</div>,
  SensorDashboard: () => <div data-testid="sensor-dashboard">Sensor Dashboard</div>,
  RiskPrediction: () => <div data-testid="risk-prediction">Risk Prediction</div>,
  ConfigurationPanel: () => <div data-testid="configuration-panel">Configuration Panel</div>,
  HealthStatusDashboard: () => <div data-testid="health-dashboard">Health Dashboard</div>,
  DataExportPanel: () => <div data-testid="export-panel">Data Export Panel</div>,
  ErrorBoundary: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

describe('App Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Layout Structure', () => {
    it('should render header with title', () => {
      render(<App />);
      expect(screen.getByText('Rockfall Prediction System')).toBeInTheDocument();
      expect(screen.getByText('Bingham Canyon Mine - Real-time Monitoring')).toBeInTheDocument();
    });

    it('should render system status indicators', () => {
      render(<App />);
      expect(screen.getByText(/1\/1 Modules/)).toBeInTheDocument();
      expect(screen.getByText(/1 High Risk/)).toBeInTheDocument();
      expect(screen.getByText(/1 Predictions/)).toBeInTheDocument();
    });

    it('should render navigation tabs', () => {
      render(<App />);
      expect(screen.getByText(/🗺️ Map/)).toBeInTheDocument();
      expect(screen.getByText(/📊 Sensors/)).toBeInTheDocument();
      expect(screen.getByText(/🔮 Predictions/)).toBeInTheDocument();
      expect(screen.getByText(/⚙️ Configuration/)).toBeInTheDocument();
      expect(screen.getByText(/💚 Health/)).toBeInTheDocument();
      expect(screen.getByText(/📥 Export/)).toBeInTheDocument();
    });

    it('should render sidebar with zones', () => {
      render(<App />);
      expect(screen.getByText('Zones')).toBeInTheDocument();
      expect(screen.getByText('Test Zone 1')).toBeInTheDocument();
      expect(screen.getByText('Test Zone 2')).toBeInTheDocument();
    });

    it('should render quick actions', () => {
      render(<App />);
      expect(screen.getByText(/⚙️ Add Module/)).toBeInTheDocument();
      expect(screen.getByText(/📥 Export Data/)).toBeInTheDocument();
    });
  });

  describe('View Switching', () => {
    it('should show map view by default', () => {
      render(<App />);
      expect(screen.getByTestId('mine-map')).toBeInTheDocument();
    });

    it('should switch to sensors view when tab clicked', () => {
      render(<App />);
      const sensorsTab = screen.getByText(/📊 Sensors/);
      fireEvent.click(sensorsTab);
      // Note: Will show empty state since no zone is selected
      expect(screen.getByText('No Zone Selected')).toBeInTheDocument();
    });

    it('should switch to predictions view when tab clicked', () => {
      render(<App />);
      const predictionsTab = screen.getByText(/🔮 Predictions/);
      fireEvent.click(predictionsTab);
      expect(screen.getByText('All Predictions')).toBeInTheDocument();
    });

    it('should switch to configuration view when tab clicked', () => {
      render(<App />);
      const configTab = screen.getByText(/⚙️ Configuration/);
      fireEvent.click(configTab);
      expect(screen.getByTestId('configuration-panel')).toBeInTheDocument();
    });

    it('should switch to health view when tab clicked', () => {
      render(<App />);
      const healthTab = screen.getByText(/💚 Health/);
      fireEvent.click(healthTab);
      expect(screen.getByTestId('health-dashboard')).toBeInTheDocument();
    });

    it('should switch to export view when tab clicked', () => {
      render(<App />);
      const exportTab = screen.getByText(/📥 Export/);
      fireEvent.click(exportTab);
      expect(screen.getByTestId('export-panel')).toBeInTheDocument();
    });

    it('should highlight active tab', () => {
      render(<App />);
      const mapTab = screen.getByText(/🗺️ Map/);
      expect(mapTab).toHaveClass('bg-blue-600');
      
      const sensorsTab = screen.getByText(/📊 Sensors/);
      expect(sensorsTab).toHaveClass('bg-gray-700');
      
      fireEvent.click(sensorsTab);
      expect(sensorsTab).toHaveClass('bg-blue-600');
      expect(mapTab).toHaveClass('bg-gray-700');
    });
  });

  describe('Sidebar Functionality', () => {
    it('should toggle sidebar collapse', () => {
      render(<App />);
      const toggleButton = screen.getByText('←');
      
      fireEvent.click(toggleButton);
      expect(screen.getByText('→')).toBeInTheDocument();
      
      fireEvent.click(screen.getByText('→'));
      expect(screen.getByText('←')).toBeInTheDocument();
    });

    it('should display zone information in sidebar', () => {
      render(<App />);
      expect(screen.getByText('Test Zone 1')).toBeInTheDocument();
      expect(screen.getByText(/Score: 75.5/)).toBeInTheDocument();
      expect(screen.getByText(/1 sensors • 1 predictions/)).toBeInTheDocument();
    });

    it('should navigate to configuration when Add Module clicked', () => {
      render(<App />);
      const addModuleButton = screen.getByText(/⚙️ Add Module/);
      fireEvent.click(addModuleButton);
      expect(screen.getByTestId('configuration-panel')).toBeInTheDocument();
    });

    it('should navigate to export when Export Data clicked', () => {
      render(<App />);
      const exportButton = screen.getByText(/📥 Export Data/);
      fireEvent.click(exportButton);
      expect(screen.getByTestId('export-panel')).toBeInTheDocument();
    });
  });

  describe('System Status Indicators', () => {
    it('should calculate active modules correctly', () => {
      render(<App />);
      expect(screen.getByText(/1\/1 Modules/)).toBeInTheDocument();
    });

    it('should calculate high risk zones correctly', () => {
      render(<App />);
      expect(screen.getByText(/1 High Risk/)).toBeInTheDocument();
    });

    it('should calculate active predictions correctly', () => {
      render(<App />);
      expect(screen.getByText(/1 Predictions/)).toBeInTheDocument();
    });

    it('should display current time', () => {
      render(<App />);
      // Just check that time element exists
      expect(screen.getByText(/⏰/)).toBeInTheDocument();
    });
  });

  describe('Responsive Behavior', () => {
    it('should render with sidebar visible by default', () => {
      render(<App />);
      expect(screen.getByText('Zones')).toBeInTheDocument();
    });

    it('should hide sidebar when collapsed', () => {
      render(<App />);
      const toggleButton = screen.getByText('←');
      fireEvent.click(toggleButton);
      
      // Sidebar should not be visible (but zones text might still be in DOM)
      const sidebar = screen.queryByText('Zones')?.closest('aside');
      expect(sidebar).not.toBeInTheDocument();
    });
  });

  describe('Empty States', () => {
    it('should show empty state when no zone selected in sensors view', () => {
      render(<App />);
      const sensorsTab = screen.getByText(/📊 Sensors/);
      fireEvent.click(sensorsTab);
      
      expect(screen.getByText('No Zone Selected')).toBeInTheDocument();
      expect(screen.getByText('Select a zone from the sidebar to view sensor data')).toBeInTheDocument();
    });
  });
});
