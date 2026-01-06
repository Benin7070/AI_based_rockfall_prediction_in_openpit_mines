import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Polygon, Popup, useMap } from 'react-leaflet';
import { RiskMapData, FoSResult } from '../../shared/types';
import { useRiskMapStore } from '../stores/useRiskMapStore';

interface RiskMapOverlayProps {
  riskMapId: string | null;
  opacity?: number;
  showBoundaries?: boolean;
  showLabels?: boolean;
  onZoneClick?: (zoneId: string, fosResult: FoSResult) => void;
  maxZonesVisible?: number; // Limit zones rendered at low zoom levels
  suppressHover?: boolean; // externally suppress hover behavior (e.g., when hovering radar overlay)
  enableHoverToDetail?: boolean; // whether hover should update side panel
}

// FoS-based risk level color mapping
const FOS_RISK_COLORS: Record<string, string> = {
  critical: '#1a1a1a',  // FoS < 1.0 - Dark gray/black
  high: '#ef4444',      // FoS 1.0-1.5 - Red
  medium: '#f97316',    // FoS 1.5-2.0 - Orange
  low: '#eab308',       // FoS 2.0-2.5 - Yellow
  safe: '#10b981',      // FoS > 2.5 - Green
};

// Risk level display names
const FOS_RISK_LABELS: Record<string, string> = {
  critical: 'Critical',
  high: 'High Risk',
  medium: 'Medium Risk',
  low: 'Low Risk',
  safe: 'Safe',
};

/**
 * RiskMapOverlay Component
 * 
 * Displays Factor of Safety (FoS) based risk zones on the map.
 * Integrates with Leaflet map and renders zone polygons with color coding.
 * 
 * Performance Optimizations:
 * - Memoized zone filtering and sorting
 * - Zoom-dependent rendering
 * - Lazy popup rendering
 * - Callback memoization
 */
export const RiskMapOverlay: React.FC<RiskMapOverlayProps> = ({
  riskMapId,
  opacity = 0.6,
  showBoundaries = true,
  onZoneClick,
  maxZonesVisible = 1000,
  suppressHover = false,
  enableHoverToDetail = true,
}) => {
  const map = useMap();
  const { currentRiskMap } = useRiskMapStore();
  const [riskMapData, setRiskMapData] = useState<RiskMapData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hoveredZone, setHoveredZone] = useState<string | null>(null);
  const [lockedZone, setLockedZone] = useState<string | null>(null);

  // Fit map to mine bounding box when data loads
  useEffect(() => {
    const bbox = (riskMapData as any)?.mineArea?.boundingBox;
    if (bbox) {
      const southWest: [number, number] = [bbox.south, bbox.west];
      const northEast: [number, number] = [bbox.north, bbox.east];
      try {
        map.fitBounds([southWest, northEast], { padding: [20, 20] });
      } catch (e) {
        // ignore
      }
    }
  }, [riskMapData, map]);

  // Load risk map data
  useEffect(() => {
    // First check if we have data in the store (browser mode)
    if (currentRiskMap) {
      console.log('Using risk map from store:', currentRiskMap);
      setRiskMapData(currentRiskMap);
      setLoading(false);
      return;
    }

    // If not in store and no riskMapId, clear data
    if (!riskMapId) {
      setRiskMapData(null);
      return;
    }

    // Try to load from Electron API if available
    const loadRiskMap = async () => {
      setLoading(true);
      setError(null);
      
      try {
        if (!window.electronAPI?.riskMap) {
          // In browser mode, we should have data in store
          console.log('No Electron API available, using store data');
          return;
        }
        
        const result = await window.electronAPI.riskMap.get(riskMapId);
        
        if (result.success && result.data) {
          setRiskMapData(result.data);
        } else {
          setError(result.error || 'Failed to load risk map');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    };

    loadRiskMap();
  }, [riskMapId, currentRiskMap]);

  // Memoize zones to render. Show all by default to ensure full coverage.
  const visibleZones = useMemo(() => {
    if (!riskMapData?.zones) return [];
    const zones = riskMapData.zones as any[];
    return zones.slice(0, maxZonesVisible);
  }, [riskMapData, maxZonesVisible]);

  // Memoize event handlers
  const handleZoneClick = useCallback((zoneId: string, fosResult: FoSResult, e?: any) => {
    // Lock selection and update side panel
    try {
      useRiskMapStore.getState().setSelectedZone(zoneId, fosResult);
      setLockedZone(zoneId);
    } catch {}
    // Open popup at clicked location
    try {
      const layer = e?.target;
      if (layer && typeof layer.openPopup === 'function' && e?.latlng) {
        layer.openPopup(e.latlng);
        if (typeof layer.bringToFront === 'function') layer.bringToFront();
      }
    } catch {}
    if (onZoneClick) {
      onZoneClick(zoneId, fosResult);
    }
  }, [onZoneClick]);

  const handleMouseOver = useCallback((zoneId: string, fosResult: FoSResult, e: any) => {
    if (suppressHover) return;
    setHoveredZone(zoneId);
    const layer = e.target;
    layer.setStyle({
      fillOpacity: Math.min(opacity + 0.2, 1),
      weight: showBoundaries ? 3 : 0,
    });
    // Update side panel on hover unless a different zone is locked
    try {
      if (enableHoverToDetail && (!lockedZone || lockedZone === zoneId)) {
        useRiskMapStore.getState().setSelectedZone(zoneId, fosResult);
      }
    } catch {}
    try {
      if (typeof layer.openPopup === 'function') {
        layer.openPopup(e.latlng);
      }
      if (typeof layer.bringToFront === 'function') {
        layer.bringToFront();
      }
    } catch {}
  }, [opacity, showBoundaries, lockedZone, suppressHover, enableHoverToDetail]);

  const handleMouseOut = useCallback((zoneId: string, e: any) => {
    if (suppressHover) return;
    setHoveredZone(null);
    const layer = e.target;
    layer.setStyle({
      fillOpacity: opacity,
      weight: showBoundaries ? 2 : 0,
    });
    // If not locked (or hovering a non-locked zone), clear side panel on mouse out
    try {
      if (enableHoverToDetail && (!lockedZone || lockedZone !== zoneId)) {
        useRiskMapStore.getState().setSelectedZone(null, null);
      }
    } catch {}
    try {
      if (typeof layer.closePopup === 'function') {
        layer.closePopup();
      }
    } catch {}
  }, [opacity, showBoundaries, lockedZone, suppressHover, enableHoverToDetail]);

  // Don't render anything if no risk map data
  if (!riskMapData) {
    return null;
  }

  if (loading) {
    return null; // Could add a loading indicator
  }

  if (error) {
    console.error('Risk map overlay error:', error);
    return null;
  }

  return (
    <>
      {visibleZones.map((zone: any) => {
        // Get the FoS result for this zone
        const fosResult = zone.fosResult;
        
        if (!zone.coordinates || zone.coordinates.length === 0 || !fosResult) {
          return null;
        }

        const zoneId = zone.id || fosResult.zoneId;
        const isHovered = hoveredZone === zoneId;
        const effectiveLevel = (fosResult.riskLevel === 'critical' || fosResult.riskLevel === 'very-high')
          ? 'high' : fosResult.riskLevel;
        const color = FOS_RISK_COLORS[effectiveLevel] || '#9ca3af';

        // Resolve crack probability from various possible sources
        const crackProb: number | null =
          typeof fosResult?.topologicalFeatures?.crackProbability === 'number'
            ? fosResult.topologicalFeatures.crackProbability
            : typeof fosResult?.factors?.crack_probability === 'number'
              ? fosResult.factors.crack_probability
              : typeof fosResult?.crackProbability === 'number'
                ? fosResult.crackProbability
                : null;
        
        return (
          <Polygon
            key={zoneId}
            positions={zone.coordinates as [number, number][]}
            pathOptions={{
              color: showBoundaries ? color : 'transparent',
              fillColor: color,
              fillOpacity: isHovered ? Math.min(opacity + 0.2, 1) : opacity,
              weight: showBoundaries ? (isHovered ? 3 : 2) : 0,
              opacity: showBoundaries ? 0.8 : 0,
            }}
            eventHandlers={{
              click: (e) => handleZoneClick(zoneId, fosResult, e),
              mouseover: (e) => handleMouseOver(zoneId, fosResult, e),
              mouseout: (e) => handleMouseOut(zoneId, e),
            }}
          >
            <Popup>
              <div className="p-3 min-w-[260px]">
                <div className="flex items-center justify-between mb-2">
                  <div className="font-bold text-base">Zone {zoneId}</div>
                  <span
                    className="px-2 py-0.5 rounded-full text-white text-xs font-semibold"
                    style={{ backgroundColor: color }}
                  >
                    {FOS_RISK_LABELS[effectiveLevel] || effectiveLevel}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-y-2 text-sm">
                  <div className="text-gray-500">Factor of Safety</div>
                  <div className="text-right font-semibold">{fosResult.fosValue?.toFixed(2) ?? 'N/A'}</div>

                  <div className="text-gray-500">Calculated</div>
                  <div className="text-right">{new Date(fosResult.calculatedAt).toLocaleString()}</div>

                  <div className="text-gray-500">Model</div>
                  <div className="text-right">{fosResult.modelVersion}</div>
                </div>

                {fosResult.topologicalFeatures && (
                  <div className="mt-3 pt-2 border-t border-gray-200">
                    <div className="font-semibold mb-1 text-sm">Topological features</div>
                    <div className="grid grid-cols-2 gap-y-1 text-sm text-gray-600">
                      <div>Slope</div><div className="text-right">{fosResult.topologicalFeatures.slopeAngle?.toFixed(1) ?? 'N/A'}°</div>
                      <div>Height</div><div className="text-right">{fosResult.topologicalFeatures.slopeHeight?.toFixed(1) ?? 'N/A'} m</div>
                      <div>Crack Probability</div>
                      <div className="text-right">
                        {typeof crackProb === 'number' ? `${(crackProb * 100).toFixed(1)}%` : 'N/A'}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </Popup>
          </Polygon>
        );
      })}
    </>
  );
};
