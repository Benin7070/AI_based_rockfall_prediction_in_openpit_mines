import { create } from 'zustand';
import { EnvironmentalData, RadarData } from '../../shared/types';

interface SensorDataState {
  environmentalData: Map<string, EnvironmentalData>; // moduleId -> latest data
  radarData: Map<string, RadarData>; // moduleId -> latest data
  historicalEnvironmental: Map<string, EnvironmentalData[]>; // moduleId -> history (limited)
  historicalRadar: Map<string, RadarData[]>; // moduleId -> history (limited)
  maxHistorySize: number;
}

interface SensorDataActions {
  updateEnvironmentalData: (moduleId: string, data: EnvironmentalData) => void;
  updateRadarData: (moduleId: string, data: RadarData) => void;
  getLatestEnvironmentalData: (moduleId: string) => EnvironmentalData | undefined;
  getLatestRadarData: (moduleId: string) => RadarData | undefined;
  getEnvironmentalHistory: (moduleId: string) => EnvironmentalData[];
  getRadarHistory: (moduleId: string) => RadarData[];
  clearModuleData: (moduleId: string) => void;
  setMaxHistorySize: (size: number) => void;
  reset: () => void;
}

type SensorDataStore = SensorDataState & SensorDataActions;

const initialState: SensorDataState = {
  environmentalData: new Map(),
  radarData: new Map(),
  historicalEnvironmental: new Map(),
  historicalRadar: new Map(),
  maxHistorySize: 100, // Keep last 100 readings per module
};

export const useSensorDataStore = create<SensorDataStore>((set, get) => ({
  ...initialState,

  updateEnvironmentalData: (moduleId, data) =>
    set((state) => {
      const newEnvData = new Map(state.environmentalData);
      newEnvData.set(moduleId, data);

      const newHistorical = new Map(state.historicalEnvironmental);
      const history = newHistorical.get(moduleId) || [];
      const updatedHistory = [...history, data].slice(-state.maxHistorySize);
      newHistorical.set(moduleId, updatedHistory);

      return {
        environmentalData: newEnvData,
        historicalEnvironmental: newHistorical,
      };
    }),

  updateRadarData: (moduleId, data) =>
    set((state) => {
      const newRadarData = new Map(state.radarData);
      newRadarData.set(moduleId, data);

      const newHistorical = new Map(state.historicalRadar);
      const history = newHistorical.get(moduleId) || [];
      const updatedHistory = [...history, data].slice(-state.maxHistorySize);
      newHistorical.set(moduleId, updatedHistory);

      return {
        radarData: newRadarData,
        historicalRadar: newHistorical,
      };
    }),

  getLatestEnvironmentalData: (moduleId) => {
    return get().environmentalData.get(moduleId);
  },

  getLatestRadarData: (moduleId) => {
    return get().radarData.get(moduleId);
  },

  getEnvironmentalHistory: (moduleId) => {
    return get().historicalEnvironmental.get(moduleId) || [];
  },

  getRadarHistory: (moduleId) => {
    return get().historicalRadar.get(moduleId) || [];
  },

  clearModuleData: (moduleId) =>
    set((state) => {
      const newEnvData = new Map(state.environmentalData);
      const newRadarData = new Map(state.radarData);
      const newHistEnv = new Map(state.historicalEnvironmental);
      const newHistRadar = new Map(state.historicalRadar);

      newEnvData.delete(moduleId);
      newRadarData.delete(moduleId);
      newHistEnv.delete(moduleId);
      newHistRadar.delete(moduleId);

      return {
        environmentalData: newEnvData,
        radarData: newRadarData,
        historicalEnvironmental: newHistEnv,
        historicalRadar: newHistRadar,
      };
    }),

  setMaxHistorySize: (size) => set({ maxHistorySize: size }),

  reset: () => set(initialState),
}));
