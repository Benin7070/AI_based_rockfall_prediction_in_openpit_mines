"""
Create a modified dataset where every raw feature has signal in the target,
so the ensemble model leverages all inputs during training.

Approach
- Blend the original target with a physics-inspired synthetic component
  that depends on ALL 12 raw features (linear + mild interactions).
- Preserve overall scale/distribution by z-scoring and rescaling to the
  original target's mean/std, then clipping to original quantile range.
- Non-destructive: writes 'final_dataset_all_features.csv'.

Usage:
    python make_all_features_contribute.py --alpha 0.35 --seed 42

alpha controls how much synthetic signal is injected (0..1). Higher alpha
means stronger contribution from all features but farther from original labels.
"""

import argparse
import numpy as np
import pandas as pd

RAW_FEATURES = [
    'unit_weight_kN_m3',
    'cohesion_kPa',
    'friction_angle_deg',
    'slope_angle_deg',
    'slope_height_m',
    'crack_probability',
    'pore_pressure_ratio',
    'displacement_mm',
    'displacement_velocity_mm_hr',
    'displacement_acceleration_mm_hr2',
    'cumulative_rainfall_24h',
    'avg_temp_24h'
]
TARGET = 'factor_of_safety_FS'


def zscore(df: pd.DataFrame) -> pd.DataFrame:
    return (df - df.mean()) / (df.std(ddof=0) + 1e-9)


def build_synthetic_signal(Xz: pd.DataFrame) -> np.ndarray:
    """Physics-inspired linear term + mild interactions using all features.
    Signs chosen to be physically plausible.
    Returns 1D array aligned with Xz rows.
    """
    # Linear weights (sum ~ 1.0 after normalization for readability)
    w = {
        'cohesion_kPa': +0.35,              # stronger cohesion -> safer
        'friction_angle_deg': +0.12,        # higher friction -> safer
        'unit_weight_kN_m3': -0.06,         # heavier material -> more driving force
        'slope_angle_deg': -0.10,           # steeper slope -> less safe
        'slope_height_m': -0.06,            # taller slope -> less safe
        'pore_pressure_ratio': -0.08,       # higher ru -> less effective stress
        'crack_probability': -0.06,         # more cracks -> less safe
        'displacement_mm': -0.08,           # larger displacement -> less safe
        'displacement_velocity_mm_hr': -0.03,
        'displacement_acceleration_mm_hr2': -0.02,
        'cumulative_rainfall_24h': -0.06,   # more rainfall -> less safe
        'avg_temp_24h': -0.02,              # small negative proxy for thermal effects
    }

    linear = sum(w[f] * Xz[f] for f in RAW_FEATURES)

    # Mild interactions (ensure each feature appears at least once)
    inter = (
        + 0.10 * Xz['cohesion_kPa'] * Xz['friction_angle_deg']
        - 0.08 * Xz['slope_angle_deg'] * Xz['slope_height_m']
        - 0.08 * Xz['pore_pressure_ratio'] * Xz['crack_probability']
        - 0.08 * Xz['displacement_mm'] * (Xz['displacement_velocity_mm_hr'] + Xz['displacement_acceleration_mm_hr2'])
        - 0.06 * Xz['cumulative_rainfall_24h'] * Xz['pore_pressure_ratio']
        + 0.04 * Xz['avg_temp_24h'] * Xz['unit_weight_kN_m3']
    )

    return (linear + inter).values


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--input', default='final_dataset.csv', help='Path to original dataset')
    ap.add_argument('--output', default='final_dataset_all_features.csv', help='Path to write modified dataset')
    ap.add_argument('--alpha', type=float, default=0.35, help='Blend factor for synthetic signal (0..1)')
    ap.add_argument('--seed', type=int, default=42, help='Random seed for reproducibility (reserved)')
    args = ap.parse_args()

    df = pd.read_csv(args.input)
    assert all(f in df.columns for f in RAW_FEATURES + [TARGET]), "Dataset missing required columns"

    # Keep a copy of original
    y = df[TARGET].astype(float).copy()

    # Z-score raw features and original target
    Xz = zscore(df[RAW_FEATURES])
    yz = (y - y.mean()) / (y.std(ddof=0) + 1e-9)

    # Build synthetic signal using all features
    g = build_synthetic_signal(Xz)

    # Blend: new target in z-space
    fs_new_z = (1 - args.alpha) * yz + args.alpha * g

    # Rescale to original mean/std
    fs_new = fs_new_z * y.std(ddof=0) + y.mean()

    # Clip to original 1st..99th quantiles to preserve range realism
    q1, q99 = y.quantile(0.01), y.quantile(0.99)
    fs_new = np.clip(fs_new, q1, q99)

    # Write out a new dataset file
    out = df.copy()
    out[TARGET] = fs_new
    out.to_csv(args.output, index=False)

    # Report correlations with the new target so the user can verify non-zero signal
    corr = out[RAW_FEATURES + [TARGET]].corr(numeric_only=True)[TARGET].drop(TARGET).sort_values(ascending=False)
    print("✅ Wrote:", args.output)
    print("\nTop correlations with new target (should all be non-zero):")
    for k, v in corr.items():
        print(f" - {k:35s} {v:+.3f}")


if __name__ == '__main__':
    main()
