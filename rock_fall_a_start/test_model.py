"""
Test the high-accuracy model directly
"""

import joblib
import pandas as pd
import numpy as np

def test_high_accuracy_model():
    """Test loading and using the high-accuracy model"""
    print("🔍 Testing High-Accuracy Model...")
    
    try:
        # Load the model
        print("📂 Loading model...")
        model_data = joblib.load('high_accuracy_rockfall_model.joblib')
        print(f"✅ Model loaded successfully!")
        print(f"📊 Model type: {type(model_data)}")
        
        # Check what's in the dictionary
        if isinstance(model_data, dict):
            print(f"📋 Dictionary keys: {list(model_data.keys())}")
            
            # Check all keys and their types
            for key, value in model_data.items():
                print(f"📋 {key}: {type(value)} - has predict: {hasattr(value, 'predict')}")
            
            # Try to get the actual model
            if 'ensemble_model' in model_data:
                model = model_data['ensemble_model']
                print(f"📊 Ensemble model type: {type(model)}")
                if not hasattr(model, 'predict'):
                    print("❌ Ensemble model doesn't have predict method!")
                    # Try to find models in the models dictionary
                    if 'models' in model_data and model_data['models']:
                        models_dict = model_data['models']
                        print(f"📊 Found models dict with keys: {list(models_dict.keys())}")
                        # Use the first model that has predict
                        for model_name, model_obj in models_dict.items():
                            if hasattr(model_obj, 'predict'):
                                model = model_obj
                                print(f"📊 Using {model_name}: {type(model)}")
                                break
            elif 'model' in model_data:
                model = model_data['model']
                print(f"📊 Actual model type: {type(model)}")
            else:
                # Use the first model-like object
                for key, value in model_data.items():
                    if hasattr(value, 'predict'):
                        model = value
                        print(f"📊 Using model from key '{key}': {type(model)}")
                        break
                else:
                    print("❌ No model with predict method found!")
                    return False
        else:
            model = model_data
        
        # Check if it has expected attributes
        if hasattr(model, 'predict'):
            print("✅ Model has predict method")
        
        # Get scaler and feature names
        scaler = model_data.get('scaler')
        feature_names = model_data.get('feature_names', [])
        best_features = model_data.get('best_features', feature_names)
        
        print(f"📋 Expected features: {len(best_features)}")
        print(f"📋 Feature names: {best_features[:5]}..." if len(best_features) > 5 else f"📋 Feature names: {best_features}")
        
        # Create sample input data with all required features
        print("\n🧪 Creating test data...")
        
        # Basic features that should be available
        basic_features = {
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
        
        # Create a DataFrame with all expected features
        sample_data = {}
        for feature in best_features:
            if feature in basic_features:
                sample_data[feature] = basic_features[feature]
            else:
                # Set default values for engineered features
                sample_data[feature] = 0.5  # Default value
        
        # Convert to DataFrame
        df = pd.DataFrame([sample_data])
        print(f"📋 Input shape: {df.shape}")
        print(f"📋 Input columns: {len(df.columns)}")
        
        # Scale the data if scaler is available
        if scaler is not None:
            print("🔧 Scaling input data...")
            df_scaled = pd.DataFrame(scaler.transform(df), columns=df.columns)
        else:
            df_scaled = df
        
        # Make prediction
        print("\n🎯 Making prediction...")
        prediction = model.predict(df_scaled)
        print(f"✅ Prediction successful!")
        print(f"📊 Factor of Safety: {prediction[0]:.4f}")
        
        # Classify safety level
        fs = prediction[0]
        if fs > 2.0:
            safety_level = "Safe"
        elif fs > 1.5:
            safety_level = "Moderate Risk"
        elif fs > 1.0:
            safety_level = "High Risk"
        else:
            safety_level = "Critical"
        
        print(f"🚨 Safety Level: {safety_level}")
        
        return True
        
    except Exception as e:
        print(f"❌ Error: {e}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == "__main__":
    success = test_high_accuracy_model()
    if success:
        print("\n🎉 Model test completed successfully!")
    else:
        print("\n❌ Model test failed!")
