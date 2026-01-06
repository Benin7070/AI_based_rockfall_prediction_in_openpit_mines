"""
Simple script to load and use the saved model for predictions
"""

import joblib
import pandas as pd
import numpy as np

def main():
    print("🔍 Loading model and making prediction...")
    
    try:
        # Load the model
        model_data = joblib.load('high_accuracy_rockfall_model.joblib')
        print("✅ Model loaded successfully!")
        
        # Print available keys
        if isinstance(model_data, dict):
            print("\n📋 Available keys in model data:")
            for key, value in model_data.items():
                print(f"- {key}: {type(value)}")
                
            # Check for ensemble model
            if 'ensemble_model' in model_data:
                model = model_data['ensemble_model']
                print("\n📊 Using ensemble model")
            elif 'model' in model_data:
                model = model_data['model']
                print("\n📊 Using single model")
            else:
                print("\n❌ No model found in the saved file")
                return
                
            # Check for scaler
            if 'scaler' in model_data:
                scaler = model_data['scaler']
                print("✅ Found scaler")
            else:
                print("❌ No scaler found in the model data")
                scaler = None
                
            # Check for feature names
            if 'feature_names' in model_data:
                feature_names = model_data['feature_names']
                print(f"✅ Found {len(feature_names)} feature names")
            else:
                print("❌ No feature names found in the model data")
                feature_names = None
                
            # Sample input data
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
            
            # Create DataFrame
            df = pd.DataFrame([sample_data])
            
            # If we have feature names, ensure we have all required features
            if feature_names is not None:
                # Add any missing features with default values
                for feature in feature_names:
                    if feature not in df.columns:
                        df[feature] = 0.0  # Default value for missing features
                
                # Reorder columns to match training data
                df = df[feature_names]
            
            print("\n📋 Input data:")
            print(df)
            
            # Scale the data if we have a scaler
            if scaler is not None:
                print("\n🔧 Scaling input data...")
                X_scaled = scaler.transform(df)
                
                # Make prediction if model is available
                if hasattr(model, 'predict'):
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
                else:
                    print("\n❌ Model doesn't have a predict method")
            else:
                print("\n❌ Cannot make prediction without a scaler")
                
    except Exception as e:
        print(f"\n❌ Error: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    main()
