"""
Simple model inspection
"""

import joblib

def inspect_model():
    """Inspect the model structure"""
    print("🔍 Inspecting High-Accuracy Model...")
    
    try:
        # Load the model
        model_data = joblib.load('high_accuracy_rockfall_model.joblib')
        print(f"Model type: {type(model_data)}")
        
        if isinstance(model_data, dict):
            print(f"Keys: {list(model_data.keys())}")
            
            for key, value in model_data.items():
                print(f"{key}: {type(value)}")
                if hasattr(value, 'predict'):
                    print(f"  -> {key} has predict method!")
                
                # If it's a dict, show its keys too
                if isinstance(value, dict):
                    print(f"  -> {key} dict keys: {list(value.keys())}")
                    for subkey, subvalue in value.items():
                        print(f"     {subkey}: {type(subvalue)} - predict: {hasattr(subvalue, 'predict')}")
        
        return model_data
        
    except Exception as e:
        print(f"Error: {e}")
        return None

if __name__ == "__main__":
    model_data = inspect_model()
