"""
GPU-Accelerated Random Forest Model for Rockfall Prediction
Using RAPIDS cuML for high-performance machine learning
"""

import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.model_selection import train_test_split, cross_val_score, GridSearchCV
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score, classification_report
from sklearn.ensemble import RandomForestRegressor
import joblib
import warnings
warnings.filterwarnings('ignore')

# GPU acceleration imports (fallback to CPU if not available)
try:
    import cudf
    import cuml
    from cuml.ensemble import RandomForestRegressor as cuRF
    from cuml.model_selection import train_test_split as cu_train_test_split
    from cuml.preprocessing import StandardScaler as cuStandardScaler
    GPU_AVAILABLE = True
    print("GPU acceleration (RAPIDS cuML) available!")
except ImportError:
    GPU_AVAILABLE = False
    print("GPU acceleration not available. Using CPU-based scikit-learn.")

class RockfallPredictor:
    def __init__(self, use_gpu=True):
        """Initialize the rockfall predictor"""
        self.use_gpu = use_gpu and GPU_AVAILABLE
        self.model = None
        self.scaler = None
        self.feature_names = None
        self.target_name = 'factor_of_safety_FS'
        self.model_trained = False
        
        print(f"Initializing predictor with {'GPU' if self.use_gpu else 'CPU'} acceleration")
    
    def load_data(self, data_path):
        """Load and prepare the dataset"""
        print(f"Loading data from {data_path}...")
        
        if self.use_gpu:
            self.df = cudf.read_csv(data_path)
            print(f"Data loaded to GPU memory: {self.df.shape}")
        else:
            self.df = pd.read_csv(data_path)
            print(f"Data loaded to CPU memory: {self.df.shape}")
        
        # Identify features and target
        self.feature_names = [col for col in self.df.columns if col != self.target_name]
        print(f"Target: {self.target_name}")
        print(f"Features ({len(self.feature_names)}): {self.feature_names}")
        
        return self.df
    
    def preprocess_data(self, test_size=0.2, random_state=42):
        """Preprocess the data for training"""
        print("\nPreprocessing data...")
        
        # Separate features and target
        X = self.df[self.feature_names]
        y = self.df[self.target_name]
        
        # Check for missing values
        if self.use_gpu:
            missing_count = X.isnull().sum().sum()
        else:
            missing_count = X.isnull().sum().sum()
        
        if missing_count > 0:
            print(f"⚠️  Found {missing_count} missing values. Filling with median...")
            if self.use_gpu:
                X = X.fillna(X.median())
            else:
                X = X.fillna(X.median())
        
        # Split the data
        if self.use_gpu:
            X_train, X_test, y_train, y_test = cu_train_test_split(
                X, y, test_size=test_size, random_state=random_state
            )
        else:
            X_train, X_test, y_train, y_test = train_test_split(
                X, y, test_size=test_size, random_state=random_state
            )
        
        # Scale the features
        if self.use_gpu:
            self.scaler = cuStandardScaler()
        else:
            self.scaler = StandardScaler()
        
        X_train_scaled = self.scaler.fit_transform(X_train)
        X_test_scaled = self.scaler.transform(X_test)
        
        print(f"Data split: Train {X_train.shape}, Test {X_test.shape}")
        
        # Store processed data
        self.X_train, self.X_test = X_train_scaled, X_test_scaled
        self.y_train, self.y_test = y_train, y_test
        
        return X_train_scaled, X_test_scaled, y_train, y_test
    
    def train_model(self, n_estimators=100, max_depth=None, random_state=42):
        """Train the Random Forest model"""
        print(f"\nTraining Random Forest model with {'GPU' if self.use_gpu else 'CPU'}...")
        
        # Initialize model
        if self.use_gpu:
            self.model = cuRF(
                n_estimators=n_estimators,
                max_depth=max_depth,
                random_state=random_state,
                n_streams=1  # For better GPU memory management
            )
        else:
            self.model = RandomForestRegressor(
                n_estimators=n_estimators,
                max_depth=max_depth,
                random_state=random_state,
                n_jobs=-1  # Use all CPU cores
            )
        
        # Train the model
        print("Training in progress...")
        self.model.fit(self.X_train, self.y_train)
        self.model_trained = True
        
        print("Model training completed!")
        
        # Make predictions
        y_train_pred = self.model.predict(self.X_train)
        y_test_pred = self.model.predict(self.X_test)
        
        # Store predictions
        self.y_train_pred = y_train_pred
        self.y_test_pred = y_test_pred
        
        return self.model
    
    def evaluate_model(self):
        """Evaluate the trained model"""
        if not self.model_trained:
            print("Model not trained yet!")
            return None
        
        print("\nModel Evaluation:")
        print("="*50)
        
        # Convert GPU arrays to CPU if needed
        if self.use_gpu:
            y_train_cpu = self.y_train.to_pandas() if hasattr(self.y_train, 'to_pandas') else self.y_train
            y_test_cpu = self.y_test.to_pandas() if hasattr(self.y_test, 'to_pandas') else self.y_test
            y_train_pred_cpu = self.y_train_pred.to_pandas() if hasattr(self.y_train_pred, 'to_pandas') else self.y_train_pred
            y_test_pred_cpu = self.y_test_pred.to_pandas() if hasattr(self.y_test_pred, 'to_pandas') else self.y_test_pred
        else:
            y_train_cpu = self.y_train
            y_test_cpu = self.y_test
            y_train_pred_cpu = self.y_train_pred
            y_test_pred_cpu = self.y_test_pred
        
        # Calculate metrics
        train_rmse = np.sqrt(mean_squared_error(y_train_cpu, y_train_pred_cpu))
        test_rmse = np.sqrt(mean_squared_error(y_test_cpu, y_test_pred_cpu))
        train_mae = mean_absolute_error(y_train_cpu, y_train_pred_cpu)
        test_mae = mean_absolute_error(y_test_cpu, y_test_pred_cpu)
        train_r2 = r2_score(y_train_cpu, y_train_pred_cpu)
        test_r2 = r2_score(y_test_cpu, y_test_pred_cpu)
        
        # Display metrics
        print(f"Training Metrics:")
        print(f"   RMSE: {train_rmse:.4f}")
        print(f"   MAE:  {train_mae:.4f}")
        print(f"   R²:   {train_r2:.4f}")
        
        print(f"\nTesting Metrics:")
        print(f"   RMSE: {test_rmse:.4f}")
        print(f"   MAE:  {test_mae:.4f}")
        print(f"   R²:   {test_r2:.4f}")
        
        # Check for overfitting
        rmse_diff = abs(train_rmse - test_rmse)
        r2_diff = abs(train_r2 - test_r2)
        
        if rmse_diff > 0.1 or r2_diff > 0.1:
            print("\nPotential overfitting detected!")
            print(f"   RMSE difference: {rmse_diff:.4f}")
            print(f"   R² difference: {r2_diff:.4f}")
        else:
            print("\nModel shows good generalization!")
        
        # Store metrics
        self.metrics = {
            'train_rmse': train_rmse, 'test_rmse': test_rmse,
            'train_mae': train_mae, 'test_mae': test_mae,
            'train_r2': train_r2, 'test_r2': test_r2
        }
        
        return self.metrics
    
    def plot_results(self):
        """Create visualization plots for model results"""
        if not self.model_trained:
            print("Model not trained yet!")
            return
        
        print("\nCreating result visualizations...")
        
        # Convert to CPU arrays for plotting
        if self.use_gpu:
            y_train_cpu = self.y_train.to_pandas() if hasattr(self.y_train, 'to_pandas') else self.y_train
            y_test_cpu = self.y_test.to_pandas() if hasattr(self.y_test, 'to_pandas') else self.y_test
            y_train_pred_cpu = self.y_train_pred.to_pandas() if hasattr(self.y_train_pred, 'to_pandas') else self.y_train_pred
            y_test_pred_cpu = self.y_test_pred.to_pandas() if hasattr(self.y_test_pred, 'to_pandas') else self.y_test_pred
        else:
            y_train_cpu = self.y_train
            y_test_cpu = self.y_test
            y_train_pred_cpu = self.y_train_pred
            y_test_pred_cpu = self.y_test_pred
        
        # Create subplots
        fig, axes = plt.subplots(2, 2, figsize=(15, 12))
        fig.suptitle('Random Forest Model Results', fontsize=16, fontweight='bold')
        
        # 1. Actual vs Predicted (Training)
        axes[0,0].scatter(y_train_cpu, y_train_pred_cpu, alpha=0.6, color='blue', s=20)
        axes[0,0].plot([y_train_cpu.min(), y_train_cpu.max()], [y_train_cpu.min(), y_train_cpu.max()], 'r--', lw=2)
        axes[0,0].set_xlabel('Actual Factor of Safety')
        axes[0,0].set_ylabel('Predicted Factor of Safety')
        axes[0,0].set_title(f'Training Set (R² = {self.metrics["train_r2"]:.3f})')
        axes[0,0].grid(True, alpha=0.3)
        
        # 2. Actual vs Predicted (Testing)
        axes[0,1].scatter(y_test_cpu, y_test_pred_cpu, alpha=0.6, color='green', s=20)
        axes[0,1].plot([y_test_cpu.min(), y_test_cpu.max()], [y_test_cpu.min(), y_test_cpu.max()], 'r--', lw=2)
        axes[0,1].set_xlabel('Actual Factor of Safety')
        axes[0,1].set_ylabel('Predicted Factor of Safety')
        axes[0,1].set_title(f'Testing Set (R² = {self.metrics["test_r2"]:.3f})')
        axes[0,1].grid(True, alpha=0.3)
        
        # 3. Residuals plot
        residuals_test = y_test_cpu - y_test_pred_cpu
        axes[1,0].scatter(y_test_pred_cpu, residuals_test, alpha=0.6, color='red', s=20)
        axes[1,0].axhline(y=0, color='black', linestyle='--')
        axes[1,0].set_xlabel('Predicted Factor of Safety')
        axes[1,0].set_ylabel('Residuals')
        axes[1,0].set_title('Residuals Plot (Test Set)')
        axes[1,0].grid(True, alpha=0.3)
        
        # 4. Feature importance (if available)
        if hasattr(self.model, 'feature_importances_'):
            importances = self.model.feature_importances_
            if self.use_gpu and hasattr(importances, 'to_pandas'):
                importances = importances.to_pandas()
            
            # Sort features by importance
            feature_importance = pd.DataFrame({
                'feature': self.feature_names,
                'importance': importances
            }).sort_values('importance', ascending=True)
            
            axes[1,1].barh(range(len(feature_importance)), feature_importance['importance'], color='skyblue')
            axes[1,1].set_yticks(range(len(feature_importance)))
            axes[1,1].set_yticklabels(feature_importance['feature'], rotation=0)
            axes[1,1].set_xlabel('Feature Importance')
            axes[1,1].set_title('Feature Importance')
            axes[1,1].grid(True, alpha=0.3, axis='x')
        
        plt.tight_layout()
        plt.savefig('model_results.png', dpi=300, bbox_inches='tight')
        plt.show()
        
        print("Results visualization saved as 'model_results.png'")
    
    def save_model(self, model_path='rockfall_rf_model.joblib'):
        """Save the trained model and scaler"""
        if not self.model_trained:
            print("Model not trained yet!")
            return
        
        print(f"Saving model to {model_path}...")
        
        # Prepare model data for saving
        model_data = {
            'model': self.model,
            'scaler': self.scaler,
            'feature_names': self.feature_names,
            'target_name': self.target_name,
            'use_gpu': self.use_gpu,
            'metrics': self.metrics if hasattr(self, 'metrics') else None
        }
        
        joblib.dump(model_data, model_path)
        print(f"Model saved successfully!")
        
        return model_path
    
    def load_model(self, model_path='rockfall_rf_model.joblib'):
        """Load a pre-trained model"""
        print(f"Loading model from {model_path}...")
        
        try:
            model_data = joblib.load(model_path)
            self.model = model_data['model']
            self.scaler = model_data['scaler']
            self.feature_names = model_data['feature_names']
            self.target_name = model_data['target_name']
            self.use_gpu = model_data.get('use_gpu', False)
            self.metrics = model_data.get('metrics', None)
            self.model_trained = True
            
            print("Model loaded successfully!")
            return True
        except Exception as e:
            print(f"Error loading model: {e}")
            return False
    
    def predict_single(self, input_features):
        """Make prediction for a single sample"""
        if not self.model_trained:
            print("Model not trained yet!")
            return None
        
        # Ensure input is in correct format
        if isinstance(input_features, dict):
            # Convert dictionary to array in correct order
            input_array = np.array([input_features[feature] for feature in self.feature_names]).reshape(1, -1)
        elif isinstance(input_features, (list, np.ndarray)):
            input_array = np.array(input_features).reshape(1, -1)
        else:
            print("Invalid input format!")
            return None
        
        # Scale the input
        if self.use_gpu:
            import cupy as cp
            input_scaled = self.scaler.transform(cp.asarray(input_array))
        else:
            input_scaled = self.scaler.transform(input_array)
        
        # Make prediction
        prediction = self.model.predict(input_scaled)
        
        # Convert to scalar if needed
        if hasattr(prediction, 'to_pandas'):
            prediction = prediction.to_pandas().iloc[0]
        elif isinstance(prediction, np.ndarray):
            prediction = prediction[0]
        
        return float(prediction)
    
    def predict_batch(self, input_data):
        """Make predictions for multiple samples"""
        if not self.model_trained:
            print("Model not trained yet!")
            return None
        
        # Scale the input
        input_scaled = self.scaler.transform(input_data)
        
        # Make predictions
        predictions = self.model.predict(input_scaled)
        
        return predictions

def hyperparameter_tuning(predictor, param_grid=None):
    """Perform hyperparameter tuning"""
    if not predictor.model_trained:
        print("Need to train a base model first!")
        return None
    
    print("\nStarting hyperparameter tuning...")
    
    if param_grid is None:
        param_grid = {
            'n_estimators': [50, 100, 200],
            'max_depth': [None, 10, 20, 30],
            'min_samples_split': [2, 5, 10],
            'min_samples_leaf': [1, 2, 4]
        }
    
    # Use CPU model for hyperparameter tuning (GridSearchCV doesn't support cuML)
    if predictor.use_gpu:
        print("⚠️  Using CPU for hyperparameter tuning (GridSearchCV limitation)")
        # Convert data to CPU
        X_train_cpu = predictor.X_train.to_pandas() if hasattr(predictor.X_train, 'to_pandas') else predictor.X_train
        y_train_cpu = predictor.y_train.to_pandas() if hasattr(predictor.y_train, 'to_pandas') else predictor.y_train
    else:
        X_train_cpu = predictor.X_train
        y_train_cpu = predictor.y_train
    
    # Create CPU model for tuning
    rf_cpu = RandomForestRegressor(random_state=42, n_jobs=-1)
    
    # Perform grid search
    grid_search = GridSearchCV(
        rf_cpu, param_grid, cv=5, scoring='neg_mean_squared_error',
        n_jobs=-1, verbose=1
    )
    
    grid_search.fit(X_train_cpu, y_train_cpu)
    
    print(f"Best parameters: {grid_search.best_params_}")
    print(f"Best CV score: {-grid_search.best_score_:.4f}")
    
    return grid_search.best_params_

def main():
    """Main training pipeline"""
    print("Starting Rockfall Prediction Model Training...")
    print("="*60)
    
    # Initialize predictor
    predictor = RockfallPredictor(use_gpu=True)
    
    # Load and preprocess data
    predictor.load_data('final_dataset.csv')
    predictor.preprocess_data(test_size=0.2, random_state=42)
    
    # Train model
    predictor.train_model(n_estimators=100, max_depth=None, random_state=42)
    
    # Evaluate model
    predictor.evaluate_model()
    
    # Create visualizations
    predictor.plot_results()
    
    # Save model
    predictor.save_model('rockfall_rf_model.joblib')
    
    print("\n" + "="*60)
    print("MODEL TRAINING COMPLETE!")
    print("="*60)
    print("Generated files:")
    print("   - rockfall_rf_model.joblib (trained model)")
    print("   - model_results.png (evaluation plots)")
    
    return predictor

if __name__ == "__main__":
    predictor = main()
