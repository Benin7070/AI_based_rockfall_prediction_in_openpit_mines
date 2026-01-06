import { create } from 'zustand';
import { Zone } from '../../shared/types';

interface ZonesState {
  zones: Zone[];
  selectedZoneId: string | null;
  loading: boolean;
  error: string | null;
}

interface ZonesActions {
  setZones: (zones: Zone[]) => void;
  addZone: (zone: Zone) => void;
  updateZone: (zoneId: string, updates: Partial<Zone>) => void;
  removeZone: (zoneId: string) => void;
  selectZone: (zoneId: string | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

type ZonesStore = ZonesState & ZonesActions;

const initialState: ZonesState = {
  zones: [],
  selectedZoneId: null,
  loading: false,
  error: null,
};

export const useZonesStore = create<ZonesStore>((set) => ({
  ...initialState,

  setZones: (zones) => set({ zones, error: null }),

  addZone: (zone) =>
    set((state) => ({
      zones: [...state.zones, zone],
      error: null,
    })),

  updateZone: (zoneId, updates) =>
    set((state) => ({
      zones: state.zones.map((zone) =>
        zone.id === zoneId ? { ...zone, ...updates } : zone
      ),
      error: null,
    })),

  removeZone: (zoneId) =>
    set((state) => ({
      zones: state.zones.filter((zone) => zone.id !== zoneId),
      selectedZoneId: state.selectedZoneId === zoneId ? null : state.selectedZoneId,
      error: null,
    })),

  selectZone: (zoneId) => set({ selectedZoneId: zoneId }),

  setLoading: (loading) => set({ loading }),

  setError: (error) => set({ error }),

  reset: () => set(initialState),
}));
