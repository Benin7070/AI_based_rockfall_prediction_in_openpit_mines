# Rockfall Risk Map: DEM + Drone Integration Design

## Overview
This document describes the architecture and data flow for integrating DEM and Drone imagery processing into the existing Electron application to generate a Factor of Safety (FoS) risk map per zone.

## Goals
- Enable upload/selection of DEM (GeoTIFF) and Drone imagery (GeoTIFF/JPG/PNG).
- Derive per-zone geomorphology features: slope_angle_deg, slope_height_m from DEM.
- Infer crack_probability per zone using a pretrained U-Net model (in `crack_probability/`).
- Predict FoS for each zone using the high-accuracy ensemble model (in `rock_fall_a_start/`).
- Render a risk map overlay with FoS-based color coding in the Risk Map tab.
- Persist risk maps in the database and support import/export.

## Components

- Frontend (renderer):
  - `src/renderer/RiskMapTestPage.tsx`
    - Adds UI controls to select DEM and Drone image files, configure grid cell size, and trigger the processing pipeline.
    - Calls `window.electronAPI.riskMap.generateFromDemDrone(demPath, dronePath, options)`.
    - Updates the `useRiskMapStore` with the returned risk map for rendering.
  - `src/renderer/components/RiskMapOverlay.tsx`
    - Renders zone polygons and binds popups. Uses `fosResult` data for color mapping.
  - `src/renderer/stores/useRiskMapStore.ts`
    - Holds current risk map state for the overlay.

- Backend (main process):
  - `src/main/ipc-handlers.ts`
    - Adds IPC: `risk-map:generate-from-dem-drone` to orchestrate the pipeline.
    - Adds IPC: `risk-map:select-file` to open OS file dialogs for DEM or Drone.
  - `src/services/DEMDronePipelineService.ts`
    - Orchestrates Python scripts, collects outputs, and converts them into the Risk Map format used by the renderer.

- Python services (`python_services/`):
  - `dem_processor.py`
    - Inputs: DEM GeoTIFF
    - Outputs: `zones.json` with grid, per-zone `slope_angle_deg` and `slope_height_m`.
    - Slope computation mirrors the reference logic: `np.gradient` -> magnitude -> `arctan` -> degrees. Height uses local 3x3 (max-min).
  - `crack_zone_predictor.py`
    - Inputs: Drone image, `zones.json`, U-Net weights
    - Outputs: `crack.json` with per-zone `crack_probability` in [0,1]. If georeferenced, crops per zone; else scores the whole image for all zones.
  - `ensemble_predict.py`
    - Inputs: `zones.json`, `crack.json`, ensemble model file
    - Output: `riskmap.json` containing per-zone FoS (`factor_of_safety`) and derived `risk_level`.

## Data Flow
1. DEM processing
   - Read DEM (GeoTIFF) and compute slope rasters.
   - Create geographic grid over DEM bounds using target cell size (meters -> rows/cols by approximate meters per degree).
   - Aggregate slope rasters over each zone polygon to compute:
     - `slope_angle_deg` (mean)
     - `slope_height_m` (max 3x3 height)
   - Save `zones.json` containing: bounds, rows, cols, cell size, and zones with polygons and features.

2. Crack probability
   - Load pretrained U-Net model from `crack_probability/`.
   - For each zone polygon, crop drone image area and infer crack probability; fallback to a single score if image lacks georeferencing.
   - Save `crack.json` with `{ zone_id -> crack_probability }`.

3. Ensemble FoS prediction
   - Merge DEM features and crack probabilities.
   - Apply feature engineering and scaling using artifacts saved within the model file (`.joblib`).
   - Predict FoS values; classify risk levels:
     - FoS < 1.0: critical
     - 1.0–1.5: high
     - 1.5–2.0: medium
     - 2.0–2.5: low
     - > 2.5: safe
   - Save `riskmap.json` with per-zone polygons, features, and outputs.

4. Renderer mapping
   - `DEMDronePipelineService` returns an object with:
     - `zones`: each with `coordinates` (polygon), `riskLevel`, and `fosResult` containing FoS and metadata.
     - `mineArea`: center and boundingBox computed from zone polygons for map fitting.
   - The renderer sets this object into `useRiskMapStore.currentRiskMap` and the overlay renders immediately.

## IPC Contract
- `risk-map:select-file` -> `{ success, data: { path } }` for selecting DEM or Drone files.
- `risk-map:generate-from-dem-drone` with payload `{ demPath, dronePath, options }` returns `{ success, data: riskMap }`.
  - `options.cellSizeM` (default 100) controls grid resolution.

## Persistence
- On successful generation, `ipc-handlers.ts` persists the risk map via `DataService.createRiskMap(result)` if available.

## Error Handling & Logging
- Each pipeline step logs stderr/stdout codes. Errors are bubbled to IPC and logged via `DataService.createLog` with module `DEMDronePipeline` or `IPC`.

## Performance Considerations
- Per-zone raster windows are computed by bounds; large zone counts benefit from coarse cell sizes.
- U-Net inference is executed per zone (if georeferenced). For very dense grids, consider batching or downsampling.

## Extensibility
- Additional features can be added to `ensemble_predict.py` feature engineering.
- Alternate grid schemes (e.g., irregular polygons) can be supported by replacing `latlon_grid` and `aggregate_zone_stats`.
- Scheduler integration can call `risk-map:generate-from-dem-drone` on intervals.

## Known Type Notes
- Renderer types intentionally use `any` in places to accommodate existing view components (`RiskMapOverlay.tsx`) referencing `mineArea.boundingBox` and `fosResult.fosValue`, which differ from `src/shared/types.ts` in naming. Normalization can be added later.
