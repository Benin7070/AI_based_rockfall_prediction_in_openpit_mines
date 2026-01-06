"""
High-Accuracy Rockfall Prediction Model
Advanced ensemble model with feature engineering and optimization
"""

import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.model_selection import train_test_split, cross_val_score, GridSearchCV, StratifiedKFold
from sklearn.preprocessing import StandardScaler, RobustScaler, PolynomialFeatures
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor, ExtraTreesRegressor
from sklearn.linear_model import Ridge, ElasticNet
from sklearn.svm import SVR
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score
import xgboost as xgb
import lightgbm as lgb
import joblib
import warnings
warnings.filterwarnings('ignore')

class HighAccuracyRockfallPredictor:
    def __init__(self):
        """Initialize the high-accuracy predictor"""
        self.models = {}
        self.ensemble_model = None
        self.scaler = None
        self.feature_engineer = None
        self.feature_names = None
        self.target_name = 'factor_of_safety_FS'
        self.best_features = None
        
    def load_and_prepare_data(self, data_path='final_dataset.csv'):
        """Load and prepare data with advanced preprocessing"""
        print("📂 Loading dataset...")
        self.df = pd.read_csv(data_path)
        print(f"✅ Loaded {len(self.df)} samples with {len(self.df.columns)} features")
        
        # Identify features and target
        self.feature_names = [col for col in self.df.columns if col != self.target_name]
        print(f"🎯 Target: {self.target_name}")
        print(f"📊 Features: {self.feature_names}")
        
        return self.df
    
    def advanced_feature_engineering(self, X):
        """Create advanced engineered features"""
        print("🔧 Engineering advanced features...")
        
        X_eng = X.copy()
        cols = set(X.columns)

        # Helpers
        def add(name, value):
            if name not in X_eng.columns:
                X_eng[name] = value

        # Stability ratios
        if {'cohesion_kPa', 'unit_weight_kN_m3', 'slope_height_m', 'slope_angle_deg'}.issubset(cols):
            add('stability_ratio', X['cohesion_kPa'] / (X['unit_weight_kN_m3'] * X['slope_height_m'] * np.sin(np.radians(X['slope_angle_deg']))))
        if {'friction_angle_deg', 'slope_angle_deg'}.issubset(cols):
            add('friction_slope_ratio', X['friction_angle_deg'] / X['slope_angle_deg'])
        
        # Geometric factors
        if {'slope_angle_deg'}.issubset(cols):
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
        
        print(f"✅ Created {len(X_eng.columns) - len(X.columns)} new features")
        return X_eng
    
    def select_best_features(self, X, y, n_features=20):
        """Select best features using multiple methods"""
        print(f"🎯 Selecting top {n_features} features...")
        
        from sklearn.feature_selection import SelectKBest, f_regression, RFE
        from sklearn.ensemble import RandomForestRegressor
        
        # Method 1: Statistical selection
        selector_stats = SelectKBest(score_func=f_regression, k=n_features)
        selector_stats.fit(X, y)
        stats_features = X.columns[selector_stats.get_support()].tolist()
        
        # Method 2: Random Forest importance
        rf_selector = RandomForestRegressor(n_estimators=100, random_state=42)
        rf_selector.fit(X, y)
        feature_importance = pd.DataFrame({
            'feature': X.columns,
            'importance': rf_selector.feature_importances_
        }).sort_values('importance', ascending=False)
        rf_features = feature_importance.head(n_features)['feature'].tolist()
        
        # Method 3: Recursive Feature Elimination
        rfe_selector = RFE(RandomForestRegressor(n_estimators=50, random_state=42), n_features_to_select=n_features)
        rfe_selector.fit(X, y)
        rfe_features = X.columns[rfe_selector.support_].tolist()
        
        # Combine and rank features
        all_selected = stats_features + rf_features + rfe_features
        feature_counts = pd.Series(all_selected).value_counts()
        
        # Select features that appear in multiple methods
        self.best_features = feature_counts.head(n_features).index.tolist()
        
        print(f"✅ Selected features: {self.best_features}")
        return X[self.best_features]
    
    def train_individual_models(self, X_train, X_test, y_train, y_test):
        """Train multiple individual models"""
        print("🚀 Training individual models...")
        
        # Define models
        models_config = {
            'RandomForest': RandomForestRegressor(n_estimators=200, max_depth=15, random_state=42, n_jobs=-1),
            'XGBoost': xgb.XGBRegressor(n_estimators=200, max_depth=6, learning_rate=0.1, random_state=42),
            'LightGBM': lgb.LGBMRegressor(n_estimators=200, max_depth=6, learning_rate=0.1, random_state=42, verbose=-1),
            'GradientBoosting': GradientBoostingRegressor(n_estimators=200, max_depth=6, learning_rate=0.1, random_state=42),
            'ExtraTrees': ExtraTreesRegressor(n_estimators=200, max_depth=15, random_state=42, n_jobs=-1),
            'Ridge': Ridge(alpha=1.0),
            'ElasticNet': ElasticNet(alpha=0.1, l1_ratio=0.5, random_state=42)
        }
        
        results = {}
        
        for name, model in models_config.items():
            print(f"  Training {name}...")
            
            # Train model
            model.fit(X_train, y_train)
            
            # Predictions
            train_pred = model.predict(X_train)
            test_pred = model.predict(X_test)
            
            # Metrics
            train_r2 = r2_score(y_train, train_pred)
            test_r2 = r2_score(y_test, test_pred)
            test_rmse = np.sqrt(mean_squared_error(y_test, test_pred))
            test_mae = mean_absolute_error(y_test, test_pred)
            
            results[name] = {
                'model': model,
                'train_r2': train_r2,
                'test_r2': test_r2,
                'test_rmse': test_rmse,
                'test_mae': test_mae,
                'predictions': test_pred
            }
            
            print(f"    {name}: R²={test_r2:.4f}, RMSE={test_rmse:.4f}")
        
        self.models = results
        return results
    
    def create_ensemble_model(self, X_train, X_test, y_train, y_test):
        """Create ensemble model from best performers"""
        print("🎭 Creating ensemble model...")
        
        # Select top 5 models based on test R²
        model_performance = [(name, results['test_r2']) for name, results in self.models.items()]
        model_performance.sort(key=lambda x: x[1], reverse=True)
        top_models = [name for name, _ in model_performance[:5]]
        
        print(f"  Selected models: {top_models}")
        
        # Create ensemble predictions
        ensemble_train_preds = []
        ensemble_test_preds = []
        
        for model_name in top_models:
            model = self.models[model_name]['model']
            ensemble_train_preds.append(model.predict(X_train))
            ensemble_test_preds.append(model.predict(X_test))
        
        # Stack predictions
        ensemble_train = np.column_stack(ensemble_train_preds)
        ensemble_test = np.column_stack(ensemble_test_preds)
        
        # Train meta-learner
        from sklearn.linear_model import LinearRegression
        meta_learner = LinearRegression()
        meta_learner.fit(ensemble_train, y_train)
        
        # Final predictions
        final_train_pred = meta_learner.predict(ensemble_train)
        final_test_pred = meta_learner.predict(ensemble_test)
        
        # Metrics
        ensemble_train_r2 = r2_score(y_train, final_train_pred)
        ensemble_test_r2 = r2_score(y_test, final_test_pred)
        ensemble_rmse = np.sqrt(mean_squared_error(y_test, final_test_pred))
        ensemble_mae = mean_absolute_error(y_test, final_test_pred)
        
        self.ensemble_model = {
            'meta_learner': meta_learner,
            'base_models': top_models,
            'train_r2': ensemble_train_r2,
            'test_r2': ensemble_test_r2,
            'test_rmse': ensemble_rmse,
            'test_mae': ensemble_mae
        }
        
        print(f"✅ Ensemble R²: {ensemble_test_r2:.4f}, RMSE: {ensemble_rmse:.4f}")
        return self.ensemble_model
    
    def cross_validate_model(self, X, y, cv_folds=5):
        """Perform cross-validation"""
        print(f"🔄 Performing {cv_folds}-fold cross-validation...")
        
        # Use best individual model for CV
        best_model_name = max(self.models.keys(), key=lambda k: self.models[k]['test_r2'])
        best_model = self.models[best_model_name]['model']
        
        cv_scores = cross_val_score(best_model, X, y, cv=cv_folds, scoring='r2')
        
        print(f"✅ CV R² scores: {cv_scores}")
        print(f"✅ Mean CV R²: {cv_scores.mean():.4f} (±{cv_scores.std()*2:.4f})")
        
        return cv_scores
    
    def optimize_hyperparameters(self, X_train, y_train):
        """Optimize hyperparameters for best model"""
        print("⚙️ Optimizing hyperparameters...")
        
        # Focus on top 2 models
        model_performance = [(name, results['test_r2']) for name, results in self.models.items()]
        model_performance.sort(key=lambda x: x[1], reverse=True)
        top_2_models = [name for name, _ in model_performance[:2]]
        
        optimized_models = {}
        
        for model_name in top_2_models:
            print(f"  Optimizing {model_name}...")
            
            if model_name == 'RandomForest':
                param_grid = {
                    'n_estimators': [150, 200, 250],
                    'max_depth': [10, 15, 20],
                    'min_samples_split': [2, 5],
                    'min_samples_leaf': [1, 2]
                }
                base_model = RandomForestRegressor(random_state=42, n_jobs=-1)
                
            elif model_name == 'XGBoost':
                param_grid = {
                    'n_estimators': [150, 200, 250],
                    'max_depth': [4, 6, 8],
                    'learning_rate': [0.05, 0.1, 0.15],
                    'subsample': [0.8, 0.9, 1.0]
                }
                base_model = xgb.XGBRegressor(random_state=42)
                
            else:
                continue  # Skip other models for now
            
            # Grid search
            grid_search = GridSearchCV(
                base_model, param_grid, cv=3, scoring='r2', n_jobs=-1, verbose=0
            )
            grid_search.fit(X_train, y_train)
            
            optimized_models[model_name] = {
                'model': grid_search.best_estimator_,
                'best_params': grid_search.best_params_,
                'best_score': grid_search.best_score_
            }
            
            print(f"    Best {model_name} CV score: {grid_search.best_score_:.4f}")
            print(f"    Best params: {grid_search.best_params_}")
        
        return optimized_models
    
    def evaluate_final_model(self, X_test, y_test):
        """Evaluate the final ensemble model"""
        print("📊 Final model evaluation...")
        
        # Get ensemble predictions
        ensemble_preds = []
        for model_name in self.ensemble_model['base_models']:
            model = self.models[model_name]['model']
            ensemble_preds.append(model.predict(X_test))
        
        ensemble_features = np.column_stack(ensemble_preds)
        final_predictions = self.ensemble_model['meta_learner'].predict(ensemble_features)
        
        # Detailed metrics
        r2 = r2_score(y_test, final_predictions)
        rmse = np.sqrt(mean_squared_error(y_test, final_predictions))
        mae = mean_absolute_error(y_test, final_predictions)
        
        # Safety classification accuracy
        def classify_safety(fs):
            if fs < 1.0: return 'Critical'
            elif fs < 1.5: return 'High Risk'
            elif fs < 2.0: return 'Moderate'
            else: return 'Safe'
        
        y_test_classes = [classify_safety(fs) for fs in y_test]
        pred_classes = [classify_safety(fs) for fs in final_predictions]
        
        from sklearn.metrics import classification_report
        class_report = classification_report(y_test_classes, pred_classes)
        
        print(f"✅ Final Model Performance:")
        print(f"   R² Score: {r2:.4f}")
        print(f"   RMSE: {rmse:.4f}")
        print(f"   MAE: {mae:.4f}")
        print(f"\n📋 Safety Classification Report:")
        print(class_report)
        
        return {
            'r2': r2, 'rmse': rmse, 'mae': mae,
            'predictions': final_predictions,
            'classification_report': class_report
        }
    
    def save_model(self, filepath='high_accuracy_rockfall_model.joblib'):
        """Save the complete model pipeline"""
        print(f"💾 Saving model to {filepath}...")
        
        model_package = {
            'scaler': self.scaler,
            'feature_names': self.feature_names,
            'best_features': self.best_features,
            'models': self.models,
            'ensemble_model': self.ensemble_model,
            'target_name': self.target_name
        }
        
        joblib.dump(model_package, filepath)
        print("✅ Model saved successfully!")
        
    def predict(self, X):
        """Make predictions with the ensemble model"""
        if self.ensemble_model is None:
            raise ValueError("Model not trained yet!")
        
        # Scale features
        X_scaled = self.scaler.transform(X[self.best_features])
        
        # Get predictions from base models
        ensemble_preds = []
        for model_name in self.ensemble_model['base_models']:
            model = self.models[model_name]['model']
            ensemble_preds.append(model.predict(X_scaled))
        
        # Meta-learner prediction
        ensemble_features = np.column_stack(ensemble_preds)
        final_prediction = self.ensemble_model['meta_learner'].predict(ensemble_features)
        
        return final_prediction

def main():
    """Main training pipeline for high-accuracy model"""
    print("🚀 HIGH-ACCURACY ROCKFALL PREDICTION MODEL")
    print("="*60)
    
    # Initialize predictor
    predictor = HighAccuracyRockfallPredictor()
    
    # Load and prepare data
    df = predictor.load_and_prepare_data()
    
    # Separate features and target
    X = df[predictor.feature_names]
    y = df[predictor.target_name]
    
    # Feature engineering
    X_engineered = predictor.advanced_feature_engineering(X)
    
    # Feature selection
    X_selected = predictor.select_best_features(X_engineered, y, n_features=20)
    
    # Scale features
    predictor.scaler = RobustScaler()
    X_scaled = predictor.scaler.fit_transform(X_selected)
    X_scaled = pd.DataFrame(X_scaled, columns=X_selected.columns)
    
    # Split data
    X_train, X_test, y_train, y_test = train_test_split(
        X_scaled, y, test_size=0.2, random_state=42
    )
    
    # Train individual models
    predictor.train_individual_models(X_train, X_test, y_train, y_test)
    
    # Create ensemble
    predictor.create_ensemble_model(X_train, X_test, y_train, y_test)
    
    # Cross-validation
    predictor.cross_validate_model(X_scaled, y)
    
    # Final evaluation
    final_results = predictor.evaluate_final_model(X_test, y_test)
    
    # Save model
    predictor.save_model()
    
    print("\n🎉 HIGH-ACCURACY MODEL TRAINING COMPLETE!")
    print("="*60)
    
    return predictor, final_results

if __name__ == "__main__":
    predictor, results = main()
