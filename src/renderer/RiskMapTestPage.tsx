import { useState, useEffect, useRef } from "react";
import { MapContainer, TileLayer, Circle, CircleMarker, Popup, Pane, LayersControl } from "react-leaflet";
import {
  RiskMapOverlay,
  RiskMapLegend,
  RiskMapConfigDialog,
  ZoneDetailPanel,
} from "./components";
import { useRiskMapStore } from "./stores/useRiskMapStore";
import { useZonesStore } from "./stores/useZonesStore";
import { usePredictionsStore } from "./stores/usePredictionsStore";
import "leaflet/dist/leaflet.css";

// Browser-compatible SMS helper
async function sendBrowserSMS(to: string | undefined, body: string) {
  try {
    const API_BASE = "http://localhost:3001";
    
    console.log("🔄 Sending SMS via browser API...", { to: to || "default", bodyLength: body.length });

    const response = await fetch(`${API_BASE}/api/notifications/sms`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ to, body }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("❌ SMS API response not OK:", response.status, errorText);
      return { 
        success: false, 
        error: `API Error ${response.status}: ${errorText}` 
      };
    }

    const result = await response.json();

    if (result.success) {
      console.log("✅ Browser SMS sent successfully:", result);
      return { success: true, sid: result.sid, to: result.to };
    } else {
      console.error("❌ Browser SMS failed:", result.error);
      return { success: false, error: result.error };
    }
  } catch (error) {
    console.error("❌ Browser SMS request failed:", error);
    
    // Provide more specific error messages
    if (error instanceof TypeError && error.message.includes("fetch")) {
      return { 
        success: false, 
        error: "Cannot connect to SMS API server. Make sure it's running on http://localhost:3001" 
      };
    }
    
    return { success: false, error: (error as Error).message };
  }
}

// Browser-compatible push notification helper
async function sendBrowserPushNotification(
  title: string,
  body: string,
  options?: { icon?: string; urgent?: boolean }
) {
  try {
    // Check if notifications are supported
    if (!("Notification" in window)) {
      console.log("Browser notifications not supported");
      return { success: false, error: "Notifications not supported" };
    }

    // Request permission if not already granted
    let permission = Notification.permission;
    if (permission === "default") {
      permission = await Notification.requestPermission();
    }

    if (permission !== "granted") {
      console.log("Notification permission denied");
      return { success: false, error: "Permission denied" };
    }

    // Create and show notification
    const notification = new Notification(title, {
      body,
      icon: options?.icon || undefined, // Don't use favicon if it doesn't exist
      tag: "rockfall-alert-" + Date.now(), // Unique tag to prevent replacement
      requireInteraction: options?.urgent || true, // Always require interaction for alerts
      silent: false
    });

    // Handle notification events
    notification.onshow = () => {
      console.log("✅ Notification displayed successfully");
    };
    
    notification.onerror = (error) => {
      console.error("❌ Notification error:", error);
    };

    notification.onclick = () => {
      console.log("🔔 Notification clicked");
      window.focus();
      notification.close();
    };

    notification.onclose = () => {
      console.log("🔔 Notification closed");
    };

    // Auto-close after 15 seconds for non-urgent notifications
    if (!options?.urgent) {
      setTimeout(() => {
        console.log("⏰ Auto-closing notification");
        notification.close();
      }, 15000);
    }

    console.log("🔔 Browser push notification created and shown:", { title, body });
    return { success: true, message: "Push notification sent" };
  } catch (error) {
    console.error("Failed to send browser push notification:", error);
    return { success: false, error: (error as Error).message };
  }
}

// Mock risk map generation for browser mode
function generateMockRiskMapFromFiles(
  demFile: File | null,
  droneFile: File | null,
  options: any
) {
  console.log("Generating mock risk map from files:", {
    dem: demFile?.name,
    drone: droneFile?.name,
    options,
  });

  // Generate a grid of zones around Bingham Canyon Mine
  const centerLat = 40.5236;
  const centerLon = -112.15;
  const gridSize = 28; // 28x28 = 784 zones
  const cellSizeDeg = 0.001; // Approximate cell size in degrees

  const zones = [];
  let zoneId = 1;

  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize; col++) {
      const lat = centerLat + (row - gridSize / 2) * cellSizeDeg;
      const lon = centerLon + (col - gridSize / 2) * cellSizeDeg;

      // Create zone polygon (small square)
      const halfCell = cellSizeDeg / 2;
      const coordinates = [
        [lat - halfCell, lon - halfCell],
        [lat - halfCell, lon + halfCell],
        [lat + halfCell, lon + halfCell],
        [lat + halfCell, lon - halfCell],
        [lat - halfCell, lon - halfCell],
      ];

      // Base FoS influenced by distance from center and input parameters
      let fosValue = 1.5 + Math.random() * 1.5; // Base range 1.5-3.0

      // Adjust based on geotechnical parameters
      fosValue *= options.cohesion_kPa / 25.0; // Cohesion effect
      fosValue *= options.friction_angle_deg / 32.0; // Friction angle effect
      fosValue *= 1 - options.pore_pressure_ratio * 0.3; // Pore pressure effect

      // Add some spatial variation
      fosValue += Math.sin(row * 0.5) * Math.cos(col * 0.5) * 0.3;

      // Ensure realistic range
      fosValue = Math.max(0.5, Math.min(4.0, fosValue));

      // Determine risk level
      let riskLevel: string;
      if (fosValue < 1.0) riskLevel = "critical";
      else if (fosValue < 1.5) riskLevel = "high";
      else if (fosValue < 2.0) riskLevel = "medium";
      else if (fosValue < 2.5) riskLevel = "low";
      else riskLevel = "safe";

      zones.push({
        id: `zone_${zoneId}`,
        coordinates,
        riskLevel,
        fosResult: {
          fosValue: parseFloat(fosValue.toFixed(3)),
          riskLevel,
          confidence: 0.85 + Math.random() * 0.1,
          factors: {
            slope_angle_deg: 15 + Math.random() * 30,
            slope_height_m: 5 + Math.random() * 20,
            crack_probability: Math.random() * 0.5,
            unit_weight_kN_m3: options.unit_weight_kN_m3,
            cohesion_kPa: options.cohesion_kPa,
            friction_angle_deg: options.friction_angle_deg,
            pore_pressure_ratio: options.pore_pressure_ratio,
          },
        },
      });

      zoneId++;
    }
  }

  return {
    zones,
    mineArea: {
      center: [centerLat, centerLon],
      boundingBox: {
        north: centerLat + (gridSize * cellSizeDeg) / 2,
        south: centerLat - (gridSize * cellSizeDeg) / 2,
        east: centerLon + (gridSize * cellSizeDeg) / 2,
        west: centerLon - (gridSize * cellSizeDeg) / 2,
      },
    },
    metadata: {
      generatedAt: new Date().toISOString(),
      source: "browser_mock",
      demFile: demFile?.name || "mock_dem.tif",
      droneFile: droneFile?.name || "mock_drone.jpg",
      totalZones: zones.length,
      parameters: options,
    },
  };
}

/**
 * RiskMapTestPage
 *
 * Standalone test page for Risk Map feature with improved UI and working controls.
 */
export function RiskMapTestPage() {
  const {
    currentRiskMap,
    selectedFoSResult,
    overlayOpacity,
    showBoundaries,
    getZoneCounts,
    setSelectedZone,
    setOverlayOpacity,
    setShowBoundaries,
    setCurrentRiskMap,
    adjustZonesByRisk,
  } = useRiskMapStore();

  const [showConfig, setShowConfig] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  // Removed risk strategy controls
  const [syncing, setSyncing] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [simHandle, setSimHandle] = useState<number | null>(null);
  const [demPath, setDemPath] = useState<string>("");
  const [dronePath, setDronePath] = useState<string>("");
  const [demFile, setDemFile] = useState<File | null>(null);
  const [droneFile, setDroneFile] = useState<File | null>(null);
  const [cellSize] = useState<number>(100);
  const [unitWeight, setUnitWeight] = useState<number>(22.0);
  const [cohesion, setCohesion] = useState<number>(25.0);
  const [frictionAngle, setFrictionAngle] = useState<number>(32.0);
  const [porePressureRatio, setPorePressureRatio] = useState<number>(0.3);
  const [displacementMm, setDisplacementMm] = useState<number>(0.2);
  const [displacementVel, setDisplacementVel] = useState<number>(0.0);
  const [displacementAcc, setDisplacementAcc] = useState<number>(0.0);
  const [rain24h, setRain24h] = useState<number>(10.0);
  const [avgTemp24h, setAvgTemp24h] = useState<number>(25.0);
  const zoneCounts = getZoneCounts();

  // ===== Radar placement helper state =====
  const RADAR_RADIUS_M = 4400; // 4.4 km
  const [radarPos, setRadarPos] = useState<[number, number] | null>(null);
  const [coverageStats, setCoverageStats] = useState<{ covered: number; total: number; percent: number }>({ covered: 0, total: 0, percent: 0 });
  const radarPopupState = useRef<{ closeTimer: any }>({ closeTimer: null });

  const getMineCenter = (): [number, number] => {
    const cp: any = (currentRiskMap as any)?.mineArea?.centerPoint;
    if (Array.isArray(cp) && cp.length >= 2) return [Number(cp[0]), Number(cp[1])];
    if (cp && typeof cp.lat === 'number' && typeof cp.lng === 'number') return [cp.lat, cp.lng];
    return [40.5233, -112.1508];
  };

  const riskWeight = (lvl: string | undefined) => {
    switch ((lvl || '').toLowerCase()) {
      case 'critical':
      case 'very-high':
        return 3.0;
      case 'high':
        return 2.0;
      case 'medium':
        return 1.0;
      case 'low':
        return 0.5;
      default:
        return 0.2;
    }
  };

  const centroidOfPolygon = (poly: [number, number][]) => {
    if (!poly || poly.length === 0) return null as any;
    let lat = 0, lng = 0;
    const n = poly.length;
    for (const p of poly) { lat += p[0]; lng += p[1]; }
    return [lat / n, lng / n] as [number, number];
  };

  const haversineMeters = (a: [number, number], b: [number, number]) => {
    const toRad = (d: number) => (d * Math.PI) / 180;
    const R = 6371000; // m
    const dLat = toRad(b[0] - a[0]);
    const dLon = toRad(b[1] - a[1]);
    const lat1 = toRad(a[0]);
    const lat2 = toRad(b[0]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  };

  // Point in polygon (ray casting), polygon: [lat, lng][]
  const pointInPolygon = (pt: [number, number], poly: [number, number][]): boolean => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][1], yi = poly[i][0]; // lng, lat
      const xj = poly[j][1], yj = poly[j][0];
      const x = pt[1], y = pt[0];
      const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-12) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  };

  const findZoneAtLatLng = (pos: [number, number]) => {
    const zones: any[] = (currentRiskMap as any)?.zones || [];
    // direct containment
    for (const z of zones) {
      const poly: [number, number][] = z.coordinates || z.polygon || [];
      if (poly.length >= 3 && pointInPolygon(pos, poly)) return z;
    }
    // fallback to nearest centroid among high+ zones
    const highLevels = new Set(['critical', 'very-high', 'high']);
    let best: any = null, bestD = Infinity;
    for (const z of zones) {
      const rl = (z.fosResult?.riskLevel || z.riskLevel || '').toLowerCase();
      if (!highLevels.has(rl)) continue;
      const c = centroidOfPolygon(z.coordinates || z.polygon || []);
      if (!c) continue;
      const d = haversineMeters(pos, c);
      if (d < bestD) { bestD = d; best = z; }
    }
    return best || zones[0] || null;
  };

  const suggestRadarFromRisk = () => {
    const zones: any[] = (currentRiskMap as any)?.zones || [];
    if (!zones.length) {
      setRadarPos(getMineCenter());
      return;
    }
    let wSum = 0, latSum = 0, lngSum = 0;
    for (const z of zones) {
      const rl = z.fosResult?.riskLevel || z.riskLevel;
      const w = riskWeight(rl);
      const poly: [number, number][] = z.coordinates || z.polygon || [];
      const c = centroidOfPolygon(poly);
      if (!c) continue;
      latSum += c[0] * w;
      lngSum += c[1] * w;
      wSum += w;
    }
    if (wSum > 0) {
      setRadarPos([latSum / wSum, lngSum / wSum]);
    } else {
      setRadarPos(getMineCenter());
    }
  };

  const updateCoverageStats = (pos: [number, number]) => {
    const zones: any[] = (currentRiskMap as any)?.zones || [];
    const highLevels = new Set(['critical', 'very-high', 'high']);
    const risky = zones.filter((z) => highLevels.has((z.fosResult?.riskLevel || z.riskLevel || '').toLowerCase()));
    const points = risky.map((z) => centroidOfPolygon(z.coordinates || z.polygon || [])).filter(Boolean) as [number, number][];
    const total = points.length;
    const covered = points.filter((p) => haversineMeters(pos, p) <= RADAR_RADIUS_M).length;
    const percent = total ? Math.round((covered / total) * 100) : 0;
    setCoverageStats({ covered, total, percent });
  };

  // Auto-suggest when risk map changes
  useEffect(() => {
    if (!currentRiskMap) return;
    // Always compute a suggestion when the risk map id changes
    suggestRadarFromRisk();
  }, [currentRiskMap && (currentRiskMap as any).id]);

  // Update coverage stats when radar position or risk map zones change
  useEffect(() => {
    if (!radarPos) return;
    updateCoverageStats(radarPos);
  }, [radarPos, currentRiskMap && (currentRiskMap as any).zones]);

  // Browser-compatible file selection
  const createFileInput = (
    accept: string,
    onFileSelect: (file: File) => void
  ) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.style.display = "none";

    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        onFileSelect(file);
      }
      document.body.removeChild(input);
    };

    document.body.appendChild(input);
    input.click();
  };

  // File pickers and pipeline trigger
  const pickDemFile = async () => {
    try {
      // Check if running in Electron
      if ((window as any).electronAPI?.riskMap?.selectFile) {
        const res = await (window as any).electronAPI.riskMap.selectFile({
          title: "Select DEM GeoTIFF",
          filters: [
            { name: "GeoTIFF", extensions: ["tif", "tiff"] },
            { name: "All Files", extensions: ["*"] },
          ],
        });
        if (res?.success && res.data?.path) setDemPath(res.data.path);
      } else {
        // Browser mode - use HTML file input
        createFileInput(".tif,.tiff", (file) => {
          setDemPath(file.name);
          setDemFile(file);
        });
      }
    } catch (e) {
      console.error("DEM selection failed", e);
    }
  };

  const pickDroneFile = async () => {
    try {
      // Check if running in Electron
      if ((window as any).electronAPI?.riskMap?.selectFile) {
        const res = await (window as any).electronAPI.riskMap.selectFile({
          title: "Select Drone Image",
          filters: [
            {
              name: "Images",
              extensions: ["tif", "tiff", "jpg", "jpeg", "png"],
            },
            { name: "All Files", extensions: ["*"] },
          ],
        });
        if (res?.success && res.data?.path) setDronePath(res.data.path);
      } else {
        // Browser mode - use HTML file input
        createFileInput(".tif,.tiff,.jpg,.jpeg,.png", (file) => {
          setDronePath(file.name);
          setDroneFile(file);
        });
      }
    } catch (e) {
      console.error("Drone selection failed", e);
    }
  };

  const generateFromDemDrone = async () => {
    if (!demPath || !dronePath) {
      alert("Please select both DEM and Drone image files.");
      return;
    }
    setIsGenerating(true);
    try {
      // Check if running in Electron
      if ((window as any).electronAPI?.riskMap?.generateFromDemDrone) {
        const res = await (
          window as any
        ).electronAPI.riskMap.generateFromDemDrone(demPath, dronePath, {
          cellSizeM: cellSize,
          unit_weight_kN_m3: unitWeight,
          cohesion_kPa: cohesion,
          friction_angle_deg: frictionAngle,
          pore_pressure_ratio: porePressureRatio,
          displacement_mm: displacementMm,
          displacement_velocity_mm_hr: displacementVel,
          displacement_acceleration_mm_hr2: displacementAcc,
          cumulative_rainfall_24h: rain24h,
          avg_temp_24h: avgTemp24h,
        });
        if (res?.success && res.data) {
          setCurrentRiskMap(res.data as any);
        } else {
          console.error("Pipeline failed:", res?.error);
          alert("Pipeline failed: " + (res?.error || "Unknown error"));
        }
      } else {
        // Browser mode - generate mock risk map based on selected files
        console.log("Browser mode: Generating mock risk map with files:", {
          demFile,
          droneFile,
        });

        // Simulate processing delay
        await new Promise((resolve) => setTimeout(resolve, 2000));

        // Generate mock risk map data
        const mockRiskMap = generateMockRiskMapFromFiles(demFile, droneFile, {
          cellSizeM: cellSize,
          unit_weight_kN_m3: unitWeight,
          cohesion_kPa: cohesion,
          friction_angle_deg: frictionAngle,
          pore_pressure_ratio: porePressureRatio,
          displacement_mm: displacementMm,
          displacement_velocity_mm_hr: displacementVel,
          displacement_acceleration_mm_hr2: displacementAcc,
          cumulative_rainfall_24h: rain24h,
          avg_temp_24h: avgTemp24h,
        });

        setCurrentRiskMap(mockRiskMap as any);
      }
    } catch (e) {
      console.error("Pipeline errored", e);
      alert("Error running pipeline. Check console.");
    } finally {
      setIsGenerating(false);
    }
  };

  const generateRiskMap = async () => {
    setIsGenerating(true);
    console.log("Generating risk map...");

    try {
      // Check if Electron API is available
      if (window.electronAPI?.riskMap?.generate) {
        const mineArea = {
          name: "Bingham Canyon Mine",
          boundingBox: {
            north: 40.528,
            south: 40.515,
            east: -112.141,
            west: -112.161,
          },
          centerPoint: { lat: 40.5233, lng: -112.1508 },
          area: 7.7,
        };

        const result = await window.electronAPI.riskMap.generate(mineArea);
        if (result.success && result.data) {
          console.log("Risk map generated successfully:", result.data);
          // Send SMS if high-risk zones are detected
          try {
            const ez = (result as any).data?.zones || [];
            const highZones = ez.filter((z: any) => {
              const rl = z.fosResult?.riskLevel ?? z.riskLevel;
              return rl === "high" || rl === "very-high" || rl === "critical";
            });
            if (highZones.length > 0) {
              const zoneDetails = highZones.slice(0, 5).map((z: any) => {
                const name = z.name || z.fosResult?.zoneId || z.id;
                const fos = z.fosResult?.fosValue
                  ? z.fosResult.fosValue.toFixed(2)
                  : "N/A";
                const risk = z.fosResult?.riskLevel || z.riskLevel || "unknown";
                return `${name} (FoS: ${fos}, Risk: ${risk.toUpperCase()})`;
              });

              const msg =
                `🚨 ROCKFALL ALERT - Bingham Canyon Mine\n\n` +
                `${highZones.length} high-risk zone(s) detected:\n\n` +
                `${zoneDetails.join("\n")}\n\n` +
                `Immediate inspection recommended.\n` +
                `Time: ${new Date().toLocaleString()}`;

              console.log("Sending SMS alert:", msg);
              try {
                if ((window as any).electronAPI?.notifications?.sendSMS) {
                  // Electron mode - use IPC
                  const res = await (window as any).electronAPI.notifications.sendSMS(
                    undefined,
                    msg
                  );
                  console.log("📱 Alert SMS result (Electron):", res);
                } else {
                  // Browser mode - use API server
                  const res = await sendBrowserSMS(undefined, msg);
                  console.log("📱 Alert SMS result (Browser):", res);
                  if (!res.success) {
                    console.warn("❌ Alert SMS via browser API failed:", res.error);
                  }
                }
              } catch (smsErr) {
                console.error("❌ Failed to send alert SMS:", smsErr);
              }

              // Send push notification after SMS
              const pushTitle = `🚨 Rockfall Alert - ${highZones.length} High-Risk Zone(s)`;
              const pushBody = `${highZones.length} high-risk zones detected at Bingham Canyon Mine. Immediate inspection required.`;

              if ((window as any).electronAPI?.notifications?.sendPush) {
                // Electron mode - use native notifications
                console.log("Sending Electron push notification:", {
                  pushTitle,
                  pushBody,
                });
                await (window as any).electronAPI.notifications.sendPush(
                  pushTitle,
                  pushBody,
                  { urgent: true }
                );
              } else {
                // Browser mode - use Web Notifications API
                console.log("Sending browser push notification:", {
                  pushTitle,
                  pushBody,
                });
                await sendBrowserPushNotification(pushTitle, pushBody, {
                  urgent: true,
                });
              }
            }
          } catch {
            // ignore SMS errors in renderer
          }
        } else {
          console.error("Risk map generation failed:", result.error);
        }
      } else {
        // Browser mode - use mock data
        console.log("Running in browser mode - generating mock risk map");

        // Simulate loading delay
        await new Promise((resolve) => setTimeout(resolve, 1000));

        // Generate mock risk map data using a uniform grid over the entire mine area
        const bounds = {
          north: 40.528,
          south: 40.515,
          east: -112.141,
          west: -112.161,
        };
        const rows = 5; // reduced density rows
        const cols = 8; // reduced density cols
        const totalCells = rows * cols; // 40 zones
        const latStep = (bounds.north - bounds.south) / rows;
        const lngStep = (bounds.east - bounds.west) / cols;

        const toRisk = (fos: number) => {
          // 4-level scheme: high, medium, low, safe
          if (fos < 1.5) return "high";
          if (fos < 2.0) return "medium";
          if (fos < 2.5) return "low";
          return "safe";
        };

        const zones = Array.from({ length: totalCells }, (_, idx) => {
          const r = Math.floor(idx / cols);
          const c = idx % cols;
          const lat1 = bounds.south + r * latStep;
          const lat2 = bounds.south + (r + 1) * latStep;
          const lng1 = bounds.west + c * lngStep;
          const lng2 = bounds.west + (c + 1) * lngStep;

          // No jitter to ensure edge-to-edge coverage
          const jLat = 0;
          const jLng = 0;

          const polygon: [number, number][] = [
            [lat1 + jLat, lng1 + jLng],
            [lat2 + jLat, lng1 + jLng],
            [lat2 + jLat, lng2 + jLng],
            [lat1 + jLat, lng2 + jLng],
            [lat1 + jLat, lng1 + jLng],
          ];

          // Force specific zones to be high risk (1-2 zones)
          const highRiskZones = [12, 25]; // Zone indices to force as high risk
          let fosValue: number;
          let riskLevel: string;

          if (highRiskZones.includes(idx)) {
            // Force these zones to be high risk
            fosValue = 1.2 + Math.random() * 0.2; // FoS between 1.2-1.4 (high risk)
            riskLevel = "high";
          } else {
            // Clustered risk for other zones: define a few cluster centers in grid coordinates
            const clusters = [
              { rr: 1.2, cc: 2.2, sigma: 1.2 }, // cluster A
              { rr: 3.6, cc: 6.0, sigma: 1.4 }, // cluster B
            ];
            const riskSum = clusters.reduce((acc, cl) => {
              const dr = r + 0.5 - cl.rr; // use cell center
              const dc = c + 0.5 - cl.cc;
              const dist2 = dr * dr + dc * dc;
              const k = Math.exp(-dist2 / (2 * cl.sigma * cl.sigma));
              return acc + k;
            }, 0);
            const riskScore = Math.min(1, riskSum / clusters.length); // 0..1
            // Map riskScore (0=low risk) to FoS (high values are safer)
            fosValue = 3.0 - 2.0 * riskScore; // 3.0 safe -> 1.0 high risk
            fosValue = Math.max(0.8, Math.min(3.0, fosValue));
            riskLevel = toRisk(fosValue) as any;
          }

          return {
            id: `zone-${idx}`,
            name: `Zone ${r + 1}-${c + 1}`,
            coordinates: polygon,
            fosResult: {
              zoneId: `zone-${idx}`,
              fosValue,
              riskLevel,
              topologicalFeatures: {
                slopeAngle: 30 + Math.random() * 30,
                slopeHeight: 50 + Math.random() * 200,
                // Derived crack probability: higher when FoS is lower
                // Map FoS ~[0.8..3.0] to probability [~1..0]
                crackProbability: Math.max(0, Math.min(1, (2.5 - fosValue) / 2.0)),
                materialProperties: {
                  cohesion: 20 + Math.random() * 30,
                  frictionAngle: 25 + Math.random() * 20,
                  unitWeight: 20 + Math.random() * 5,
                },
              },
              calculatedAt: new Date(),
            },
          };
        });

        // Compute statistics from generated zones
        const fosValues = zones.map((z: any) => z.fosResult.fosValue as number);
        const stats = {
          totalZones: zones.length,
          criticalCount: zones.filter(
            (z: any) => z.fosResult.riskLevel === "critical"
          ).length,
          highCount: zones.filter((z: any) => z.fosResult.riskLevel === "high")
            .length,
          mediumCount: zones.filter(
            (z: any) => z.fosResult.riskLevel === "medium"
          ).length,
          lowCount: zones.filter((z: any) => z.fosResult.riskLevel === "low")
            .length,
          safeCount: zones.filter((z: any) => z.fosResult.riskLevel === "safe")
            .length,
          averageFoS:
            fosValues.reduce((a: number, b: number) => a + b, 0) /
            fosValues.length,
          minFoS: Math.min(...fosValues),
          maxFoS: Math.max(...fosValues),
        };

        // Send SMS if high-risk zones are detected (browser mode)
        try {
          console.log("🔍 Checking for high-risk zones...");
          console.log("📊 Total zones generated:", zones.length);
          
          // Debug: Log all zone risk levels
          const riskCounts = zones.reduce((acc: any, z: any) => {
            const risk = z.fosResult?.riskLevel || 'unknown';
            acc[risk] = (acc[risk] || 0) + 1;
            return acc;
          }, {});
          console.log("📈 Risk level distribution:", riskCounts);
          
          const highZones = zones.filter((z: any) => {
            const rl = z.fosResult?.riskLevel;
            return rl === "high" || rl === "very-high" || rl === "critical";
          });
          
          console.log(`🚨 High-risk zones found: ${highZones.length}`);
          if (highZones.length > 0) {
            console.log("📋 High-risk zone details:", highZones.map(z => ({
              name: z.name,
              riskLevel: z.fosResult?.riskLevel,
              fosValue: z.fosResult?.fosValue
            })));
          }
          
          if (highZones.length > 0) {
            const zoneDetails = highZones.slice(0, 5).map((z: any) => {
              const name = z.name;
              const fos = z.fosResult?.fosValue
                ? z.fosResult.fosValue.toFixed(2)
                : "N/A";
              const risk = z.fosResult?.riskLevel || "unknown";
              return `${name} (FoS: ${fos}, Risk: ${risk.toUpperCase()})`;
            });

            const msg =
              `🚨 ROCKFALL ALERT - Bingham Canyon Mine\n\n` +
              `${highZones.length} high-risk zone(s) detected:\n\n` +
              `${zoneDetails.join("\n")}\n\n` +
              `Immediate inspection recommended.\n` +
              `Time: ${new Date().toLocaleString()}`;

            console.log("📱 Sending SMS alert (browser mode):", msg);

            if ((window as any).electronAPI?.notifications?.sendSMS) {
              // Electron mode - use IPC
              console.log("📡 Using Electron IPC for SMS...");
              const result = await (window as any).electronAPI.notifications.sendSMS(undefined, msg);
              console.log("📱 Electron SMS result:", result);
            } else {
              // Browser mode - use API server
              console.log("🌐 Using Browser API for SMS...");
              const result = await sendBrowserSMS(undefined, msg);
              console.log("📱 Browser SMS result:", result);
              
              if (result.success) {
                console.log("✅ SMS sent successfully via browser API!");
              } else {
                console.error("❌ SMS failed via browser API:", result.error);
                
                // Show error toast
                const errorDiv = document.createElement('div');
                errorDiv.innerHTML = `
                  <div style="
                    position: fixed; 
                    bottom: 20px; 
                    right: 20px; 
                    background: #dc2626; 
                    color: white; 
                    padding: 12px 16px; 
                    border-radius: 8px; 
                    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
                    z-index: 10000;
                    font-family: system-ui;
                    font-size: 14px;
                  ">
                    ❌ SMS Failed: ${result.error}
                  </div>
                `;
                document.body.appendChild(errorDiv);
                
                setTimeout(() => {
                  if (errorDiv.parentElement) {
                    errorDiv.remove();
                  }
                }, 8000);
              }
            }
          }

          // Send push notification for high-risk zones (works in both Electron and browser)
          if (highZones.length > 0) {
            console.log("🔔 Preparing push notification...");
            const pushTitle = `🚨 Rockfall Alert - ${highZones.length} High-Risk Zone(s)`;
            const pushBody = `${highZones.length} high-risk zones detected at Bingham Canyon Mine. Immediate inspection required.`;

            if ((window as any).electronAPI?.notifications?.sendPush) {
              // Electron mode
              console.log("📡 Sending Electron push notification:", { pushTitle, pushBody });
              const pushResult = await (window as any).electronAPI.notifications.sendPush(pushTitle, pushBody, { urgent: true });
              console.log("🔔 Electron push result:", pushResult);
            } else {
              // Browser mode - use Web Notifications API
              console.log("🌐 Sending browser push notification:", { pushTitle, pushBody });
              const pushResult = await sendBrowserPushNotification(pushTitle, pushBody, { urgent: true });
              console.log("🔔 Browser push result:", pushResult);
              
              if (pushResult.success) {
                console.log("✅ Push notification sent successfully!");
                
                // Show visual alert in UI as backup
                const alertDiv = document.createElement('div');
                alertDiv.innerHTML = `
                  <div style="
                    position: fixed; 
                    top: 20px; 
                    right: 20px; 
                    background: #dc2626; 
                    color: white; 
                    padding: 16px; 
                    border-radius: 8px; 
                    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
                    z-index: 10000;
                    max-width: 400px;
                    font-family: system-ui;
                  ">
                    <div style="font-weight: bold; margin-bottom: 8px;">🚨 ROCKFALL ALERT</div>
                    <div style="font-size: 14px;">${pushBody}</div>
                    <button onclick="this.parentElement.parentElement.remove()" style="
                      position: absolute; 
                      top: 8px; 
                      right: 8px; 
                      background: none; 
                      border: none; 
                      color: white; 
                      cursor: pointer;
                      font-size: 18px;
                    ">×</button>
                  </div>
                `;
                document.body.appendChild(alertDiv);
                
                // Auto-remove after 10 seconds
                setTimeout(() => {
                  if (alertDiv.parentElement) {
                    alertDiv.remove();
                  }
                }, 10000);
                
              } else {
                console.error("❌ Push notification failed:", pushResult.error);
              }
            }
          } else {
            console.log("ℹ️ No high-risk zones found, skipping push notification");
          }
        } catch (error) {
          console.error("❌ Error in notification sending:", error);
          console.error("📋 Error details:", {
            message: (error as Error).message,
            stack: (error as Error).stack
          });
        }

        const mockRiskMap: any = {
          id: `mock-${Date.now()}`,
          name: "Mock Risk Map (Browser Mode)",
          timestamp: new Date(),
          modelVersion: "1.0.0-mock",
          dataSource: "mock",
          mineArea: {
            name: "Bingham Canyon Mine",
            boundingBox: bounds,
            centerPoint: { lat: 40.5233, lng: -112.1508 },
            area: 7.7,
          },
          gridConfig: {
            cellSize: 150,
            rows,
            cols,
            totalCells,
          },
          zones,
          fosResults: [],
          statistics: stats,
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        // Update store with mock data
        const store = useRiskMapStore.getState();
        store.setCurrentRiskMap(mockRiskMap);
        store.setLoading(false);
        console.log("Mock risk map generated and set in store");
      }
    } catch (error) {
      console.error("Error generating risk map:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  // Map risk map zones into the main Map tab zones store
  const syncToMapZones = () => {
    if (!currentRiskMap || !(currentRiskMap as any).zones) return;
    setSyncing(true);
    try {
      const riskZones: any[] = (currentRiskMap as any).zones;
      const mapped = riskZones.map((z: any, idx: number) => {
        const fos: number | undefined =
          z.fosResult?.fosValue ?? z.fosResult?.factorOfSafety;
        const rmLevel: string =
          z.fosResult?.riskLevel || z.riskLevel || "medium";
        const levelMap: Record<string, string> = {
          critical: "high",
          "very-high": "high",
          high: "high",
          medium: "medium",
          low: "low",
          safe: "safe",
        };
        const mapLevel = (levelMap[rmLevel] || "medium") as any;
        const score =
          typeof fos === "number"
            ? Math.round(100 * Math.max(0, Math.min(1, (2.5 - fos) / 2.5)))
            : undefined;
        return {
          id: z.id || z.fosResult?.zoneId || `zone-${idx}`,
          name: z.name || `Zone ${idx + 1}`,
          coordinates: z.coordinates as [number, number][],
          riskLevel: mapLevel,
          riskScore: score,
          lastUpdated: z.fosResult?.calculatedAt || new Date(),
          deployedSensors: [],
        };
      });
      useZonesStore.getState().setZones(mapped);
      console.log(`Synced ${mapped.length} zones to map tab`);
    } finally {
      setSyncing(false);
    }
  };

  // One-shot simulation: generate synthetic data and create predictions with precautions
  const simulateDataAndPredictOnce = () => {
    const zones = useZonesStore.getState().zones;
    if (!zones || zones.length === 0) return;
    const { addPrediction } = usePredictionsStore.getState();
    const rand = (min: number, max: number) =>
      Math.random() * (max - min) + min;

    zones.forEach((zone) => {
      // Synthetic signals influenced by zone risk
      const riskWeight =
        zone.riskLevel === "very-high"
          ? 1.0
          : zone.riskLevel === "high"
          ? 0.8
          : zone.riskLevel === "medium"
          ? 0.6
          : zone.riskLevel === "low"
          ? 0.4
          : 0.2;

      const deformation = rand(0, 10) * riskWeight; // mm/day
      const vibration = rand(0, 1) * riskWeight; // g
      const moisture = rand(10, 90) * (0.6 + 0.4 * riskWeight); // %
      const weather = rand(0, 1) * (0.5 + 0.5 * riskWeight); // normalized rain/wind

      // Simple transformer-like scoring (proxy):
      // Weighted sum then sigmoid to [0,1]
      const scoreRaw =
        0.35 * (deformation / 10) +
        0.3 * vibration +
        0.2 * (moisture / 100) +
        0.15 * weather;
      const score = 1 / (1 + Math.exp(-6 * (scoreRaw - 0.5))); // push extremes

      // Risk level mapping (4 levels)
      const toLevel = (s: number): any =>
        s > 0.75 ? "high" : s > 0.5 ? "medium" : s > 0.25 ? "low" : "safe";
      const predLevel = toLevel(score);

      // Precautions based on signals
      const actions: string[] = [];
      if (predLevel === "high") {
        actions.push("Evacuate personnel within 100m of the zone");
        actions.push(
          "Suspend operations and isolate power to nearby equipment"
        );
        actions.push("Deploy physical barriers and emergency response team");
      } else if (predLevel === "medium") {
        actions.push("Increase monitoring frequency to every 5 minutes");
        actions.push("Restrict heavy machinery operations in the zone");
      } else if (predLevel === "low") {
        actions.push("Schedule engineering inspection within 24 hours");
        actions.push("Place warning signage and restrict access routes");
      } else {
        actions.push("Continue routine monitoring and maintain clear drainage");
      }

      // Prediction horizon: sooner for higher risk
      const hoursAhead =
        predLevel === "high"
          ? rand(6, 24)
          : predLevel === "medium"
          ? rand(72, 168)
          : rand(168, 336);
      const now = new Date();
      const predictedDate = new Date(now.getTime() + hoursAhead * 3600 * 1000);

      addPrediction({
        id: `pred-${zone.id}-${now.getTime()}`,
        zoneId: zone.id,
        predictedDate,
        confidenceInterval: {
          lower: new Date(
            predictedDate.getTime() - 0.2 * hoursAhead * 3600 * 1000
          ),
          upper: new Date(
            predictedDate.getTime() + 0.2 * hoursAhead * 3600 * 1000
          ),
        },
        riskLevel: predLevel,
        confidence: Math.min(0.95, Math.max(0.55, score)),
        contributingFactors: {
          deformation: Number(deformation.toFixed(2)),
          vibration: Number(vibration.toFixed(2)),
          moisture: Number(moisture.toFixed(1)),
          weather: Number(weather.toFixed(2)),
        },
        recommendedActions: actions,
        createdAt: now,
        modelVersion: "transformer-sim-0.1",
      } as any);
    });
  };

  const startLiveSimulation = () => {
    if (simulating) return;
    setSimulating(true);
    // Run once immediately then every 10s
    simulateDataAndPredictOnce();
    const handle = window.setInterval(simulateDataAndPredictOnce, 10000);
    setSimHandle(handle as unknown as number);
  };

  const stopLiveSimulation = () => {
    if (simHandle) {
      window.clearInterval(simHandle as unknown as number);
      setSimHandle(null);
    }
    setSimulating(false);
  };

  const clearRiskMap = () => {
    const store = useRiskMapStore.getState();
    store.setCurrentRiskMap(null);
    store.setSelectedZone(null, null);
    // Also clear SSR-Omni suggested position and coverage stats
    setRadarPos(null);
    setCoverageStats({ covered: 0, total: 0, percent: 0 });
  };

  return (
    <div className="flex h-full min-h-0 bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Left Sidebar - Modern Control Panel */}
      <div className="w-96 bg-white shadow-xl border-r border-gray-200 flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 bg-gradient-to-r from-blue-600 to-blue-700 text-white">
          <h1 className="text-2xl font-bold mb-2">🗺️ Risk Map Studio</h1>
          <p className="text-blue-100 text-sm">
            Advanced geological risk assessment platform
          </p>
          <div className="mt-3 flex items-center gap-2 text-xs">
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
              <span>System Online</span>
            </div>
            <span className="text-blue-200">•</span>
            <span>Browser Mode</span>
          </div>
        </div>

        {/* Control Panel */}
        <div className="flex-1 min-h-0 p-6 space-y-6 overflow-y-auto">
          {/* Generation Controls */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
              ⚡ Quick Actions
            </h3>

            <div className="grid grid-cols-1 gap-3">
              {/* DEM/Drone Pipeline */}
              <div className="p-3 border rounded-lg bg-gray-50">
                <div className="text-sm font-semibold mb-2">
                  DEM + Drone Pipeline
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={pickDemFile}
                      className="px-3 py-2 bg-slate-600 text-white rounded hover:bg-slate-700 text-sm flex items-center gap-1"
                    >
                      📁 Select DEM
                    </button>
                    <div className="text-xs text-gray-600 truncate flex-1">
                      {demPath || (
                        <span className="text-gray-400">
                          {(window as any).electronAPI
                            ? "No file selected"
                            : "Click to browse files"}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={pickDroneFile}
                      className="px-3 py-2 bg-slate-600 text-white rounded hover:bg-slate-700 text-sm flex items-center gap-1"
                    >
                      📷 Select Drone
                    </button>
                    <div className="text-xs text-gray-600 truncate flex-1">
                      {dronePath || (
                        <span className="text-gray-400">
                          {(window as any).electronAPI
                            ? "No file selected"
                            : "Click to browse files"}
                        </span>
                      )}
                    </div>
                  </div>
                  {/* Cell Size input removed per request */}
                  <details className="text-xs">
                    <summary className="cursor-pointer select-none py-1">
                      Advanced Inputs
                    </summary>
                    <div className="grid grid-cols-2 gap-2 mt-2">
                      <label className="text-gray-700">
                        Unit Weight (kN/m³)
                      </label>
                      <input
                        type="number"
                        step={0.1}
                        value={unitWeight}
                        onChange={(e) =>
                          setUnitWeight(parseFloat(e.target.value || "0"))
                        }
                        className="px-2 py-1 border border-gray-300 rounded text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                      />

                      <label className="text-gray-700">Cohesion (kPa)</label>
                      <input
                        type="number"
                        step={0.1}
                        value={cohesion}
                        onChange={(e) =>
                          setCohesion(parseFloat(e.target.value || "0"))
                        }
                        className="px-2 py-1 border border-gray-300 rounded text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                      />

                      <label className="text-gray-700">
                        Friction Angle (°)
                      </label>
                      <input
                        type="number"
                        step={0.1}
                        value={frictionAngle}
                        onChange={(e) =>
                          setFrictionAngle(parseFloat(e.target.value || "0"))
                        }
                        className="px-2 py-1 border border-gray-300 rounded text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                      />

                      <label className="text-gray-700">
                        Pore Pressure Ratio
                      </label>
                      <input
                        type="number"
                        step={0.01}
                        value={porePressureRatio}
                        onChange={(e) =>
                          setPorePressureRatio(
                            parseFloat(e.target.value || "0")
                          )
                        }
                        className="px-2 py-1 border border-gray-300 rounded text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                      />

                      <label className="text-gray-700">Displacement (mm)</label>
                      <input
                        type="number"
                        step={0.01}
                        value={displacementMm}
                        onChange={(e) =>
                          setDisplacementMm(parseFloat(e.target.value || "0"))
                        }
                        className="px-2 py-1 border border-gray-300 rounded text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                      />

                      <label className="text-gray-700">
                        Disp. Velocity (mm/hr)
                      </label>
                      <input
                        type="number"
                        step={0.01}
                        value={displacementVel}
                        onChange={(e) =>
                          setDisplacementVel(parseFloat(e.target.value || "0"))
                        }
                        className="px-2 py-1 border border-gray-300 rounded text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                      />

                      <label className="text-gray-700">
                        Disp. Accel (mm/hr²)
                      </label>
                      <input
                        type="number"
                        step={0.01}
                        value={displacementAcc}
                        onChange={(e) =>
                          setDisplacementAcc(parseFloat(e.target.value || "0"))
                        }
                        className="px-2 py-1 border border-gray-300 rounded text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                      />

                      <label className="text-gray-700">Rain 24h (mm)</label>
                      <input
                        type="number"
                        step={0.1}
                        value={rain24h}
                        onChange={(e) =>
                          setRain24h(parseFloat(e.target.value || "0"))
                        }
                        className="px-2 py-1 border border-gray-300 rounded text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                      />

                      <label className="text-gray-700">Avg Temp 24h (°C)</label>
                      <input
                        type="number"
                        step={0.1}
                        value={avgTemp24h}
                        onChange={(e) =>
                          setAvgTemp24h(parseFloat(e.target.value || "0"))
                        }
                        className="px-2 py-1 border border-gray-300 rounded text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                      />
                    </div>
                  </details>
                  <button
                    onClick={generateRiskMap}
                    disabled={isGenerating}
                    className="flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-lg hover:from-green-600 hover:to-green-700 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed transition-colors duration-200 shadow"
                  >
                    {isGenerating ? "Generating..." : "🛰️ Generate Risk Map"}
                  </button>
                </div>
              </div>

              

              <button
                onClick={async () => {
                  try {
                    const message = "🧪 Test SMS from Risk Map Studio - System is working correctly!";
                    
                    if ((window as any).electronAPI?.notifications?.sendSMS) {
                      // Electron mode - use IPC
                      const res = await (window as any).electronAPI.notifications.sendSMS(undefined, message);
                      console.log("Test SMS sent (Electron):", res);
                      alert("✅ Test SMS sent via Electron! Check your phone.");
                    } else {
                      // Browser mode - use API server
                      const res = await sendBrowserSMS(undefined, message);
                      console.log("Test SMS sent (Browser):", res);
                      if (res.success) {
                        alert("✅ Test SMS sent via Browser API! Check your phone.");
                      } else {
                        alert(`❌ SMS failed: ${res.error}\n\nMake sure the browser API server is running:\nnpm run browser-api`);
                      }
                    }
                  } catch (e) {
                    console.error("Failed to send test SMS", e);
                    alert(`❌ Failed to send test SMS: ${(e as Error).message}\n\nTroubleshooting:\n1. Check if browser API server is running (npm run browser-api)\n2. Verify Twilio credentials in .env file\n3. Check browser console for details`);
                  }
                }}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-lg hover:from-blue-600 hover:to-blue-700 transition-colors duration-200 shadow-lg"
              >
                ✉️ Send Test SMS
              </button>

              <button
                onClick={clearRiskMap}
                disabled={!currentRiskMap || isGenerating}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-lg hover:from-red-600 hover:to-red-700 disabled:from-gray-300 disabled:to-gray-400 disabled:cursor-not-allowed transition-colors duration-200 shadow-lg"
              >
                🗑️ Clear Map
              </button>

              <button
                onClick={() => setShowConfig(true)}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-purple-500 to-purple-600 text-white rounded-lg hover:from-purple-600 hover:to-purple-700 transition-colors duration-200 shadow-lg"
              >
                ⚙️ Settings
              </button>
            </div>
          </div>

          {/* Risk Update Controls */}
          {currentRiskMap && (
            <div className="space-y-4 p-4 bg-white rounded-lg border">
              <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                🧩 Modify Zones
              </h3>

              <div className="grid grid-cols-1 gap-3">
                <button
                  onClick={() => adjustZonesByRisk()}
                  className="px-4 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium shadow"
                >
                  Adjust Zone Shapes
                </button>
              </div>
            </div>
          )}

          {/* Operations: Synchronize, Deploy, Simulate */}
          {currentRiskMap && (
            <div className="space-y-4 p-4 bg-white rounded-lg border">
              <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                🔗 Synchronize & Simulate
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <button
                  onClick={syncToMapZones}
                  disabled={syncing}
                  className="px-4 py-3 bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors text-sm font-medium shadow"
                >
                  {syncing ? "Syncing…" : "Sync to Map Zones"}
                </button>

                <button
                  onClick={simulateDataAndPredictOnce}
                  className="px-4 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors text-sm font-medium shadow"
                >
                  Simulate & Predict Once
                </button>

                {!simulating ? (
                  <button
                    onClick={startLiveSimulation}
                    className="px-4 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium shadow"
                  >
                    Start Live Simulation
                  </button>
                ) : (
                  <button
                    onClick={stopLiveSimulation}
                    className="px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-medium shadow"
                  >
                    Stop Simulation
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Map Controls */}
          {currentRiskMap && (
            <div className="space-y-4 p-4 bg-gray-50 rounded-lg border">
              <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                🎛️ Map Controls
              </h3>

              {/* Opacity Control */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  Overlay Opacity: {Math.round(overlayOpacity * 100)}%
                </label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={overlayOpacity}
                  onChange={(e) =>
                    setOverlayOpacity(parseFloat(e.target.value))
                  }
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
                />
              </div>

              {/* Boundaries Toggle */}
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-gray-700">
                  Show Boundaries
                </label>
                <button
                  onClick={() => setShowBoundaries(!showBoundaries)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    showBoundaries ? "bg-blue-600" : "bg-gray-200"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      showBoundaries ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {/* Statistics removed as requested */}

          {/* Zone Detail Panel */}
          {selectedFoSResult && (
            <ZoneDetailPanel
              fosResult={selectedFoSResult}
              onClose={() => setSelectedZone(null, null)}
            />
          )}

          {/* Instructions */}
          {!currentRiskMap && !isGenerating && (
            <div className="p-4 bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-lg">
              <h3 className="font-semibold text-yellow-900 mb-3 flex items-center gap-2">
                🚀 Quick Start Guide
              </h3>
              <ol className="text-sm text-yellow-800 space-y-2 list-decimal list-inside">
                <li>
                  Click <strong>"Generate Risk Map"</strong> to create or refresh
                  zones
                </li>
                <li>Wait for processing to complete</li>
                <li>View color-coded risk zones on the map</li>
                <li>Click any zone for detailed information</li>
                <li>Use controls to adjust opacity and boundaries</li>
              </ol>
            </div>
          )}
        </div>
      </div>

      {/* Main Map Area */}
      <div className="flex-1 relative">
        <MapContainer
          center={[40.5233, -112.1508]}
          zoom={14}
          style={{ height: "100%", width: "100%" }}
          zoomControl={true}
        >
          {/* Base layers with toggle */}
          <LayersControl position="topright">
            <LayersControl.BaseLayer checked name="Streets (OSM)">
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              />
            </LayersControl.BaseLayer>
            <LayersControl.BaseLayer name="Satellite (Esri)">
              <TileLayer
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                attribution='Tiles &copy; <a href="https://www.esri.com/">Esri</a> — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community'
              />
            </LayersControl.BaseLayer>
          </LayersControl>

          {/* Risk Map Overlay */}
          <RiskMapOverlay
            riskMapId={currentRiskMap?.id || null}
            opacity={overlayOpacity}
            showBoundaries={showBoundaries}
            maxZonesVisible={1000}
            onZoneClick={(zoneId, fosResult) => {
              console.log("Zone clicked:", zoneId);
              setSelectedZone(zoneId, fosResult);
            }}
            suppressHover={true}
            enableHoverToDetail={false}
          />

          {/* Legend */}
          <RiskMapLegend zoneCounts={zoneCounts} showCounts={true} />

          {/* SSR-Omni Radar Placement Overlay */}
          {radarPos && (
            <Pane name="radar-pane" style={{ zIndex: 650, pointerEvents: 'auto' }}>
              <Circle
                center={radarPos}
                radius={RADAR_RADIUS_M}
                pathOptions={{ color: '#22c55e', fillOpacity: 0.08, weight: 2 }}
                interactive={false}
                pane="radar-pane"
              />
              <CircleMarker 
                center={radarPos} 
                radius={7} 
                pathOptions={{ color: '#16a34a', weight: 2, fillOpacity: 0.9 }}
                pane="radar-pane"
                bubblingMouseEvents={true}
                interactive={true}
                eventHandlers={{
                  mouseover: (e: any) => {
                    try {
                      if (radarPopupState.current.closeTimer) {
                        clearTimeout(radarPopupState.current.closeTimer);
                        radarPopupState.current.closeTimer = null;
                      }
                      e.target.openPopup(e.latlng);
                    } catch {}
                  },
                  mousemove: (e: any) => {
                    // keep popup open while moving around marker
                    try {
                      if (radarPopupState.current.closeTimer) {
                        clearTimeout(radarPopupState.current.closeTimer);
                        radarPopupState.current.closeTimer = null;
                      }
                      if (e?.latlng) e.target.openPopup(e.latlng);
                    } catch {}
                  },
                  mouseout: (e: any) => {
                    try {
                      if (radarPopupState.current.closeTimer) {
                        clearTimeout(radarPopupState.current.closeTimer);
                      }
                      const marker = e.target;
                      radarPopupState.current.closeTimer = setTimeout(() => {
                        try { marker.closePopup(); } catch {}
                      }, 400);
                    } catch {}
                  },
                  popupopen: (e: any) => {
                    try {
                      const el = e.popup?.getElement?.();
                      const marker = e.target;
                      if (el) {
                        const onEnter = () => {
                          if (radarPopupState.current.closeTimer) {
                            clearTimeout(radarPopupState.current.closeTimer);
                            radarPopupState.current.closeTimer = null;
                          }
                        };
                        const onLeave = () => {
                          if (radarPopupState.current.closeTimer) {
                            clearTimeout(radarPopupState.current.closeTimer);
                          }
                          radarPopupState.current.closeTimer = setTimeout(() => {
                            try { marker.closePopup(); } catch {}
                          }, 400);
                        };
                        el.addEventListener('mouseenter', onEnter);
                        el.addEventListener('mouseleave', onLeave);
                      }
                    } catch {}
                  },
                  popupclose: () => {
                    if (radarPopupState.current.closeTimer) {
                      clearTimeout(radarPopupState.current.closeTimer);
                      radarPopupState.current.closeTimer = null;
                    }
                  }
                }}
              >
                <Popup>
                  <div style={{ minWidth: 200 }}>
                    <div><strong>SSR-Omni Candidate</strong></div>
                    <div>Lat: {radarPos[0].toFixed(6)}</div>
                    <div>Lng: {radarPos[1].toFixed(6)}</div>
                    <div>Coverage (high+): {coverageStats.covered}/{coverageStats.total} ({coverageStats.percent}%)</div>
                    <button
                      onClick={() => suggestRadarFromRisk()}
                      style={{ marginTop: 8, padding: '6px 10px', background: '#16a34a', color: 'white', borderRadius: 6 }}
                    >
                      Suggest From Risk Map
                    </button>
                    <button
                      onClick={() => {
                        const z = findZoneAtLatLng(radarPos);
                        const zoneId = z?.id || z?.fosResult?.zoneId;
                        // Navigate to Configuration with preselected zone and radar type
                        window.dispatchEvent(new CustomEvent('app:navigate', { detail: { viewMode: 'configuration', zoneId, type: 'radar', openAddModule: true } }));
                      }}
                      style={{ marginTop: 8, marginLeft: 8, padding: '6px 10px', background: '#2563eb', color: 'white', borderRadius: 6 }}
                    >
                      Deploy
                    </button>
                  </div>
                </Popup>
              </CircleMarker>
            </Pane>
          )}
        </MapContainer>

        {/* Welcome Overlay removed per request */}

        {/* Loading Overlay */}
        {isGenerating && (
          <div className="absolute inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-[1000]">
            <div className="bg-white rounded-xl p-8 shadow-2xl text-center max-w-sm">
              <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-4"></div>
              <h3 className="text-lg font-semibold text-gray-800 mb-2">
                Generating Risk Map
              </h3>
              <p className="text-sm text-gray-600">
                Applying configuration and recalculating Factor of Safety
                values...
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Configuration Dialog */}
      <RiskMapConfigDialog
        isOpen={showConfig}
        onClose={() => setShowConfig(false)}
        onSave={(config) => {
          console.log("Configuration saved:", config);
          setShowConfig(false);
        }}
      />
    </div>
  );
}
