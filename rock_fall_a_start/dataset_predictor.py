"""
Dataset-Based Predictor - Use your CSV format for new predictions
"""

import pandas as pd
import numpy as np
import joblib
import streamlit as st

def predict_from_csv_format():
    """Streamlit interface for CSV-based predictions"""
    st.title("📊 CSV Dataset Predictions")
    st.markdown("Upload a CSV file in the same format as your training data (without factor_of_safety_FS column)")
    
    # File uploader
    uploaded_file = st.file_uploader(
        "Choose CSV file", 
        type=['csv'],
        help="CSV should have the same columns as your training data (except factor_of_safety_FS)"
    )
    
    if uploaded_file is not None:
        try:
            # Load the uploaded data
            new_data = pd.read_csv(uploaded_file)
            st.success(f"✅ Loaded {len(new_data)} rows for prediction")
            
            # Show preview
            st.subheader("📋 Data Preview")
            st.dataframe(new_data.head())
            
            # Expected columns
            expected_columns = [
                'unit_weight_kN_m3', 'cohesion_kPa', 'friction_angle_deg',
                'slope_angle_deg', 'slope_height_m', 'crack_probability',
                'pore_pressure_ratio', 'displacement_mm', 'displacement_velocity_mm_hr',
                'displacement_acceleration_mm_hr2', 'cumulative_rainfall_24h', 'avg_temp_24h'
            ]
            
            # Check columns
            missing_cols = [col for col in expected_columns if col not in new_data.columns]
            if missing_cols:
                st.error(f"❌ Missing columns: {missing_cols}")
                return
            
            # Load model
            if st.button("🔮 Predict Factor of Safety for All Rows"):
                with st.spinner("Making predictions..."):
                    try:
                        # Load model
                        model_data = joblib.load('high_accuracy_rockfall_model.joblib')
                        
                        # Prepare data
                        X = new_data[expected_columns]
                        
                        # Feature engineering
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
                        
                        # Select features and scale
                        best_features = model_data['best_features']
                        X_selected = X_engineered[best_features]
                        scaler = model_data['scaler']
                        X_scaled = scaler.transform(X_selected)
                        
                        # Make ensemble predictions
                        ensemble_preds = []
                        base_models = model_data['ensemble_model']['base_models']
                        
                        for model_name in base_models:
                            model_obj = model_data['models'][model_name]['model']
                            pred = model_obj.predict(X_scaled)
                            ensemble_preds.append(pred)
                        
                        # Meta-learner prediction
                        ensemble_features = np.column_stack(ensemble_preds)
                        meta_learner = model_data['ensemble_model']['meta_learner']
                        predictions = meta_learner.predict(ensemble_features)
                        
                        # Add predictions to results
                        results = new_data.copy()
                        results['predicted_factor_of_safety'] = predictions
                        
                        # Add safety classifications
                        def classify_safety(fs):
                            if fs < 1.0: return 'Critical'
                            elif fs < 1.5: return 'High Risk'
                            elif fs < 2.0: return 'Moderate'
                            else: return 'Safe'
                        
                        results['safety_classification'] = [classify_safety(fs) for fs in predictions]
                        
                        # Display results
                        st.success(f"✅ Predictions completed for {len(results)} slopes!")
                        
                        # Summary statistics
                        col1, col2, col3, col4 = st.columns(4)
                        
                        safe_count = sum(1 for p in predictions if p >= 2.0)
                        moderate_count = sum(1 for p in predictions if 1.5 <= p < 2.0)
                        high_risk_count = sum(1 for p in predictions if 1.0 <= p < 1.5)
                        critical_count = sum(1 for p in predictions if p < 1.0)
                        
                        col1.metric("🟢 Safe", safe_count)
                        col2.metric("🟡 Moderate", moderate_count)
                        col3.metric("🟠 High Risk", high_risk_count)
                        col4.metric("🔴 Critical", critical_count)
                        
                        # Show results table
                        st.subheader("📊 Prediction Results")
                        st.dataframe(results)
                        
                        # Download button
                        csv_results = results.to_csv(index=False)
                        st.download_button(
                            label="📥 Download Results CSV",
                            data=csv_results,
                            file_name="rockfall_predictions.csv",
                            mime="text/csv"
                        )
                        
                    except Exception as e:
                        st.error(f"❌ Prediction error: {e}")
                        
        except Exception as e:
            st.error(f"❌ Error loading file: {e}")

if __name__ == "__main__":
    predict_from_csv_format()
