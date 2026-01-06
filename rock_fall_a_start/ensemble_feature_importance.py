"""
Compute feature importance for the High-Accuracy Ensemble model
using permutation importance on the RAW 12 input features.

Output:
- ensemble_feature_importance.png: bar chart similar to model_results.png
- Printed table of importances (normalized to sum=1)

Usage:
    python ensemble_feature_importance.py
"""

import warnings
warnings.filterwarnings("ignore")

import numpy as np
import pandas as pd
import joblib
import matplotlib.pyplot as plt
from sklearn.inspection import permutation_importance
from sklearn.metrics import r2_score
import argparse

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


def advanced_feature_engineering(X: pd.DataFrame) -> pd.DataFrame:
    """Feature engineering used by the high-accuracy model.
    Robust to missing raw columns: each engineered feature is added only if
    its required inputs exist in X.
    """
    X_eng = X.copy()
    cols = set(X.columns)

    def add(name, value):
        if name not in X_eng.columns:
            X_eng[name] = value

    # Stability ratios
    if {'cohesion_kPa', 'unit_weight_kN_m3', 'slope_height_m', 'slope_angle_deg'}.issubset(cols):
        add('stability_ratio', X['cohesion_kPa'] / (X['unit_weight_kN_m3'] * X['slope_height_m'] * np.sin(np.radians(X['slope_angle_deg']))))
    if {'friction_angle_deg', 'slope_angle_deg'}.issubset(cols):
        add('friction_slope_ratio', X['friction_angle_deg'] / X['slope_angle_deg'])

    # Geometric factors
    if 'slope_angle_deg' in cols:
        add('slope_steepness', np.tan(np.radians(X['slope_angle_deg'])))
    if {'slope_height_m', 'slope_angle_deg'}.issubset(cols):
        add('height_angle_product', X['slope_height_m'] * X['slope_angle_deg'])

    # Risk combinations
    if {'crack_probability', 'pore_pressure_ratio'}.issubset(cols):
        add('total_risk_factor', X['crack_probability'] * X['pore_pressure_ratio'])
    if {'pore_pressure_ratio', 'crack_probability', 'cumulative_rainfall_24h'}.issubset(cols):
        add('water_crack_interaction', X['pore_pressure_ratio'] * X['crack_probability'] * X['cumulative_rainfall_24h'])

    # Displacement indicators
    if {'displacement_velocity_mm_hr', 'displacement_acceleration_mm_hr2'}.issubset(cols):
        add('displacement_trend', X['displacement_velocity_mm_hr'] + X['displacement_acceleration_mm_hr2'])
    if {'displacement_mm', 'displacement_velocity_mm_hr'}.issubset(cols):
        add('displacement_severity', X['displacement_mm'] * (1 + abs(X['displacement_velocity_mm_hr'])))

    # Environmental stress
    if {'cumulative_rainfall_24h', 'avg_temp_24h'}.issubset(cols):
        add('weather_stress', X['cumulative_rainfall_24h'] / (X['avg_temp_24h'] + 1))
    if {'avg_temp_24h', 'unit_weight_kN_m3'}.issubset(cols):
        add('thermal_expansion', X['avg_temp_24h'] * X['unit_weight_kN_m3'])

    # Material strength indicators
    if {'cohesion_kPa', 'pore_pressure_ratio', 'crack_probability'}.issubset(cols):
        add('effective_cohesion', X['cohesion_kPa'] * (1 - X['pore_pressure_ratio']) * (1 - X['crack_probability']))
    if {'friction_angle_deg', 'pore_pressure_ratio'}.issubset(cols):
        add('effective_friction', X['friction_angle_deg'] * (1 - X['pore_pressure_ratio'] * 0.5))

    return X_eng


class EnsembleWrapper:
    """Minimal wrapper exposing fit(...) and predict(X) for permutation_importance.
    X must be a DataFrame or ndarray of RAW features.
    """

    def __init__(self, model_data: dict):
        self.model_data = model_data
        self.raw_features = model_data.get('feature_names', RAW_FEATURES)
        self.best_features = model_data['best_features']
        self.scaler = model_data['scaler']
        self.base_model_names = model_data['ensemble_model']['base_models']
        self.base_models = {name: model_data['models'][name]['model'] for name in self.base_model_names}
        self.meta = model_data['ensemble_model']['meta_learner']
        self.fitted_ = True

    def fit(self, X=None, y=None):
        # No training required; this exists to satisfy sklearn's estimator interface
        self.fitted_ = True
        return self

    def predict(self, X):
        # Ensure DataFrame with raw feature names
        if isinstance(X, np.ndarray):
            X_df = pd.DataFrame(X, columns=self.raw_features)
        else:
            X_df = X.copy()

        # Feature engineering -> select -> scale
        X_eng = advanced_feature_engineering(X_df)
        X_sel = X_eng[self.best_features]
        X_scaled = self.scaler.transform(X_sel)

        # Base model predictions -> stack -> meta prediction
        preds = []
        for name in self.base_model_names:
            model = self.base_models[name]
            preds.append(model.predict(X_scaled))
        ensemble_features = np.column_stack(preds)
        final_pred = self.meta.predict(ensemble_features)
        return final_pred



def main():
    print("🔍 Computing permutation-based feature importance for the ensemble model...")

    # Args
    ap = argparse.ArgumentParser()
    ap.add_argument('--input', default='final_dataset.csv', help='Dataset CSV path')
    ap.add_argument('--model', default='high_accuracy_rockfall_model.joblib', help='Saved ensemble model path')
    args = ap.parse_args()

    # Load data and model
    df = pd.read_csv(args.input)
    y = df['factor_of_safety_FS'].values

    model_data = joblib.load(args.model)
    wrapper = EnsembleWrapper(model_data)

    # Use the model's expected raw features; intersect with dataset columns
    features = [f for f in wrapper.raw_features if f in df.columns]
    if len(features) == 0:
        raise ValueError("No overlap between model's expected features and dataset columns.")
    X_raw = df[features].copy()

    # Baseline score
    baseline_pred = wrapper.predict(X_raw)
    baseline_r2 = r2_score(y, baseline_pred)
    print(f"✅ Baseline R²: {baseline_r2:.4f}")

    # Permutation importance on RAW features
    print("🔄 Running permutation importance (this may take a minute)...")
    result = permutation_importance(
        wrapper,
        X_raw,
        y,
        scoring='r2',
        n_repeats=10,
        random_state=42,
        n_jobs=-1
    )

    # Convert to positive importances and normalize to sum=1 (like RF feature_importances_)
    importances_mean = np.maximum(0, result.importances_mean)
    if importances_mean.sum() > 0:
        importances_norm = importances_mean / importances_mean.sum()
    else:
        importances_norm = importances_mean

    fi_df = pd.DataFrame({
        'feature': features,
        'importance': importances_norm
    }).sort_values('importance', ascending=True)

    # Print table (top to bottom)
    print("\n📊 Feature Importance (normalized, sum=1):")
    for feat, imp in fi_df.sort_values('importance', ascending=False).values:
        print(f" - {feat}: {imp:.3f}")

    # Plot similar style to model_results.png
    plt.figure(figsize=(10, 6))
    plt.barh(range(len(fi_df)), fi_df['importance'].values, color='skyblue')
    plt.yticks(range(len(fi_df)), fi_df['feature'].values)
    plt.xlabel('Feature Importance (Permutation, normalized)')
    plt.title('Ensemble Feature Importance (Raw Features)')
    plt.grid(True, axis='x', alpha=0.3)
    plt.tight_layout()
    plt.savefig('ensemble_feature_importance.png', dpi=300, bbox_inches='tight')
    print("\n💾 Saved plot to 'ensemble_feature_importance.png'")


if __name__ == '__main__':
    main()
