import { create } from 'zustand';
import { RockfallPrediction, Alert } from '../../shared/types';

interface PredictionsState {
  predictions: RockfallPrediction[];
  alerts: Alert[];
  unacknowledgedAlertCount: number;
  loading: boolean;
  error: string | null;
}

interface PredictionsActions {
  setPredictions: (predictions: RockfallPrediction[]) => void;
  addPrediction: (prediction: RockfallPrediction) => void;
  updatePrediction: (predictionId: string, updates: Partial<RockfallPrediction>) => void;
  removePrediction: (predictionId: string) => void;
  getPredictionsByZone: (zoneId: string) => RockfallPrediction[];
  getLatestPredictionForZone: (zoneId: string) => RockfallPrediction | undefined;
  
  setAlerts: (alerts: Alert[]) => void;
  addAlert: (alert: Alert) => void;
  acknowledgeAlert: (alertId: string) => void;
  removeAlert: (alertId: string) => void;
  getAlertsByZone: (zoneId: string) => Alert[];
  getUnacknowledgedAlerts: () => Alert[];
  
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

type PredictionsStore = PredictionsState & PredictionsActions;

const initialState: PredictionsState = {
  predictions: [],
  alerts: [],
  unacknowledgedAlertCount: 0,
  loading: false,
  error: null,
};

export const usePredictionsStore = create<PredictionsStore>((set, get) => ({
  ...initialState,

  setPredictions: (predictions) => set({ predictions, error: null }),

  addPrediction: (prediction) =>
    set((state) => ({
      predictions: [...state.predictions, prediction],
      error: null,
    })),

  updatePrediction: (predictionId, updates) =>
    set((state) => ({
      predictions: state.predictions.map((pred) =>
        pred.id === predictionId ? { ...pred, ...updates } : pred
      ),
      error: null,
    })),

  removePrediction: (predictionId) =>
    set((state) => ({
      predictions: state.predictions.filter((pred) => pred.id !== predictionId),
      error: null,
    })),

  getPredictionsByZone: (zoneId) => {
    return get().predictions.filter((pred) => pred.zoneId === zoneId);
  },

  getLatestPredictionForZone: (zoneId) => {
    const zonePredictions = get().predictions
      .filter((pred) => pred.zoneId === zoneId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return zonePredictions[0];
  },

  setAlerts: (alerts) =>
    set({
      alerts,
      unacknowledgedAlertCount: alerts.filter((a) => !a.acknowledged).length,
      error: null,
    }),

  addAlert: (alert) =>
    set((state) => ({
      alerts: [...state.alerts, alert],
      unacknowledgedAlertCount: alert.acknowledged
        ? state.unacknowledgedAlertCount
        : state.unacknowledgedAlertCount + 1,
      error: null,
    })),

  acknowledgeAlert: (alertId) =>
    set((state) => {
      const alert = state.alerts.find((a) => a.id === alertId);
      const wasUnacknowledged = alert && !alert.acknowledged;
      
      return {
        alerts: state.alerts.map((a) =>
          a.id === alertId ? { ...a, acknowledged: true } : a
        ),
        unacknowledgedAlertCount: wasUnacknowledged
          ? state.unacknowledgedAlertCount - 1
          : state.unacknowledgedAlertCount,
      };
    }),

  removeAlert: (alertId) =>
    set((state) => {
      const alert = state.alerts.find((a) => a.id === alertId);
      const wasUnacknowledged = alert && !alert.acknowledged;
      
      return {
        alerts: state.alerts.filter((a) => a.id !== alertId),
        unacknowledgedAlertCount: wasUnacknowledged
          ? state.unacknowledgedAlertCount - 1
          : state.unacknowledgedAlertCount,
        error: null,
      };
    }),

  getAlertsByZone: (zoneId) => {
    return get().alerts.filter((alert) => alert.zoneId === zoneId);
  },

  getUnacknowledgedAlerts: () => {
    return get().alerts.filter((alert) => !alert.acknowledged);
  },

  setLoading: (loading) => set({ loading }),

  setError: (error) => set({ error }),

  reset: () => set(initialState),
}));
