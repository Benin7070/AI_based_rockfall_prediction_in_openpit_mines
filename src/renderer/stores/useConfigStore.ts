import { create } from 'zustand';

interface MineConfig {
  name: string;
  mapCenter: [number, number];
}

interface HardwareConfig {
  pollingIntervals: {
    environmental: number;
    radar: number;
  };
  connectionTimeout: number;
  maxRetries: number;
}

interface MLConfig {
  simulationMode: boolean;
  modelEndpoint: string;
  confidenceThreshold: number;
}

interface AlertsConfig {
  enableSound: boolean;
  enableNotifications: boolean;
  criticalThresholds: {
    vibration: number;
    deformation: number;
    timeToEvent: number;
  };
}

interface DatabaseConfig {
  path: string;
  backupInterval: number;
}

interface SystemConfig {
  mine: MineConfig;
  hardware: HardwareConfig;
  ml: MLConfig;
  alerts: AlertsConfig;
  database: DatabaseConfig;
}

interface ConfigState {
  config: SystemConfig;
  loading: boolean;
  error: string | null;
  isDirty: boolean; // Track if config has unsaved changes
}

interface ConfigActions {
  setConfig: (config: SystemConfig) => void;
  updateMineConfig: (updates: Partial<MineConfig>) => void;
  updateHardwareConfig: (updates: Partial<HardwareConfig>) => void;
  updateMLConfig: (updates: Partial<MLConfig>) => void;
  updateAlertsConfig: (updates: Partial<AlertsConfig>) => void;
  updateDatabaseConfig: (updates: Partial<DatabaseConfig>) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  markClean: () => void;
  reset: () => void;
}

type ConfigStore = ConfigState & ConfigActions;

const defaultConfig: SystemConfig = {
  mine: {
    name: 'Bingham Canyon Mine',
    mapCenter: [40.5233, -112.1508],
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
    backupInterval: 86400000, // 24 hours in milliseconds
  },
};

const initialState: ConfigState = {
  config: defaultConfig,
  loading: false,
  error: null,
  isDirty: false,
};

export const useConfigStore = create<ConfigStore>((set) => ({
  ...initialState,

  setConfig: (config) => set({ config, error: null, isDirty: false }),

  updateMineConfig: (updates) =>
    set((state) => ({
      config: {
        ...state.config,
        mine: { ...state.config.mine, ...updates },
      },
      isDirty: true,
    })),

  updateHardwareConfig: (updates) =>
    set((state) => ({
      config: {
        ...state.config,
        hardware: { ...state.config.hardware, ...updates },
      },
      isDirty: true,
    })),

  updateMLConfig: (updates) =>
    set((state) => ({
      config: {
        ...state.config,
        ml: { ...state.config.ml, ...updates },
      },
      isDirty: true,
    })),

  updateAlertsConfig: (updates) =>
    set((state) => ({
      config: {
        ...state.config,
        alerts: { ...state.config.alerts, ...updates },
      },
      isDirty: true,
    })),

  updateDatabaseConfig: (updates) =>
    set((state) => ({
      config: {
        ...state.config,
        database: { ...state.config.database, ...updates },
      },
      isDirty: true,
    })),

  setLoading: (loading) => set({ loading }),

  setError: (error) => set({ error }),

  markClean: () => set({ isDirty: false }),

  reset: () => set(initialState),
}));
