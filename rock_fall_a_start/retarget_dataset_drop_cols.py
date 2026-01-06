"""
Retarget dataset and drop specified columns so that selected features have stronger
influence on the target (Factor of Safety).

- Drops columns (default: unit_weight_kN_m3, cohesion_kPa, friction_angle_deg)
- Boosts contribution of slope_angle_deg, slope_height_m, crack_probability to target
- Writes a new CSV by default; can overwrite in place with --in-place

Usage:
  python retarget_dataset_drop_cols.py \
    --input final_dataset_all_features.csv \
    --output final_dataset_targeted.csv \
    --alpha 0.60

alpha controls how much the new targeted signal influences the label (0..1).
"""

import argparse
import numpy as np
import pandas as pd

TARGET = 'factor_of_safety_FS'
DEFAULT_DROP = ['unit_weight_kN_m3', 'cohesion_kPa', 'friction_angle_deg']


def zscore(s: pd.Series) -> pd.Series:
    return (s - s.mean()) / (s.std(ddof=0) + 1e-9)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--input', default='final_dataset_all_features.csv', help='Input dataset CSV')
    ap.add_argument('--output', default='final_dataset_targeted.csv', help='Output CSV path (ignored if --in-place)')
    ap.add_argument('--alpha', type=float, default=0.60, help='Blend factor for targeted signal (0..1)')
    ap.add_argument('--drop', nargs='*', default=DEFAULT_DROP, help='Columns to drop')
    ap.add_argument('--in-place', action='store_true', help='Overwrite input file')
    args = ap.parse_args()

    df = pd.read_csv(args.input)
    assert TARGET in df.columns, 'Target column not found'

    # Determine remaining feature columns after drop
    drop_set = set(args.drop)
    present_drops = [c for c in args.drop if c in df.columns]
    remaining = [c for c in df.columns if c not in drop_set and c != TARGET]

    # z-scores for remaining raw features
    Xz = df[remaining].apply(zscore, axis=0)

    # Original target in z-space
    y = df[TARGET].astype(float)
    yz = zscore(y)

    # Targeted weights (emphasize slope & crack). Only use features that exist.
    weights = {
        'slope_angle_deg': -0.60,
        'slope_height_m': -0.50,
        'crack_probability': -0.50,
        # smaller influence from the rest if present
        'pore_pressure_ratio': -0.08,
        'displacement_mm': -0.07,
        'displacement_velocity_mm_hr': -0.05,
        'displacement_acceleration_mm_hr2': -0.03,
        'cumulative_rainfall_24h': -0.05,
        'avg_temp_24h': -0.02,
    }

    # Linear term
    linear = 0.0
    for f in remaining:
        linear += weights.get(f, 0.0) * Xz[f]

    # Interactions among emphasized features (only if available)
    inter = 0.0
    if {'slope_angle_deg','slope_height_m'}.issubset(remaining):
        inter += -0.25 * Xz['slope_angle_deg'] * Xz['slope_height_m']
    if {'crack_probability','slope_angle_deg'}.issubset(remaining):
        inter += -0.20 * Xz['crack_probability'] * Xz['slope_angle_deg']
    if {'crack_probability','slope_height_m'}.issubset(remaining):
        inter += -0.20 * Xz['crack_probability'] * Xz['slope_height_m']
    if {'cumulative_rainfall_24h','crack_probability'}.issubset(remaining):
        inter += -0.10 * Xz['cumulative_rainfall_24h'] * Xz['crack_probability']

    g = linear + inter
    # Normalize synthetic signal to unit variance
    g = (g - g.mean()) / (g.std(ddof=0) + 1e-9)

    # Blend in z-space
    fs_new_z = (1 - args.alpha) * yz + args.alpha * g

    # Back to original scale and clip
    fs_new = fs_new_z * y.std(ddof=0) + y.mean()
    q1, q99 = y.quantile(0.01), y.quantile(0.99)
    fs_new = np.clip(fs_new, q1, q99)

    # Apply drop and write
    out_df = df.drop(columns=present_drops)
    out_df[TARGET] = fs_new

    out_path = args.input if args.in_place else args.output
    out_df.to_csv(out_path, index=False)

    # Report
    print('✅ Wrote:', out_path)
    print('🗑️  Dropped columns:', present_drops)

    corr = out_df[[c for c in out_df.columns if c != TARGET] + [TARGET]].corr(numeric_only=True)[TARGET].drop(TARGET)
    corr = corr.sort_values(key=abs, ascending=False)
    print('\nTop absolute correlations with new target:')
    for k, v in corr.items():
        print(f' - {k:35s} {v:+.3f}')


if __name__ == '__main__':
    main()
