# Requirements: DEM + Drone Risk Map Integration

## Functional Requirements
- **DEM upload/selection**: User selects a DEM GeoTIFF.
- **Drone image upload/selection**: User selects a drone image (GeoTIFF/JPG/PNG).
- **Zone grid generation**: DEM bounds are divided into zones based on a configurable `cellSizeM` (default 100m).
- **Slope feature extraction**: For each zone, compute `slope_angle_deg` and `slope_height_m`.
- **Crack probability inference**: For each zone, compute `crack_probability` using the pretrained U-Net model in `crack_probability/`.
- **FoS prediction**: Use the high-accuracy ensemble model from `rock_fall_a_start/` to predict FoS per zone and classify risk levels.
- **Visualization**: Display zones with FoS-based color coding on the Risk Map tab, with popups for details.
- **Persistence**: Save generated risk maps in the app database. Support import/export via existing services.

## Non-Functional Requirements
- **Performance**: Handle DEMs up to several thousand pixels per side. Provide reasonable throughput by choosing suitable cell sizes and avoiding excessive per-zone overhead.
- **Reliability**: Error handling and logging at each pipeline step. IPC should return clear errors.
- **Security**: Do not embed API keys. Model paths should be configurable without exposing sensitive info.
- **Portability**: Pipeline uses Python 3.9+ with TensorFlow CPU acceptable. GPU optional.

## Dependencies
- **Python**: 3.9+
- **Python packages**:
  - rasterio
  - numpy
  - scipy
  - pillow
  - tensorflow (2.x)
  - pandas
  - joblib
- **Node/Electron**: Already present in the project.

## Models & File Locations
- **U-Net weights**: `crack_probability/best_unet_model.h5` (default). Can be overridden via `options.modelPaths.crackModel` in the pipeline.
- **Ensemble model**: `rock_fall_a_start/high_accuracy_rockfall_model.joblib` (default). Override via `options.modelPaths.ensembleModel`.

## Configuration
- **Pipeline options** (passed via IPC):
  - `cellSizeM`: number (default 100)
  - Optional per-run constants (applied to all zones):
    - `unit_weight_kN_m3`, `cohesion_kPa`, `friction_angle_deg`
    - `pore_pressure_ratio`, `displacement_mm`, `displacement_velocity_mm_hr`, `displacement_acceleration_mm_hr2`
    - `cumulative_rainfall_24h`, `avg_temp_24h`

## Usage Flow
1. Open Risk Map tab.
2. Click "Select DEM" and "Select Drone" to choose files.
3. Optionally adjust Cell Size (m).
4. Click "Generate from DEM & Drone".
5. View the map overlay; click zones for FoS details.
6. Optionally export risk map or sync to main map zones via existing UI.

## Error Handling
- Missing or invalid files -> IPC error response with message.
- Python script errors -> logged and surfaced in IPC error message.
- Missing models -> guidance: place files under the default folders or specify `options.modelPaths`.

## Installation Steps
1. Install Python 3.9+ and ensure `python` is on PATH (Windows) or `python3` on macOS/Linux. Alternatively set `PYTHON_EXE` environment variable.
2. Create a Python virtual environment (recommended) and install packages:
   ```bash
   pip install rasterio numpy scipy pillow tensorflow pandas joblib
   ```
3. Place your trained models:
   - U-Net: `crack_probability/best_unet_model.h5`
   - Ensemble: `rock_fall_a_start/high_accuracy_rockfall_model.joblib`
4. Run the app. In the Risk Map tab, select DEM/Drone and run the pipeline.

## Notes
- DEM slope computation references the shared sample logic using `np.gradient` and `arctan` magnitude to degrees; height via local 3x3.
- If the drone image lacks georeferencing, the U-Net score is computed globally and applied to all zones.
