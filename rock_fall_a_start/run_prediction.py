"""
Run prediction using the high-accuracy model
"""

import sys
import pandas as pd
from high_accuracy_model import HighAccuracyRockfallPredictor

def main():
    print("🚀 Running Rockfall Prediction")
    print("="*50)
    
    # Initialize the model
    model = HighAccuracyRockfallPredictor()
    
    # Sample input data (using the same format as in the dataset)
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
    
    # Convert to DataFrame
    df = pd.DataFrame([sample_data])
    
    print("\n📋 Input Data:")
    print(df)
    
    try:
        print("\n🔮 Making prediction...")
        prediction = model.predict(df)
        print(f"✅ Prediction successful!")
        print(f"\n📊 Factor of Safety: {prediction[0]:.4f}")
        
        # Classify safety level
        fs = prediction[0]
        if fs > 2.0:
            safety_level = "✅ Safe"
        elif fs > 1.5:
            safety_level = "⚠️  Moderate Risk"
        elif fs > 1.0:
            safety_level = "⚠️  High Risk"
        else:
            safety_level = "❌ Critical Risk"
            
        print(f"\n🚨 Safety Level: {safety_level}")
        
    except Exception as e:
        print(f"\n❌ Error making prediction: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    main()
