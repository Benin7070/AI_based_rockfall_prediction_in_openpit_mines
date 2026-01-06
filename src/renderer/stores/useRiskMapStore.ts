import { create } from 'zustand';
import { RiskMapData, FoSResult } from '../../shared/types';

interface RiskMapState {
  // Current risk map
  currentRiskMap: RiskMapData | null;
  allRiskMaps: RiskMapData[];
  
  // UI state
  selectedZoneId: string | null;
  selectedFoSResult: FoSResult | null;
  overlayOpacity: number;
  showBoundaries: boolean;
  showLabels: boolean;
  
  // Loading states
  loading: boolean;
  error: string | null;
  
  // Actions
  setCurrentRiskMap: (riskMap: RiskMapData | null) => void;
  setAllRiskMaps: (riskMaps: RiskMapData[]) => void;
  setSelectedZone: (zoneId: string | null, fosResult: FoSResult | null) => void;
  setOverlayOpacity: (opacity: number) => void;
  setShowBoundaries: (show: boolean) => void;
  setShowLabels: (show: boolean) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  
  // Zone editing actions
  updateZoneRisk: (zoneId: string, updates: { fosValue?: number; riskLevel?: string }) => void;
  bulkUpdateRisks: (strategy?: 'random' | 'center-weighted') => void;
  updateZoneGeometry: (zoneId: string, coordinates: [number, number][]) => void;
  adjustZonesByRisk: () => void;
  
  // Computed values
  getZoneCounts: () => {
    critical: number;
    high: number;
    medium: number;
    low: number;
    safe: number;
    total: number;
  };
}

export const useRiskMapStore = create<RiskMapState>((set, get) => ({
  // Initial state
  currentRiskMap: null,
  allRiskMaps: [],
  selectedZoneId: null,
  selectedFoSResult: null,
  overlayOpacity: 0.6,
  showBoundaries: true,
  showLabels: false,
  loading: false,
  error: null,
  
  // Actions
  setCurrentRiskMap: (riskMap) => set({ currentRiskMap: riskMap }),
  
  setAllRiskMaps: (riskMaps) => set({ allRiskMaps: riskMaps }),
  
  setSelectedZone: (zoneId, fosResult) => set({
    selectedZoneId: zoneId,
    selectedFoSResult: fosResult,
  }),
  
  setOverlayOpacity: (opacity) => set({ overlayOpacity: opacity }),
  
  setShowBoundaries: (show) => set({ showBoundaries: show }),
  
  setShowLabels: (show) => set({ showLabels: show }),
  
  setLoading: (loading) => set({ loading }),
  
  setError: (error) => set({ error }),

  // Update a single zone's FoS/risk
  updateZoneRisk: (zoneId, updates) => {
    const { currentRiskMap } = get();
    if (!currentRiskMap) return;

    const nextZones = (currentRiskMap as any).zones.map((z: any) => {
      if (z.id !== zoneId && z.fosResult?.zoneId !== zoneId) return z;
      const prevFoS = z.fosResult || {};
      const nextFoS = {
        ...prevFoS,
        fosValue: updates.fosValue ?? prevFoS.fosValue,
        riskLevel: updates.riskLevel ?? prevFoS.riskLevel,
        calculatedAt: new Date(),
      };
      return { ...z, fosResult: nextFoS, riskLevel: nextFoS.riskLevel };
    });

    set({
      currentRiskMap: {
        ...(currentRiskMap as any),
        zones: nextZones,
        updatedAt: new Date(),
      },
    });
  },

  // Bulk update all zones' FoS/risk with a strategy
  bulkUpdateRisks: (strategy = 'random') => {
    const { currentRiskMap } = get();
    if (!currentRiskMap) return;

    // Utility: derive risk level from FoS value
    const toRisk = (fos: number): string => {
      // 4-level mapping: high (FoS < 1.5), medium (FoS < 2.0), low (FoS < 2.5), safe (>= 2.5)
      if (fos < 1.5) return 'high';
      if (fos < 2.0) return 'medium';
      if (fos < 2.5) return 'low';
      return 'safe';
    };

    // For center-weighted, compute center of area
    const center = (currentRiskMap as any).mineArea?.centerPoint || { lat: 0, lng: 0 };

    const nextZones = (currentRiskMap as any).zones.map((z: any) => {
      let fosValue = z.fosResult?.fosValue ?? 1.5;
      if (strategy === 'random') {
        fosValue = Math.max(0.4, Math.min(3.2, (Math.random() * 2.8 + 0.4)));
      } else {
        // center-weighted: zones nearer center get lower FoS (higher risk)
        const coords: [number, number][] = Array.isArray(z.coordinates) ? z.coordinates : [];
        const centroid = coords.length
          ? coords.reduce((acc, [lat, lng]) => ({ lat: acc.lat + lat, lng: acc.lng + lng }), { lat: 0, lng: 0 })
          : { lat: 0, lng: 0 };
        if (coords.length) {
          centroid.lat /= coords.length;
          centroid.lng /= coords.length;
        }
        const dLat = centroid.lat - center.lat;
        const dLng = centroid.lng - center.lng;
        const dist = Math.sqrt(dLat * dLat + dLng * dLng);
        // Map distance [0..~0.05] to fos [0.8..2.8]
        const clamped = Math.max(0, Math.min(0.05, dist));
        fosValue = 2.8 - (clamped / 0.05) * 2.0; // closer => lower fos
      }

      const riskLevel = toRisk(fosValue);
      const nextFoS = {
        ...(z.fosResult || {}),
        fosValue,
        riskLevel,
        calculatedAt: new Date(),
      };
      return { ...z, fosResult: nextFoS, riskLevel };
    });

    set({
      currentRiskMap: {
        ...(currentRiskMap as any),
        zones: nextZones,
        updatedAt: new Date(),
      },
    });
  },

  // Update a single zone's geometry (polygon)
  updateZoneGeometry: (zoneId, coordinates) => {
    const { currentRiskMap } = get();
    if (!currentRiskMap) return;

    const nextZones = (currentRiskMap as any).zones.map((z: any) =>
      (z.id === zoneId || z.fosResult?.zoneId === zoneId)
        ? { ...z, coordinates }
        : z
    );

    set({
      currentRiskMap: {
        ...(currentRiskMap as any),
        zones: nextZones,
        updatedAt: new Date(),
      },
    });
  },

  // Scale polygons based on risk level (expand high-risk, shrink safe)
  adjustZonesByRisk: () => {
    const { currentRiskMap } = get();
    if (!currentRiskMap) return;

    const scalePoly = (coords: [number, number][], factor: number): [number, number][] => {
      if (!coords || coords.length === 0) return coords;
      // Compute centroid (simple average)
      const centroid = coords.reduce((acc, [lat, lng]) => ({ lat: acc.lat + lat, lng: acc.lng + lng }), { lat: 0, lng: 0 });
      centroid.lat /= coords.length;
      centroid.lng /= coords.length;
      // Scale each point around centroid
      return coords.map(([lat, lng]) => {
        const dLat = lat - centroid.lat;
        const dLng = lng - centroid.lng;
        return [centroid.lat + dLat * factor, centroid.lng + dLng * factor] as [number, number];
      });
    };

    const factorFor = (risk: string): number => {
      switch (risk) {
        case 'high': return 1.15;
        case 'medium': return 1.0;
        case 'low': return 0.9;
        case 'safe': return 0.8;
        case 'critical': return 1.15; // fallback map to high if encountered
        default: return 1.0;
      }
    };

    const nextZones = (currentRiskMap as any).zones.map((z: any) => {
      const risk = z.fosResult?.riskLevel || z.riskLevel || 'medium';
      const factor = factorFor(risk);
      const coords: [number, number][] = Array.isArray(z.coordinates) ? z.coordinates : [];
      const nextCoords = scalePoly(coords, factor);
      return { ...z, coordinates: nextCoords };
    });

    set({
      currentRiskMap: {
        ...(currentRiskMap as any),
        zones: nextZones,
        updatedAt: new Date(),
      },
    });
  },
  
  // Computed values
  getZoneCounts: () => {
    const { currentRiskMap } = get();
    
    if (!currentRiskMap || !currentRiskMap.zones) {
      return {
        critical: 0,
        high: 0,
        medium: 0,
        low: 0,
        safe: 0,
        total: 0,
      };
    }
    
    const counts = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      safe: 0,
      total: currentRiskMap.zones.length,
    };
    
    (currentRiskMap as any).zones.forEach((zone: any) => {
      const level: string | undefined = zone?.fosResult?.riskLevel || zone?.riskLevel;
      if (level && (level in counts)) {
        counts[level as keyof typeof counts]++;
      }
    });
    
    return counts;
  },
}));
