"""
Make predictions using the saved high-accuracy model
"""

import joblib
import pandas as pd
import numpy as np

def load_and_predict():
    print("🚀 Loading saved model and making predictions")
    print("="*60)
    
    try:
        # Load the saved model
        print("📂 Loading model...")
        model_data = joblib.load('high_accuracy_rockfall_model.joblib')
        print(f"✅ Model loaded successfully!")
        
        # Show available keys in the model data
        if isinstance(model_data, dict):
            print(f"📋 Model data keys: {list(model_data.keys())}")
            
            # Get the scaler and feature names
            if 'scaler' in model_data and 'feature_names' in model_data:
                scaler = model_data['scaler']
                feature_names = model_data['feature_names']
                print(f"📊 Scaler: {type(scaler)}")
                print(f"📊 Number of features: {len(feature_names) if feature_names is not None else 0}")
                
                # Sample input data (must match the expected features)
                sample_data = {
                    'unit_weight_kN_m3': 22.0,
                    'cohesion_kPa': 25.0,
                    'friction_angle_deg': 32.0,
                    'slope_angle_deg': 45.0,
                    'slope_height_m': 50.0,
                    'crack_probability': 0.3,
                    'pore_pressure_ratio': 0.4,
                    'displacement_mm_hr': 0.1,
                    'velocity_mm_hr': 0.05,
                    'acceleration_mm_hr2': 0.02,
                    'cumulative_rainfall_24h': 10.0,
                    'avg_temp_24h': 15.0
                }
                
                # Create a DataFrame with the sample data
                df = pd.DataFrame([sample_data])
                
                # Ensure we have all required features
                if feature_names is not None:
                    # Add any missing features with default values
                    for feature in feature_names:
                        if feature not in df.columns:
                            df[feature] = 0.0  # Default value for missing features
                    
                    # Reorder columns to match training data
                    df = df[feature_names]
                
                print("\n📋 Input data:")
                print(df)
                
                # Scale the data
                if scaler is not None:
                    print("\n🔧 Scaling input data...")
                    X_scaled = scaler.transform(df)
                    print("✅ Data scaled successfully!")
                    
                    # Get the model (it might be in 'ensemble_model' or 'model' key)
                    model = model_data.get('ensemble_model') or model_data.get('model')
                    
                    if model is not None and hasattr(model, 'predict'):
                        print("\n🎯 Making prediction...")
                        prediction = model.predict(X_scaled)
                        print(f"✅ Prediction successful!")
                        print(f"\n📊 Factor of Safety: {prediction[0]:.4f}")
                        
                        # Classify safety level
                        fs = prediction[0]
                        if fs > 2.0:
                            safety_level = "✅ Safe (FS > 2.0)"
                        elif fs > 1.5:
                            safety_level = "⚠️  Moderate Risk (1.5 < FS ≤ 2.0)"
                        elif fs > 1.0:
                            safety_level = "⚠️  High Risk (1.0 < FS ≤ 1.5)"
                        else:
                            safety_level = "❌ Critical Risk (FS ≤ 1.0)"
                            
                        print(f"\n🚨 Safety Level: {safety_level}")
                        return
        
        print("\n❌ Could not find a valid model with predict method in the saved file.")
        
    except Exception as e:
        print(f"\n❌ Error: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    load_and_predict()
