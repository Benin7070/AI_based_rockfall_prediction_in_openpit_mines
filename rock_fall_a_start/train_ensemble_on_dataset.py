"""
Train the High-Accuracy Ensemble on a specified dataset path and save the model.
Non-destructive to existing code in high_accuracy_model.py.

Usage:
    python train_ensemble_on_dataset.py --input final_dataset_all_features.csv --output high_accuracy_rockfall_model.joblib
"""

import argparse
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import RobustScaler
from high_accuracy_model import HighAccuracyRockfallPredictor


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--input', default='final_dataset.csv', help='Dataset CSV path')
    ap.add_argument('--output', default='high_accuracy_rockfall_model.joblib', help='Output joblib path')
    ap.add_argument('--n_features', type=int, default=20, help='Top engineered features to select')
    args = ap.parse_args()

    predictor = HighAccuracyRockfallPredictor()
    df = predictor.load_and_prepare_data(args.input)

    X = df[predictor.feature_names]
    y = df[predictor.target_name]

    X_engineered = predictor.advanced_feature_engineering(X)
    X_selected = predictor.select_best_features(X_engineered, y, n_features=args.n_features)

    predictor.scaler = RobustScaler()
    X_scaled = predictor.scaler.fit_transform(X_selected)
    X_scaled = pd.DataFrame(X_scaled, columns=X_selected.columns)

    X_train, X_test, y_train, y_test = train_test_split(
        X_scaled, y, test_size=0.2, random_state=42
    )

    predictor.train_individual_models(X_train, X_test, y_train, y_test)
    predictor.create_ensemble_model(X_train, X_test, y_train, y_test)
    predictor.cross_validate_model(X_scaled, y)
    predictor.evaluate_final_model(X_test, y_test)

    predictor.save_model(args.output)
    print('\n✅ Training complete. Saved model to', args.output)


if __name__ == '__main__':
    main()
