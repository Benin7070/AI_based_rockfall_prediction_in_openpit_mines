/**
 * DEM + Drone Pipeline Service
 * - Runs python services to compute slope features from DEM, crack probability per zone from drone image,
 *   and Factor of Safety via the high-accuracy ensemble model.
 *
 * Python scripts used (relative to repo root):
 *  - python_services/dem_processor.py
 *  - python_services/crack_zone_predictor.py
 *  - python_services/ensemble_predict.py
 */

import * as path from 'path';
import * as fs from 'fs';
import { spawn } from 'child_process';
import { DataService } from './DataService';

export interface PipelineOptions {
  cellSizeM?: number; // default 100m
  modelPaths?: {
    crackModel?: string; // e.g., crack_probability/best_unet_model.h5
    ensembleModel?: string; // e.g., rock_fall_a_start/high_accuracy_rockfall_model.joblib
  };
  // Optional constant feature values (applied to all zones)
  unit_weight_kN_m3?: number;
  cohesion_kPa?: number;
  friction_angle_deg?: number;
  pore_pressure_ratio?: number;
  displacement_mm?: number;
  displacement_velocity_mm_hr?: number;
  displacement_acceleration_mm_hr2?: number;
  cumulative_rainfall_24h?: number;
  avg_temp_24h?: number;
}

export class DEMDronePipelineService {
  private dataService: DataService;
  private repoRoot: string;

  constructor(dataService: DataService) {
    this.dataService = dataService;
    // Assume process.cwd() is repo root in dev; in production, prefer app.getAppPath()
    this.repoRoot = process.cwd();
  }

  /** Determine python executable */
  private pythonExe(): string {
    // Allow override via env
    const envExe = process.env.PYTHON_EXE || process.env.PYTHON || process.env.PYTHON_PATH;
    if (envExe && fs.existsSync(envExe)) return envExe;
    // On Windows prefer 'python'
    return process.platform === 'win32' ? 'python' : 'python3';
  }

  private runPython(args: string[], opts?: { cwd?: string }): Promise<{ stdout: string; stderr: string; code: number }>{
    return new Promise((resolve) => {
      const exe = this.pythonExe();
      const child = spawn(exe, args, {
        cwd: opts?.cwd || this.repoRoot,
        env: process.env,
        shell: false,
      });
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (d) => (stdout += d.toString()));
      child.stderr.on('data', (d) => (stderr += d.toString()));
      child.on('close', (code) => resolve({ stdout, stderr, code: code ?? -1 }));
    });
  }

  /**
   * Execute full pipeline and return a renderer-friendly risk map object
   */
  async runPipeline(demPath: string, dronePath: string, options: PipelineOptions = {}) {
    const start = Date.now();
    const logs: any[] = [];

    // Resolve script paths
    const demProcessor = path.resolve(this.repoRoot, 'python_services', 'dem_processor.py');
    const crackPredict = path.resolve(this.repoRoot, 'python_services', 'crack_zone_predictor.py');
    const ensemblePredict = path.resolve(this.repoRoot, 'python_services', 'ensemble_predict.py');

    // Output folder
    const outDir = path.resolve(this.repoRoot, 'data', 'pipeline', String(Date.now()));
    fs.mkdirSync(outDir, { recursive: true });

    const zonesJson = path.join(outDir, 'zones.json');
    const crackJson = path.join(outDir, 'crack.json');
    const riskMapJson = path.join(outDir, 'riskmap.json');

    // Step 1: DEM processor
    const cellSize = options.cellSizeM ?? 100;
    {
      const args = [demProcessor, '--dem', demPath, '--cell_size_m', String(cellSize), '--output', zonesJson];
      const res = await this.runPython(args);
      logs.push({ step: 'dem_processor', code: res.code, stderr: res.stderr });
      if (res.code !== 0 || (!fs.existsSync(zonesJson))) {
        throw new Error(`DEM processing failed: ${res.stderr || 'no output'}`);
      }
    }

    // Step 2: Crack probability per zone
    {
      const crackModel = options.modelPaths?.crackModel
        ? path.resolve(this.repoRoot, options.modelPaths.crackModel)
        : path.resolve(this.repoRoot, 'crack_probability', 'best_unet_model.h5');
      const args = [crackPredict, '--image', dronePath, '--zones_json', zonesJson, '--model', crackModel, '--output', crackJson];
      const res = await this.runPython(args);
      logs.push({ step: 'crack_predict', code: res.code, stderr: res.stderr });
      if (res.code !== 0 || (!fs.existsSync(crackJson))) {
        throw new Error(`Crack prediction failed: ${res.stderr || 'no output'}`);
      }
    }

    // Step 3: Ensemble FoS prediction
    {
      const ensembleModel = options.modelPaths?.ensembleModel
        ? path.resolve(this.repoRoot, options.modelPaths.ensembleModel)
        : path.resolve(this.repoRoot, 'rock_fall_a_start', 'high_accuracy_rockfall_model.joblib');

      const args = [
        ensemblePredict, '--zones_json', zonesJson, '--crack_json', crackJson, '--model', ensembleModel,
        '--output', riskMapJson,
        '--unit_weight_kN_m3', String(options.unit_weight_kN_m3 ?? 22.0),
        '--cohesion_kPa', String(options.cohesion_kPa ?? 25.0),
        '--friction_angle_deg', String(options.friction_angle_deg ?? 32.0),
        '--pore_pressure_ratio', String(options.pore_pressure_ratio ?? 0.3),
        '--displacement_mm', String(options.displacement_mm ?? 0.2),
        '--displacement_velocity_mm_hr', String(options.displacement_velocity_mm_hr ?? 0.0),
        '--displacement_acceleration_mm_hr2', String(options.displacement_acceleration_mm_hr2 ?? 0.0),
        '--cumulative_rainfall_24h', String(options.cumulative_rainfall_24h ?? 10.0),
        '--avg_temp_24h', String(options.avg_temp_24h ?? 25.0),
      ];
      const res = await this.runPython(args);
      logs.push({ step: 'ensemble_predict', code: res.code, stderr: res.stderr });
      if (res.code !== 0 || (!fs.existsSync(riskMapJson))) {
        throw new Error(`Ensemble prediction failed: ${res.stderr || 'no output'}`);
      }
    }

    // Convert output JSON to renderer-friendly object used by RiskMapOverlay
    const parsed = JSON.parse(fs.readFileSync(riskMapJson, 'utf-8'));
    const zones = (parsed.zones || []).map((z: any) => {
      const fosValue = z.factor_of_safety;
      return {
        id: z.id,
        name: z.id,
        coordinates: z.polygon, // [[lat, lon]...]
        riskLevel: z.risk_level,
        fosResult: {
          zoneId: z.id,
          fosValue,
          riskLevel: z.risk_level,
          calculatedAt: new Date(),
          modelVersion: 'high-accuracy-ensemble',
          topologicalFeatures: {
            slopeAngle: z.features?.slope_angle_deg ?? 0,
            slopeHeight: z.features?.slope_height_m ?? 0,
          },
        },
      };
    });

    const end = Date.now();
    this.dataService.createLog({
      level: 'info',
      module: 'DEMDronePipeline',
      message: 'Pipeline completed',
      details: { duration_ms: end - start, cellSize, outDir }
    });

    // Return object compatible with RiskMapTestPage store expectations
    return {
      id: `dem-drone-${Date.now()}`,
      name: 'DEM+Drone Risk Map',
      timestamp: new Date(),
      modelVersion: 'high-accuracy-ensemble',
      dataSource: 'manual',
      mineArea: {
        name: 'Computed from DEM',
        boundingBox: this.boundingBoxFromZones(zones),
        centerPoint: this.centerFromZones(zones),
        area: 0,
      },
      gridConfig: {
        cellSize: cellSize,
        rows: parsed.rows,
        cols: parsed.cols,
        totalCells: zones.length,
      },
      zones,
      statistics: {},
      logs,
    };
  }

  private boundingBoxFromZones(zones: any[]) {
    let south = 90, north = -90, west = 180, east = -180;
    zones.forEach((z) => {
      const poly: [number, number][] = z.coordinates || [];
      poly.forEach(([lat, lon]) => {
        south = Math.min(south, lat);
        north = Math.max(north, lat);
        west = Math.min(west, lon);
        east = Math.max(east, lon);
      });
    });
    return { south, north, west, east };
  }

  private centerFromZones(zones: any[]) {
    const bb = this.boundingBoxFromZones(zones);
    return { lat: (bb.south + bb.north) / 2, lng: (bb.west + bb.east) / 2 };
  }
}

// Singleton accessor
let instance: DEMDronePipelineService | null = null;
export function getDEMDronePipelineService(): DEMDronePipelineService {
  if (!instance) {
    instance = new DEMDronePipelineService(DataService.getInstance({ databasePath: './data/rockfall.db' }));
  }
  return instance;
}
