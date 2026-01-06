import React, { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';

interface RiskMapLegendProps {
  zoneCounts?: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    safe: number;
    total: number;
  };
  showCounts?: boolean;
}

// FoS-based risk level color mapping
const FOS_RISK_COLORS: Record<string, string> = {
  critical: '#1a1a1a',  // FoS < 1.0
  high: '#ef4444',      // FoS 1.0-1.5
  medium: '#f97316',    // FoS 1.5-2.0
  low: '#eab308',       // FoS 2.0-2.5
  safe: '#10b981',      // FoS > 2.5
};

// Risk level display info (4 levels)
const FOS_RISK_INFO = [
  { level: 'high', label: 'High Risk', fosRange: '< 1.5' },
  { level: 'medium', label: 'Medium Risk', fosRange: '1.5 - 2.0' },
  { level: 'low', label: 'Low Risk', fosRange: '2.0 - 2.5' },
  { level: 'safe', label: 'Safe', fosRange: '\u2265 2.5' },
];

/**
 * RiskMapLegend Component
 * 
 * Displays a legend for the Risk Map showing FoS ranges and risk levels.
 * Optionally shows zone counts for each risk level.
 */
export const RiskMapLegend: React.FC<RiskMapLegendProps> = ({
  zoneCounts,
  showCounts = true,
}) => {
  const map = useMap();
  
  useEffect(() => {
    const legend = new L.Control({ position: 'bottomleft' });
    
    legend.onAdd = () => {
      const div = L.DomUtil.create('div', 'risk-map-legend');
      div.style.zIndex = '1100';
      div.style.margin = '8px';
      div.style.background = 'rgba(255,255,255,0.96)';
      div.style.backdropFilter = 'saturate(180%) blur(4px)';
      div.style.padding = '14px';
      div.style.borderRadius = '12px';
      div.style.boxShadow = '0 6px 24px rgba(0,0,0,0.15)';
      div.style.border = '1px solid #e5e7eb';
      div.style.fontSize = '13px';
      div.style.minWidth = '220px';
      
      let html = `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
          <div style="font-weight:700;font-size:16px;color:#111827">Risk Legend</div>
          <div style="font-size:12px;color:#6b7280;padding:2px 8px;border:1px solid #e5e7eb;border-radius:9999px;background:#f9fafb">FoS</div>
        </div>`;
      html += '<div style="font-size:12px;color:#6b7280;margin-bottom:10px">Factor of Safety ranges</div>';
      
      FOS_RISK_INFO.forEach(({ level, label, fosRange }) => {
        const color = FOS_RISK_COLORS[level];
        const count = zoneCounts ? zoneCounts[level as keyof typeof zoneCounts] : 0;
        
        html += `
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;gap:8px">
            <div style="display:flex;align-items:center;flex:1;gap:8px">
              <div style="width:24px;height:18px;background:${color};border:1px solid #d1d5db;border-radius:4px;box-shadow:inset 0 0 0 1px rgba(255,255,255,0.15)"></div>
              <div style="display:flex;flex-direction:column;line-height:1.1">
                <span style="font-weight:600;font-size:12px;color:#111827">${label}</span>
                <span style="font-size:12px;color:#6b7280">FoS ${fosRange}</span>
              </div>
            </div>
            ${showCounts && zoneCounts ? `
              <span style="font-weight:700;color:#111827;font-size:12px;padding:2px 8px;border-radius:9999px;background:#f3f4f6;border:1px solid #e5e7eb;">${count}</span>
            ` : ''}
          </div>`;
      });
      
      // Add total count if available
      if (showCounts && zoneCounts && zoneCounts.total > 0) {
        html += `
          <div style="margin-top:10px;padding-top:10px;border-top:1px solid #e5e7eb;display:flex;align-items:center;justify-content:space-between">
            <span style="font-weight:600;color:#111827">Total Zones</span>
            <span style="font-weight:800;color:#111827;background:#eef2ff;border:1px solid #dbeafe;border-radius:8px;padding:2px 8px">${zoneCounts.total}</span>
          </div>`;
      }
      
      div.innerHTML = html;
      
      // Prevent map interactions when clicking on legend
      L.DomEvent.disableClickPropagation(div);
      L.DomEvent.disableScrollPropagation(div);
      
      return div;
    };
    
    legend.addTo(map);
    
    return () => {
      legend.remove();
    };
  }, [map, zoneCounts, showCounts]);
  
  return null;
};
