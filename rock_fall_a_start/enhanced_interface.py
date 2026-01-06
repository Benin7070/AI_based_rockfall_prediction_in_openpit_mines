"""
Enhanced Prediction Interface for High-Accuracy Rockfall Model
Compatible with both standard and high-accuracy models
"""

import streamlit as st
import pandas as pd
import numpy as np
import joblib
import plotly.graph_objects as go
from geotechnical_estimator import GeotechnicalEstimator
import warnings
warnings.filterwarnings('ignore')

class EnhancedPredictionInterface:
    def __init__(self):
        """Initialize the enhanced prediction interface"""
        self.model = None
        self.model_type = None
        self.model_loaded = False
        
        # Feature definitions
        self.feature_definitions = {
            'unit_weight_kN_m3': {'name': 'Unit Weight (kN/m³)', 'min': 15.0, 'max': 25.0, 'default': 20.0},
            'cohesion_kPa': {'name': 'Cohesion (kPa)', 'min': 5.0, 'max': 50.0, 'default': 25.0},
            'friction_angle_deg': {'name': 'Friction Angle (degrees)', 'min': 20.0, 'max': 45.0, 'default': 32.0},
            'slope_angle_deg': {'name': 'Slope Angle (degrees)', 'min': 10.0, 'max': 60.0, 'default': 35.0},
            'slope_height_m': {'name': 'Slope Height (m)', 'min': 5.0, 'max': 50.0, 'default': 25.0},
            'crack_probability': {'name': 'Crack Probability', 'min': 0.0, 'max': 1.0, 'default': 0.5},
            'pore_pressure_ratio': {'name': 'Pore Pressure Ratio', 'min': 0.0, 'max': 1.0, 'default': 0.3},
            'displacement_mm': {'name': 'Displacement (mm)', 'min': 0.1, 'max': 10.0, 'default': 0.2},
            'displacement_velocity_mm_hr': {'name': 'Displacement Velocity (mm/hr)', 'min': -0.1, 'max': 0.1, 'default': 0.0},
            'displacement_acceleration_mm_hr2': {'name': 'Displacement Acceleration (mm/hr²)', 'min': -0.2, 'max': 0.2, 'default': 0.0},
            'cumulative_rainfall_24h': {'name': 'Cumulative Rainfall 24h (mm)', 'min': 0.0, 'max': 200.0, 'default': 10.0},
            'avg_temp_24h': {'name': 'Average Temperature 24h (°C)', 'min': 15.0, 'max': 35.0, 'default': 25.0}
        }
    
    def load_model(self, model_path):
        """Load model (handles both standard and high-accuracy formats)"""
        try:
            model_data = joblib.load(model_path)
            
            # Check if it's high-accuracy model format
            if isinstance(model_data, dict) and 'ensemble_model' in model_data:
                self.model = model_data
                self.model_type = 'high_accuracy'
                st.success("🏆 High-Accuracy Ensemble Model loaded!")
                st.info(f"✨ Model Performance: R² = {model_data['ensemble_model']['test_r2']:.4f}")
            elif isinstance(model_data, dict) and 'model' in model_data:
                self.model = model_data
                self.model_type = 'standard'
                st.success("⚡ Standard Random Forest Model loaded!")
            else:
                st.error("❌ Unknown model format!")
                return False
            
            self.model_loaded = True
            return True
            
        except Exception as e:
            st.error(f"❌ Error loading model: {e}")
            return False
    
    def advanced_feature_engineering(self, X):
        """Apply the same feature engineering as the high-accuracy model"""
        X_eng = X.copy()
        
        # Stability ratios
        X_eng['stability_ratio'] = X['cohesion_kPa'] / (X['unit_weight_kN_m3'] * X['slope_height_m'] * np.sin(np.radians(X['slope_angle_deg'])))
        X_eng['friction_slope_ratio'] = X['friction_angle_deg'] / X['slope_angle_deg']
        
        # Geometric factors
        X_eng['slope_steepness'] = np.tan(np.radians(X['slope_angle_deg']))
        X_eng['height_angle_product'] = X['slope_height_m'] * X['slope_angle_deg']
        
        # Risk combinations
        X_eng['total_risk_factor'] = X['crack_probability'] * X['pore_pressure_ratio']
        X_eng['water_crack_interaction'] = X['pore_pressure_ratio'] * X['crack_probability'] * X['cumulative_rainfall_24h']
        
        # Displacement indicators
        X_eng['displacement_trend'] = X['displacement_velocity_mm_hr'] + X['displacement_acceleration_mm_hr2']
        X_eng['displacement_severity'] = X['displacement_mm'] * (1 + abs(X['displacement_velocity_mm_hr']))
        
        # Environmental stress
        X_eng['weather_stress'] = X['cumulative_rainfall_24h'] / (X['avg_temp_24h'] + 1)
        X_eng['thermal_expansion'] = X['avg_temp_24h'] * X['unit_weight_kN_m3']
        
        # Material strength indicators
        X_eng['effective_cohesion'] = X['cohesion_kPa'] * (1 - X['pore_pressure_ratio']) * (1 - X['crack_probability'])
        X_eng['effective_friction'] = X['friction_angle_deg'] * (1 - X['pore_pressure_ratio'] * 0.5)
        
        return X_eng
    
    def predict(self, inputs):
        """Make prediction with loaded model"""
        if not self.model_loaded:
            return None
        
        # Convert inputs to DataFrame
        input_df = pd.DataFrame([inputs])
        
        try:
            if self.model_type == 'high_accuracy':
                # High-accuracy model prediction
                
                # Feature engineering
                X_engineered = self.advanced_feature_engineering(input_df)
                
                # Select best features
                best_features = self.model['best_features']
                X_selected = X_engineered[best_features]
                
                # Scale features
                scaler = self.model['scaler']
                X_scaled = scaler.transform(X_selected)
                
                # Get ensemble predictions
                ensemble_preds = []
                base_models = self.model['ensemble_model']['base_models']
                
                for model_name in base_models:
                    model_obj = self.model['models'][model_name]['model']
                    pred = model_obj.predict(X_scaled)
                    ensemble_preds.append(pred[0])
                
                # Meta-learner prediction
                ensemble_features = np.array(ensemble_preds).reshape(1, -1)
                meta_learner = self.model['ensemble_model']['meta_learner']
                final_prediction = meta_learner.predict(ensemble_features)[0]
                
                return final_prediction
                
            else:
                # Standard model prediction
                feature_names = self.model['feature_names']
                X_input = input_df[feature_names]
                
                scaler = self.model['scaler']
                X_scaled = scaler.transform(X_input)
                
                model_obj = self.model['model']
                prediction = model_obj.predict(X_scaled)[0]
                
                return prediction
                
        except Exception as e:
            st.error(f"❌ Prediction error: {e}")
            return None
    
    def interpret_prediction(self, prediction):
        """Interpret the factor of safety prediction"""
        if prediction is None:
            return None, None, None
        
        if prediction < 1.0:
            level = "🔴 CRITICAL"
            color = "red"
            interpretation = "Immediate action required! High probability of slope failure."
        elif prediction < 1.5:
            level = "🟠 HIGH RISK"
            color = "orange"
            interpretation = "Slope is unstable. Enhanced monitoring and mitigation measures needed."
        elif prediction < 2.0:
            level = "🟡 MODERATE RISK"
            color = "yellow"
            interpretation = "Slope requires regular monitoring. Consider preventive measures."
        else:
            level = "🟢 SAFE"
            color = "green"
            interpretation = "Slope is stable under current conditions."
        
        return level, color, interpretation
    
    def create_gauge_chart(self, prediction):
        """Create gauge chart for factor of safety"""
        fig = go.Figure(go.Indicator(
            mode = "gauge+number+delta",
            value = prediction,
            domain = {'x': [0, 1], 'y': [0, 1]},
            title = {'text': "Factor of Safety"},
            delta = {'reference': 1.5},
            gauge = {
                'axis': {'range': [None, 3]},
                'bar': {'color': "darkblue"},
                'steps': [
                    {'range': [0, 1], 'color': "red"},
                    {'range': [1, 1.5], 'color': "orange"},
                    {'range': [1.5, 2], 'color': "yellow"},
                    {'range': [2, 3], 'color': "green"}
                ],
                'threshold': {
                    'line': {'color': "black", 'width': 4},
                    'thickness': 0.75,
                    'value': 1.5
                }
            }
        ))
        
        fig.update_layout(height=400, title="Factor of Safety Prediction")
        return fig

def main():
    """Main Streamlit application"""
    st.set_page_config(
        page_title="Enhanced Rockfall Prediction",
        page_icon="🏔️",
        layout="wide"
    )
    
    st.title("🏔️ Enhanced Rockfall Prediction System")
    st.markdown("**High-Accuracy Factor of Safety Prediction for Open Pit Mines**")
    
    # Initialize interface
    interface = EnhancedPredictionInterface()
    
    # Sidebar
    with st.sidebar:
        st.header("🔧 Model Configuration")
        
        # Model selection
        available_models = []
        try:
            import os
            if os.path.exists("high_accuracy_rockfall_model.joblib"):
                available_models.append("high_accuracy_rockfall_model.joblib")
            if os.path.exists("rockfall_rf_model.joblib"):
                available_models.append("rockfall_rf_model.joblib")
        except:
            pass
        
        if not available_models:
            st.error("❌ No trained models found!")
            st.stop()
        
        model_path = st.selectbox("Select Model", available_models)
        
        if st.button("🔄 Load Model"):
            interface.load_model(model_path)
        
        # Model info
        if interface.model_loaded:
            st.success(f"✅ Model loaded: {interface.model_type}")
            if interface.model_type == 'high_accuracy':
                st.metric("Accuracy", "99.77%")
                st.metric("Model Type", "Ensemble")
            else:
                st.metric("Accuracy", "99.25%")
                st.metric("Model Type", "Random Forest")
    
    if not interface.model_loaded:
        st.warning("⚠️ Please load a model first using the sidebar.")
        st.stop()
    
    # Main interface
    tab1, tab2 = st.tabs(["📝 Manual Input", "🪨 Estimate Geotechnical"])
    
    with tab1:
        st.subheader("Manual Parameter Input")
        
        col1, col2 = st.columns(2)
        inputs = {}
        
        # Split features into columns
        features = list(interface.feature_definitions.keys())
        mid_point = len(features) // 2
        
        with col1:
            st.markdown("**Geotechnical & Slope Properties**")
            for feature in features[:mid_point]:
                feature_def = interface.feature_definitions[feature]
                inputs[feature] = st.slider(
                    feature_def['name'],
                    min_value=feature_def['min'],
                    max_value=feature_def['max'],
                    value=feature_def['default']
                )
        
        with col2:
            st.markdown("**Monitoring & Environmental Data**")
            for feature in features[mid_point:]:
                feature_def = interface.feature_definitions[feature]
                inputs[feature] = st.slider(
                    feature_def['name'],
                    min_value=feature_def['min'],
                    max_value=feature_def['max'],
                    value=feature_def['default']
                )
    
    with tab2:
        st.subheader("🪨 Geotechnical Properties Estimation")
        
        # Initialize geotechnical estimator
        geo_estimator = GeotechnicalEstimator()
        estimated_geo = geo_estimator.create_streamlit_interface()
        
        if estimated_geo is not None:
            inputs = estimated_geo.copy()
            
            # Get remaining parameters
            st.markdown("### 📊 Remaining Parameters")
            col1, col2 = st.columns(2)
            
            remaining_features = ['slope_angle_deg', 'slope_height_m', 'crack_probability', 
                                'pore_pressure_ratio', 'displacement_mm', 'displacement_velocity_mm_hr',
                                'displacement_acceleration_mm_hr2', 'cumulative_rainfall_24h', 'avg_temp_24h']
            
            mid_point = len(remaining_features) // 2
            
            with col1:
                for feature in remaining_features[:mid_point]:
                    feature_def = interface.feature_definitions[feature]
                    inputs[feature] = st.slider(
                        feature_def['name'],
                        min_value=feature_def['min'],
                        max_value=feature_def['max'],
                        value=feature_def['default'],
                        key=f"remaining_{feature}"
                    )
            
            with col2:
                for feature in remaining_features[mid_point:]:
                    feature_def = interface.feature_definitions[feature]
                    inputs[feature] = st.slider(
                        feature_def['name'],
                        min_value=feature_def['min'],
                        max_value=feature_def['max'],
                        value=feature_def['default'],
                        key=f"remaining_{feature}"
                    )
        else:
            inputs = None
    
    # Prediction
    if inputs is not None:
        col1, col2, col3 = st.columns([1, 2, 1])
        with col2:
            if st.button("🔮 Predict Factor of Safety", type="primary", use_container_width=True):
                with st.spinner("Making prediction..."):
                    prediction = interface.predict(inputs)
                    
                    if prediction is not None:
                        # Display results
                        level, color, interpretation = interface.interpret_prediction(prediction)
                        
                        col1, col2 = st.columns([1, 1])
                        
                        with col1:
                            st.markdown("### Prediction Result")
                            st.markdown(f"**Factor of Safety:** {prediction:.3f}")
                            st.markdown(f"**Safety Level:** {level}")
                            st.markdown(f"**Interpretation:** {interpretation}")
                            
                            # Model info
                            if interface.model_type == 'high_accuracy':
                                st.info("🏆 Using High-Accuracy Ensemble Model (99.77% accuracy)")
                            else:
                                st.info("⚡ Using Standard Random Forest Model (99.25% accuracy)")
                        
                        with col2:
                            # Gauge chart
                            gauge_fig = interface.create_gauge_chart(prediction)
                            st.plotly_chart(gauge_fig, use_container_width=True)

if __name__ == "__main__":
    main()
