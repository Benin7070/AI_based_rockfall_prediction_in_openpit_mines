import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Polygon, Marker, Popup, useMap, LayersControl } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Zone, SensorDeployment, RiskLevel } from '../../shared/types';

// Fix for default marker icons - use CDN URLs
const iconUrl = 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png';
const iconShadowUrl = 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
  iconUrl: iconUrl,
  shadowUrl: iconShadowUrl,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

interface MineMapProps {
  zones: Zone[];
  selectedZone: string | null;
  onZoneSelect: (zoneId: string) => void;
  deployedSensors: SensorDeployment[];
}

// Risk level color mapping
const RISK_COLORS: Record<RiskLevel, string> = {
  safe: '#10b981', // green
  low: '#eab308', // yellow
  medium: '#f97316', // orange
  high: '#ef4444', // red
  'very-high': '#ef4444', // normalized to high (red)
  critical: '#ef4444', // normalized to high (red)
};

// Risk level display names
const RISK_LABELS: Record<RiskLevel, string> = {
  safe: 'Safe',
  low: 'Low Risk',
  medium: 'Medium Risk',
  high: 'High Risk',
  'very-high': 'Very High Risk',
  critical: 'Critical',
};

// Custom sensor marker icons
const createSensorIcon = (type: 'environmental' | 'radar', status: string) => {
  const color = status === 'active' ? '#3b82f6' : status === 'error' ? '#ef4444' : '#9ca3af';
  const symbol = type === 'environmental' ? '🌡️' : '📡';
  
  return L.divIcon({
    html: `<div style="background-color: ${color}; width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3); font-size: 16px;">${symbol}</div>`,
    className: 'custom-sensor-marker',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
};

// Legend component
const MapLegend: React.FC = () => {
  const map = useMap();
  
  useEffect(() => {
    const legend = new L.Control({ position: 'topleft' });
    
    legend.onAdd = () => {
      const div = L.DomUtil.create('div', 'map-legend');
      div.style.zIndex = '1100';
      div.style.margin = '8px';
      div.style.backgroundColor = 'white';
      div.style.padding = '10px';
      div.style.borderRadius = '8px';
      div.style.boxShadow = '0 2px 8px rgba(0,0,0,0.15)';
      div.style.fontSize = '13px';
      div.style.color = '#111827';
      
      let html = '<div style="font-weight:700;margin-bottom:8px;font-size:14px;color:#111827">Risk Levels</div>';
      const levels: Array<Exclude<RiskLevel, 'very-high' | 'critical'>> = ['high', 'medium', 'low', 'safe'];
      levels.forEach((level) => {
        const color = RISK_COLORS[level as RiskLevel];
        html += `
          <div style="display: flex; align-items: center; margin-bottom: 6px;">
            <div style="width: 20px; height: 20px; background-color: ${color}; border: 1px solid #ccc; margin-right: 8px; opacity: 0.6;"></div>
            <span style="font-size:13px;color:#111827">${RISK_LABELS[level as RiskLevel]}</span>
          </div>
        `;
      });
      
      html += '<div style="margin-top: 12px; padding-top: 8px; border-top: 1px solid #e5e7eb; font-weight: bold;">Sensors</div>';
      html += `
        <div style="display: flex; align-items: center; margin-bottom: 4px; margin-top: 4px;">
          <div style="width: 20px; height: 20px; margin-right: 8px; text-align: center;">🌡️</div>
          <span>Environmental</span>
        </div>
        <div style="display: flex; align-items: center;">
          <div style="width: 20px; height: 20px; margin-right: 8px; text-align: center;">📡</div>
          <span>Radar</span>
        </div>
      `;
      
      div.innerHTML = html;
      return div;
    };
    
    legend.addTo(map);
    
    return () => {
      legend.remove();
    };
  }, [map]);
  
  return null;
};

// Component to handle map view updates when zone is selected
const MapViewController: React.FC<{ selectedZone: Zone | null }> = ({ selectedZone }) => {
  const map = useMap();
  
  useEffect(() => {
    if (selectedZone && selectedZone.coordinates.length > 0) {
      // Calculate bounds of the selected zone
      const bounds = L.latLngBounds(selectedZone.coordinates as [number, number][]);
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
    }
  }, [selectedZone, map]);
  
  return null;
};

export const MineMap: React.FC<MineMapProps> = ({
  zones,
  selectedZone,
  onZoneSelect,
  deployedSensors,
}) => {
  // Bingham Canyon Mine coordinates
  const MINE_CENTER: [number, number] = [40.5233, -112.1508];
  const DEFAULT_ZOOM = 14;
  
  const selectedZoneData = zones.find(z => z.id === selectedZone) || null;
  
  return (
    <div className="relative w-full h-full">
      <MapContainer
        center={MINE_CENTER}
        zoom={DEFAULT_ZOOM}
        style={{ height: '100%', width: '100%' }}
        zoomControl={true}
      >
        {/* Base layers with toggle */}
        <LayersControl position="topright">
          <LayersControl.BaseLayer checked name="Streets (OSM)">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
          </LayersControl.BaseLayer>
          <LayersControl.BaseLayer name="Satellite (Esri)">
            <TileLayer
              attribution='Tiles &copy; <a href="https://www.esri.com/">Esri</a> — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community'
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            />
          </LayersControl.BaseLayer>
        </LayersControl>
        
        {/* Render zone polygons */}
        {zones.map((zone) => {
          const isSelected = zone.id === selectedZone;
          const effectiveLevel: RiskLevel = (zone.riskLevel === 'very-high' || (zone.riskLevel as any) === 'critical') ? 'high' : zone.riskLevel;
          const color = RISK_COLORS[effectiveLevel];
          
          return (
            <Polygon
              key={zone.id}
              positions={zone.coordinates as [number, number][]}
              pathOptions={{
                color: color,
                fillColor: color,
                fillOpacity: isSelected ? 0.5 : 0.3,
                weight: isSelected ? 3 : 2,
                opacity: 0.8,
              }}
              eventHandlers={{
                click: () => onZoneSelect(zone.id),
                mouseover: (e) => {
                  const layer = e.target;
                  layer.setStyle({
                    fillOpacity: 0.5,
                    weight: 3,
                  });
                },
                mouseout: (e) => {
                  const layer = e.target;
                  if (zone.id !== selectedZone) {
                    layer.setStyle({
                      fillOpacity: 0.3,
                      weight: 2,
                    });
                  }
                },
              }}
            >
              <Popup>
                <div className="p-2">
                  <h3 className="font-bold text-lg mb-2">{zone.name}</h3>
                  <div className="space-y-1 text-sm">
                    <div className="flex items-center">
                      <span className="font-semibold mr-2">Risk Level:</span>
                      <span
                        className="px-2 py-1 rounded text-white text-xs"
                        style={{ backgroundColor: color }}
                      >
                        {RISK_LABELS[zone.riskLevel]}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold">Risk Score:</span> {zone.riskScore?.toFixed(1) ?? 'N/A'}
                    </div>
                    <div>
                      <span className="font-semibold">Deployed Sensors:</span> {zone.deployedSensors?.length ?? 0}
                    </div>
                    <div className="text-xs text-gray-500 mt-2">
                      Last Updated: {zone.lastUpdated ? new Date(zone.lastUpdated).toLocaleString() : 'N/A'}
                    </div>
                  </div>
                </div>
              </Popup>
            </Polygon>
          );
        })}
        
        {/* Render sensor deployment markers */}
        {deployedSensors.map((sensor) => {
          // Find the zone this sensor is deployed in
          const zone = zones.find(z => z.id === sensor.zoneId);
          if (!zone || zone.coordinates.length === 0) return null;
          
          // Calculate center of zone for marker placement
          const coords: [number, number][] = Array.isArray((zone.coordinates as any)[0])
            ? (zone.coordinates as [number, number][]) : [zone.coordinates as [number, number]];
          const lats = coords.map(coord => coord[0]);
          const lngs = coords.map(coord => coord[1]);
          const centerLat = lats.reduce((a, b) => a + b, 0) / lats.length;
          const centerLng = lngs.reduce((a, b) => a + b, 0) / lngs.length;
          
          // Add slight offset for multiple sensors in same zone
          const sensorIndex = Math.max(0, (zone.deployedSensors?.indexOf(sensor.id) ?? 0));
          const offset = sensorIndex * 0.001;
          
          return (
            <Marker
              key={sensor.id}
              position={[centerLat + offset, centerLng + offset]}
              icon={createSensorIcon(sensor.moduleType, sensor.status)}
            >
              <Popup>
                <div className="p-2">
                  <h4 className="font-bold mb-2">
                    {sensor.moduleType === 'environmental' ? 'Environmental Sensor' : 'Radar Module'}
                  </h4>
                  <div className="space-y-1 text-sm">
                    <div>
                      <span className="font-semibold">Zone:</span> {zone.name}
                    </div>
                    <div>
                      <span className="font-semibold">IP Address:</span> {sensor.ipAddress}
                    </div>
                    <div>
                      <span className="font-semibold">Status:</span>{' '}
                      <span
                        className={`px-2 py-1 rounded text-white text-xs ${
                          sensor.status === 'active'
                            ? 'bg-green-500'
                            : sensor.status === 'error'
                            ? 'bg-red-500'
                            : 'bg-gray-500'
                        }`}
                      >
                        {sensor.status.toUpperCase()}
                      </span>
                    </div>
                    <div className="text-xs text-gray-500 mt-2">
                      Deployed: {new Date(sensor.deployedAt).toLocaleString()}
                    </div>
                    <div className="text-xs text-gray-500">
                      Last Seen: {new Date(sensor.lastSeen).toLocaleString()}
                    </div>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
        
        {/* Add legend */}
        <MapLegend />
        
        {/* Handle view updates for selected zone */}
        <MapViewController selectedZone={selectedZoneData} />
      </MapContainer>
    </div>
  );
};
