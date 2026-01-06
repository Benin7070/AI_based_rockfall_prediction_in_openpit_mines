#!/usr/bin/env python3
"""
Ensemble Predictor (High-Accuracy Model) for DEM+Drone Zones

Inputs:
  --zones_json <path_to_zones_json>      # from dem_processor.py (contains polygon, slope_angle_deg, slope_height_m)
  --crack_json <path_to_crack_json>      # from crack_zone_predictor.py (zone -> crack_probability)
  --model <path_to_joblib>               # default: ../rock_fall_a_start/high_accuracy_rockfall_model.joblib
  --output <path_to_output_json>

Optional per-run feature constants (applied to all zones unless specified otherwise):
  --unit_weight_kN_m3 22.0
  --cohesion_kPa 25.0
  --friction_angle_deg 32.0
  --pore_pressure_ratio 0.3
  --displacement_mm 0.2
  --displacement_velocity_mm_hr 0.0
  --displacement_acceleration_mm_hr2 0.0
  --cumulative_rainfall_24h 10.0
  --avg_temp_24h 25.0

Output JSON:
{
  "zones": [
    {
      "id": str,
      "polygon": [[lat, lon], ...],
      "features": { ... input features incl. crack_probability, slope_*, ... },
      "factor_of_safety": float,
      "risk_level": "safe|low|medium|high|critical"
    }, ...
  ]
}
"""
import argparse
import json
import os
from typing import Any, Dict, List

import numpy as np
import pandas as pd
import joblib


def advanced_feature_engineering(X: pd.DataFrame) -> pd.DataFrame:
    X_eng = X.copy()
    # Stability ratios
    if set(['cohesion_kPa','unit_weight_kN_m3','slope_height_m','slope_angle_deg']).issubset(X.columns):
        X_eng['stability_ratio'] = X['cohesion_kPa'] / (X['unit_weight_kN_m3'] * X['slope_height_m'] * np.sin(np.radians(X['slope_angle_deg']).replace(0, np.nan)))
        X_eng['stability_ratio'] = X_eng['stability_ratio'].replace([np.inf, -np.inf], np.nan).fillna(0)
    if set(['friction_angle_deg','slope_angle_deg']).issubset(X.columns):
        X_eng['friction_slope_ratio'] = X['friction_angle_deg'] / X['slope_angle_deg'].replace(0, np.nan)
        X_eng['friction_slope_ratio'] = X_eng['friction_slope_ratio'].replace([np.inf, -np.inf], np.nan).fillna(0)
    # Geometric
    if 'slope_angle_deg' in X.columns:
        X_eng['slope_steepness'] = np.tan(np.radians(X['slope_angle_deg']))
    if set(['slope_height_m','slope_angle_deg']).issubset(X.columns):
        X_eng['height_angle_product'] = X['slope_height_m'] * X['slope_angle_deg']
    # Risk combos
    if set(['crack_probability','pore_pressure_ratio']).issubset(X.columns):
        X_eng['total_risk_factor'] = X['crack_probability'] * X['pore_pressure_ratio']
    if set(['pore_pressure_ratio','crack_probability','cumulative_rainfall_24h']).issubset(X.columns):
        X_eng['water_crack_interaction'] = X['pore_pressure_ratio'] * X['crack_probability'] * X['cumulative_rainfall_24h']
    # Displacement indicators
    if set(['displacement_velocity_mm_hr','displacement_acceleration_mm_hr2']).issubset(X.columns):
        X_eng['displacement_trend'] = X['displacement_velocity_mm_hr'] + X['displacement_acceleration_mm_hr2']
    if set(['displacement_mm','displacement_velocity_mm_hr']).issubset(X.columns):
        X_eng['displacement_severity'] = X['displacement_mm'] * (1 + X['displacement_velocity_mm_hr'].abs())
    # Environmental
    if set(['cumulative_rainfall_24h','avg_temp_24h']).issubset(X.columns):
        X_eng['weather_stress'] = X['cumulative_rainfall_24h'] / (X['avg_temp_24h'] + 1)
    if set(['avg_temp_24h','unit_weight_kN_m3']).issubset(X.columns):
        X_eng['thermal_expansion'] = X['avg_temp_24h'] * X['unit_weight_kN_m3']
    # Material strength
    if set(['cohesion_kPa','pore_pressure_ratio','crack_probability']).issubset(X.columns):
        X_eng['effective_cohesion'] = X['cohesion_kPa'] * (1 - X['pore_pressure_ratio']) * (1 - X['crack_probability'])
    if set(['friction_angle_deg','pore_pressure_ratio']).issubset(X.columns):
        X_eng['effective_friction'] = X['friction_angle_deg'] * (1 - X['pore_pressure_ratio'] * 0.5)
    return X_eng


def risk_level_from_fos(f: float) -> str:
    if f < 1.0:
        return 'critical'
    if f < 1.5:
        return 'high'
    if f < 2.0:
        return 'medium'
    if f < 2.5:
        return 'low'
    return 'safe'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--zones_json', required=True)
    ap.add_argument('--crack_json', required=True)
    ap.add_argument('--model', default=os.path.join('..', 'rock_fall_a_start', 'high_accuracy_rockfall_model.joblib'))
    ap.add_argument('--output', required=True)
    # Feature defaults
    ap.add_argument('--unit_weight_kN_m3', type=float, default=22.0)
    ap.add_argument('--cohesion_kPa', type=float, default=25.0)
    ap.add_argument('--friction_angle_deg', type=float, default=32.0)
    ap.add_argument('--pore_pressure_ratio', type=float, default=0.3)
    ap.add_argument('--displacement_mm', type=float, default=0.2)
    ap.add_argument('--displacement_velocity_mm_hr', type=float, default=0.0)
    ap.add_argument('--displacement_acceleration_mm_hr2', type=float, default=0.0)
    ap.add_argument('--cumulative_rainfall_24h', type=float, default=10.0)
    ap.add_argument('--avg_temp_24h', type=float, default=25.0)

    args = ap.parse_args()

    with open(args.zones_json, 'r', encoding='utf-8') as f:
        zones_data = json.load(f)
    with open(args.crack_json, 'r', encoding='utf-8') as f:
        crack_data = json.load(f)

    crack_map = {z['id']: z['crack_probability'] for z in crack_data.get('zone_crack', [])}

    rows = []
    meta = []
    for z in zones_data.get('zones', []):
        zid = z['id']
        row = {
            'zone_id': zid,
            'slope_angle_deg': float(z.get('slope_angle_deg', 0.0)),
            'slope_height_m': float(z.get('slope_height_m', 0.0)),
            'crack_probability': float(crack_map.get(zid, 0.0)),
            'unit_weight_kN_m3': args.unit_weight_kN_m3,
            'cohesion_kPa': args.cohesion_kPa,
            'friction_angle_deg': args.friction_angle_deg,
            'pore_pressure_ratio': args.pore_pressure_ratio,
            'displacement_mm': args.displacement_mm,
            'displacement_velocity_mm_hr': args.displacement_velocity_mm_hr,
            'displacement_acceleration_mm_hr2': args.displacement_acceleration_mm_hr2,
            'cumulative_rainfall_24h': args.cumulative_rainfall_24h,
            'avg_temp_24h': args.avg_temp_24h,
        }
        rows.append(row)
        meta.append({
            'id': zid,
            'polygon': z.get('polygon'),
            'features': row.copy(),
        })

    df = pd.DataFrame(rows)

    model_data = joblib.load(args.model)
    # Ensure feature engineering & selection
    X_eng = advanced_feature_engineering(df.drop(columns=['zone_id']))
    best_features = model_data.get('best_features', list(X_eng.columns))
    best_features = [f for f in best_features if f in X_eng.columns]
    X_sel = X_eng[best_features]

    scaler = model_data['scaler']
    X_scaled = scaler.transform(X_sel)

    # Base model predictions
    ensemble_preds = []
    base_models = model_data['ensemble_model']['base_models']
    for name in base_models:
        model_obj = model_data['models'][name]['model']
        pred = model_obj.predict(X_scaled)
        ensemble_preds.append(pred)
    import numpy as np
    ensemble_features = np.column_stack(ensemble_preds)

    meta_learner = model_data['ensemble_model']['meta_learner']
    fos_values = meta_learner.predict(ensemble_features)

    out_zones: List[Dict[str, Any]] = []
    for i, m in enumerate(meta):
        fos = float(fos_values[i])
        out_zones.append({
            'id': m['id'],
            'polygon': m['polygon'],
            'features': m['features'],
            'factor_of_safety': fos,
            'risk_level': risk_level_from_fos(fos)
        })

    out = {
        'rows': zones_data.get('rows'),
        'cols': zones_data.get('cols'),
        'cell_size_m': zones_data.get('cell_size_m'),
        'zones': out_zones
    }

    os.makedirs(os.path.dirname(args.output), exist_ok=True)
    with open(args.output, 'w', encoding='utf-8') as f:
        json.dump(out, f)


if __name__ == '__main__':
    main()
