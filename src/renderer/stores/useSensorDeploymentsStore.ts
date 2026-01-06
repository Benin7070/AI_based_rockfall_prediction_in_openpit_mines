import { create } from 'zustand';
import { SensorDeployment, ConnectionStatus } from '../../shared/types';

interface SensorDeploymentsState {
  deployments: SensorDeployment[];
  connectionStatuses: Map<string, ConnectionStatus>;
  loading: boolean;
  error: string | null;
}

interface SensorDeploymentsActions {
  setDeployments: (deployments: SensorDeployment[]) => void;
  addDeployment: (deployment: SensorDeployment) => void;
  updateDeployment: (deploymentId: string, updates: Partial<SensorDeployment>) => void;
  removeDeployment: (deploymentId: string) => void;
  updateConnectionStatus: (moduleId: string, status: ConnectionStatus) => void;
  getDeploymentsByZone: (zoneId: string) => SensorDeployment[];
  getDeploymentById: (deploymentId: string) => SensorDeployment | undefined;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

type SensorDeploymentsStore = SensorDeploymentsState & SensorDeploymentsActions;

const initialState: SensorDeploymentsState = {
  deployments: [],
  connectionStatuses: new Map(),
  loading: false,
  error: null,
};

export const useSensorDeploymentsStore = create<SensorDeploymentsStore>((set, get) => ({
  ...initialState,

  setDeployments: (deployments) => set({ deployments, error: null }),

  addDeployment: (deployment) =>
    set((state) => ({
      deployments: [...state.deployments, deployment],
      error: null,
    })),

  updateDeployment: (deploymentId, updates) =>
    set((state) => ({
      deployments: state.deployments.map((deployment) =>
        deployment.id === deploymentId ? { ...deployment, ...updates } : deployment
      ),
      error: null,
    })),

  removeDeployment: (deploymentId) =>
    set((state) => {
      const newStatuses = new Map(state.connectionStatuses);
      newStatuses.delete(deploymentId);
      return {
        deployments: state.deployments.filter((d) => d.id !== deploymentId),
        connectionStatuses: newStatuses,
        error: null,
      };
    }),

  updateConnectionStatus: (moduleId, status) =>
    set((state) => {
      const newStatuses = new Map(state.connectionStatuses);
      newStatuses.set(moduleId, status);
      return { connectionStatuses: newStatuses };
    }),

  getDeploymentsByZone: (zoneId) => {
    return get().deployments.filter((d) => d.zoneId === zoneId);
  },

  getDeploymentById: (deploymentId) => {
    return get().deployments.find((d) => d.id === deploymentId);
  },

  setLoading: (loading) => set({ loading }),

  setError: (error) => set({ error }),

  reset: () => set(initialState),
}));
