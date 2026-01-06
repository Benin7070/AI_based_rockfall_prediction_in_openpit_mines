"""
Batch Prediction Demo - Test the model on your existing dataset
"""

import pandas as pd
import numpy as np
import joblib
from sklearn.metrics import mean_squared_error, r2_score
import matplotlib.pyplot as plt

def test_model_on_dataset():
    """Test the high-accuracy model on the original dataset"""
    print("🔍 Testing High-Accuracy Model on Your Dataset")
    print("="*60)
    
    # Load your original dataset
    print("📂 Loading your dataset...")
    df = pd.read_csv('final_dataset.csv')
    print(f"✅ Loaded {len(df)} samples")
    
    # Load the trained model
    print("🤖 Loading trained model...")
    model_data = joblib.load('high_accuracy_rockfall_model.joblib')
    print("✅ Model loaded successfully!")
    
    # Prepare features (same as training)
    feature_names = [col for col in df.columns if col != 'factor_of_safety_FS']
    X = df[feature_names]
    y_actual = df['factor_of_safety_FS']
    
    print(f"📊 Features: {feature_names}")
    print(f"🎯 Predicting factor of safety for {len(X)} slopes...")
    
    # Feature engineering (same as training)
    def advanced_feature_engineering(X):
        X_eng = X.copy()
        X_eng['stability_ratio'] = X['cohesion_kPa'] / (X['unit_weight_kN_m3'] * X['slope_height_m'] * np.sin(np.radians(X['slope_angle_deg'])))
        X_eng['friction_slope_ratio'] = X['friction_angle_deg'] / X['slope_angle_deg']
        X_eng['slope_steepness'] = np.tan(np.radians(X['slope_angle_deg']))
        X_eng['height_angle_product'] = X['slope_height_m'] * X['slope_angle_deg']
        X_eng['total_risk_factor'] = X['crack_probability'] * X['pore_pressure_ratio']
        X_eng['water_crack_interaction'] = X['pore_pressure_ratio'] * X['crack_probability'] * X['cumulative_rainfall_24h']
        X_eng['displacement_trend'] = X['displacement_velocity_mm_hr'] + X['displacement_acceleration_mm_hr2']
        X_eng['displacement_severity'] = X['displacement_mm'] * (1 + abs(X['displacement_velocity_mm_hr']))
        X_eng['weather_stress'] = X['cumulative_rainfall_24h'] / (X['avg_temp_24h'] + 1)
        X_eng['thermal_expansion'] = X['avg_temp_24h'] * X['unit_weight_kN_m3']
        X_eng['effective_cohesion'] = X['cohesion_kPa'] * (1 - X['pore_pressure_ratio']) * (1 - X['crack_probability'])
        X_eng['effective_friction'] = X['friction_angle_deg'] * (1 - X['pore_pressure_ratio'] * 0.5)
        return X_eng
    
    # Apply feature engineering
    X_engineered = advanced_feature_engineering(X)
    
    # Select best features
    best_features = model_data['best_features']
    X_selected = X_engineered[best_features]
    
    # Scale features
    scaler = model_data['scaler']
    X_scaled = scaler.transform(X_selected)
    
    # Make predictions with ensemble
    print("🔄 Making predictions...")
    ensemble_preds = []
    base_models = model_data['ensemble_model']['base_models']
    
    for model_name in base_models:
        model_obj = model_data['models'][model_name]['model']
        pred = model_obj.predict(X_scaled)
        ensemble_preds.append(pred)
    
    # Meta-learner prediction
    ensemble_features = np.column_stack(ensemble_preds)
    meta_learner = model_data['ensemble_model']['meta_learner']
    y_predicted = meta_learner.predict(ensemble_features)
    
    # Calculate accuracy
    r2 = r2_score(y_actual, y_predicted)
    rmse = np.sqrt(mean_squared_error(y_actual, y_predicted))
    
    print(f"\n📊 PREDICTION RESULTS:")
    print(f"   R² Score: {r2:.4f} ({r2*100:.2f}% accuracy)")
    print(f"   RMSE: {rmse:.4f}")
    print(f"   Mean Actual FS: {y_actual.mean():.3f}")
    print(f"   Mean Predicted FS: {y_predicted.mean():.3f}")
    
    # Safety classification comparison
    def classify_safety(fs):
        if fs < 1.0: return 'Critical'
        elif fs < 1.5: return 'High Risk'
        elif fs < 2.0: return 'Moderate'
        else: return 'Safe'
    
    actual_classes = [classify_safety(fs) for fs in y_actual]
    predicted_classes = [classify_safety(fs) for fs in y_predicted]
    
    # Count accuracy by class
    class_accuracy = {}
    for cls in ['Critical', 'High Risk', 'Moderate', 'Safe']:
        actual_count = actual_classes.count(cls)
        if actual_count > 0:
            correct_predictions = sum(1 for a, p in zip(actual_classes, predicted_classes) 
                                    if a == cls and a == p)
            accuracy = correct_predictions / actual_count * 100
            class_accuracy[cls] = accuracy
            print(f"   {cls}: {accuracy:.1f}% accuracy ({correct_predictions}/{actual_count})")
    
    # Create results DataFrame
    results_df = df.copy()
    results_df['predicted_factor_of_safety'] = y_predicted
    results_df['actual_safety_class'] = actual_classes
    results_df['predicted_safety_class'] = predicted_classes
    results_df['prediction_error'] = abs(y_actual - y_predicted)
    
    # Save results
    results_df.to_csv('batch_prediction_results.csv', index=False)
    print(f"\n💾 Results saved to 'batch_prediction_results.csv'")
    
    # Show sample predictions
    print(f"\n📋 SAMPLE PREDICTIONS:")
    sample_results = results_df[['factor_of_safety_FS', 'predicted_factor_of_safety', 
                                'actual_safety_class', 'predicted_safety_class']].head(10)
    print(sample_results.to_string(index=False))
    
    return results_df, r2, rmse

def create_prediction_visualization(results_df):
    """Create visualization of predictions vs actual"""
    print(f"\n📊 Creating prediction visualization...")
    
    fig, axes = plt.subplots(2, 2, figsize=(15, 12))
    fig.suptitle('Model Performance on Your Dataset', fontsize=16, fontweight='bold')
    
    # Actual vs Predicted scatter plot
    axes[0,0].scatter(results_df['factor_of_safety_FS'], results_df['predicted_factor_of_safety'], 
                     alpha=0.6, s=20)
    axes[0,0].plot([results_df['factor_of_safety_FS'].min(), results_df['factor_of_safety_FS'].max()], 
                   [results_df['factor_of_safety_FS'].min(), results_df['factor_of_safety_FS'].max()], 
                   'r--', lw=2)
    axes[0,0].set_xlabel('Actual Factor of Safety')
    axes[0,0].set_ylabel('Predicted Factor of Safety')
    axes[0,0].set_title('Actual vs Predicted')
    axes[0,0].grid(True, alpha=0.3)
    
    # Error distribution
    errors = results_df['prediction_error']
    axes[0,1].hist(errors, bins=50, alpha=0.7, color='skyblue', edgecolor='black')
    axes[0,1].set_xlabel('Prediction Error')
    axes[0,1].set_ylabel('Frequency')
    axes[0,1].set_title('Prediction Error Distribution')
    axes[0,1].grid(True, alpha=0.3)
    
    # Safety class distribution
    actual_counts = results_df['actual_safety_class'].value_counts()
    axes[1,0].pie(actual_counts.values, labels=actual_counts.index, autopct='%1.1f%%', startangle=90)
    axes[1,0].set_title('Actual Safety Distribution')
    
    predicted_counts = results_df['predicted_safety_class'].value_counts()
    axes[1,1].pie(predicted_counts.values, labels=predicted_counts.index, autopct='%1.1f%%', startangle=90)
    axes[1,1].set_title('Predicted Safety Distribution')
    
    plt.tight_layout()
    plt.savefig('batch_prediction_analysis.png', dpi=300, bbox_inches='tight')
    plt.show()
    
    print("✅ Visualization saved as 'batch_prediction_analysis.png'")

if __name__ == "__main__":
    # Run batch prediction test
    results_df, r2, rmse = test_model_on_dataset()
    
    # Create visualization
    create_prediction_visualization(results_df)
    
    print(f"\n🎉 BATCH PREDICTION COMPLETE!")
    print(f"✅ Tested model on {len(results_df)} slopes from your dataset")
    print(f"✅ Achieved {r2*100:.2f}% accuracy")
    print(f"✅ Results saved for analysis")
