"""
Interactive Prediction Interface for Rockfall Factor of Safety
Streamlit-based web application for easy input and prediction
"""

import streamlit as st
import pandas as pd
import numpy as np
import joblib
import plotly.graph_objects as go
import plotly.express as px
from plotly.subplots import make_subplots
import warnings
warnings.filterwarnings('ignore')

# Try to import the GPU model class
try:
    from gpu_random_forest import RockfallPredictor
    from geotechnical_estimator import GeotechnicalEstimator
except ImportError:
    st.error("⚠️ Could not import required modules. Make sure gpu_random_forest.py and geotechnical_estimator.py are in the same directory.")

class PredictionInterface:
    def __init__(self):
        """Initialize the prediction interface"""
        self.predictor = None
        self.model_loaded = False
        
        # Feature definitions with ranges and descriptions
        self.feature_definitions = {
            'unit_weight_kN_m3': {
                'name': 'Unit Weight (kN/m³)',
                'description': 'Density of rock material',
                'min': 15.0, 'max': 25.0, 'default': 20.0,
                'help': 'Typical range: 15-25 kN/m³ for most rock types'
            },
            'cohesion_kPa': {
                'name': 'Cohesion (kPa)',
                'description': 'Shear strength of rock material',
                'min': 5.0, 'max': 50.0, 'default': 25.0,
                'help': 'Rock cohesion typically ranges from 5-50 kPa'
            },
            'friction_angle_deg': {
                'name': 'Friction Angle (degrees)',
                'description': 'Internal friction angle of rock',
                'min': 20.0, 'max': 45.0, 'default': 32.0,
                'help': 'Friction angle usually between 20-45 degrees'
            },
            'slope_angle_deg': {
                'name': 'Slope Angle (degrees)',
                'description': 'Inclination of the slope',
                'min': 10.0, 'max': 60.0, 'default': 35.0,
                'help': 'Slope angle from horizontal (10-60 degrees)'
            },
            'slope_height_m': {
                'name': 'Slope Height (m)',
                'description': 'Vertical height of the slope',
                'min': 5.0, 'max': 50.0, 'default': 25.0,
                'help': 'Height of the slope in meters'
            },
            'crack_probability': {
                'name': 'Crack Probability',
                'description': 'Probability of existing cracks (0-1)',
                'min': 0.0, 'max': 1.0, 'default': 0.5,
                'help': '0 = No cracks, 1 = Definite cracks present'
            },
            'pore_pressure_ratio': {
                'name': 'Pore Pressure Ratio',
                'description': 'Ratio of pore water pressure (0-1)',
                'min': 0.0, 'max': 1.0, 'default': 0.3,
                'help': '0 = Dry conditions, 1 = Fully saturated'
            },
            'displacement_mm': {
                'name': 'Displacement (mm)',
                'description': 'Recent displacement measurement',
                'min': 0.1, 'max': 10.0, 'default': 0.2,
                'help': 'Recent movement in millimeters'
            },
            'displacement_velocity_mm_hr': {
                'name': 'Displacement Velocity (mm/hr)',
                'description': 'Rate of displacement change',
                'min': -0.1, 'max': 0.1, 'default': 0.0,
                'help': 'Rate of change in displacement'
            },
            'displacement_acceleration_mm_hr2': {
                'name': 'Displacement Acceleration (mm/hr²)',
                'description': 'Acceleration of displacement',
                'min': -0.2, 'max': 0.2, 'default': 0.0,
                'help': 'Acceleration in displacement change'
            },
            'cumulative_rainfall_24h': {
                'name': 'Cumulative Rainfall 24h (mm)',
                'description': '24-hour rainfall accumulation',
                'min': 0.0, 'max': 200.0, 'default': 10.0,
                'help': 'Total rainfall in past 24 hours'
            },
            'avg_temp_24h': {
                'name': 'Average Temperature 24h (°C)',
                'description': '24-hour average temperature',
                'min': 15.0, 'max': 35.0, 'default': 25.0,
                'help': 'Average temperature in past 24 hours'
            }
        }
    
    def load_model(self, model_path='rockfall_rf_model.joblib'):
        """Load the trained model"""
        try:
            self.predictor = RockfallPredictor()
            success = self.predictor.load_model(model_path)
            if success:
                self.model_loaded = True
                return True
            else:
                return False
        except Exception as e:
            st.error(f"Error loading model: {e}")
            return False
    
    def create_input_form(self):
        """Create the input form for predictions"""
        st.header("🔍 Rockfall Factor of Safety Prediction")
        st.markdown("Enter the parameters below to predict the factor of safety for your slope:")
        
        # Create tabs for different input methods
        tab1, tab2, tab3, tab4 = st.tabs(["📝 Manual Input", "🪨 Estimate Geotechnical", "📊 Quick Scenarios", "📁 Batch Upload"])
        
        with tab1:
            return self.manual_input_form()
        
        with tab2:
            return self.geotechnical_estimation_form()
        
        with tab3:
            return self.scenario_input_form()
        
        with tab4:
            return self.batch_input_form()
    
    def manual_input_form(self):
        """Create manual input form"""
        st.subheader("Manual Parameter Input")
        
        # Create columns for better layout
        col1, col2 = st.columns(2)
        
        inputs = {}
        
        # Split features into two columns
        features = list(self.feature_definitions.keys())
        mid_point = len(features) // 2
        
        with col1:
            st.markdown("**Geotechnical & Slope Properties**")
            for feature in features[:mid_point]:
                feature_def = self.feature_definitions[feature]
                inputs[feature] = st.slider(
                    feature_def['name'],
                    min_value=feature_def['min'],
                    max_value=feature_def['max'],
                    value=feature_def['default'],
                    help=feature_def['help']
                )
        
        with col2:
            st.markdown("**Monitoring & Environmental Data**")
            for feature in features[mid_point:]:
                feature_def = self.feature_definitions[feature]
                inputs[feature] = st.slider(
                    feature_def['name'],
                    min_value=feature_def['min'],
                    max_value=feature_def['max'],
                    value=feature_def['default'],
                    help=feature_def['help']
                )
        
        return inputs
    
    def geotechnical_estimation_form(self):
        """Create geotechnical estimation form"""
        st.subheader("🪨 Geotechnical Properties Estimation")
        st.markdown("**Don't have lab test results?** Estimate geotechnical properties using these methods:")
        
        # Initialize geotechnical estimator
        geo_estimator = GeotechnicalEstimator()
        
        # Get estimated geotechnical properties
        estimated_geo = geo_estimator.create_streamlit_interface()
        
        if estimated_geo is not None:
            st.success("✅ Geotechnical properties estimated! Now enter the remaining parameters:")
            
            # Create input form with estimated geotechnical properties
            inputs = {}
            
            # Use estimated geotechnical properties
            inputs.update(estimated_geo)
            
            # Get remaining parameters
            st.markdown("### 📊 Remaining Parameters")
            
            col1, col2 = st.columns(2)
            
            with col1:
                st.markdown("**Slope Characteristics**")
                inputs['slope_angle_deg'] = st.slider(
                    "Slope Angle (degrees)",
                    min_value=10.0, max_value=60.0, value=35.0,
                    help="Inclination angle from horizontal"
                )
                inputs['slope_height_m'] = st.slider(
                    "Slope Height (m)",
                    min_value=5.0, max_value=50.0, value=25.0,
                    help="Vertical height of the slope"
                )
                
                st.markdown("**Risk Indicators**")
                inputs['crack_probability'] = st.slider(
                    "Crack Probability",
                    min_value=0.0, max_value=1.0, value=0.5,
                    help="0 = No cracks, 1 = Definite cracks present"
                )
                inputs['pore_pressure_ratio'] = st.slider(
                    "Pore Pressure Ratio",
                    min_value=0.0, max_value=1.0, value=0.3,
                    help="0 = Dry conditions, 1 = Fully saturated"
                )
            
            with col2:
                st.markdown("**Displacement Measurements**")
                inputs['displacement_mm'] = st.slider(
                    "Displacement (mm)",
                    min_value=0.1, max_value=10.0, value=0.2,
                    help="Recent movement in millimeters"
                )
                inputs['displacement_velocity_mm_hr'] = st.slider(
                    "Displacement Velocity (mm/hr)",
                    min_value=-0.1, max_value=0.1, value=0.0,
                    help="Rate of change in displacement"
                )
                inputs['displacement_acceleration_mm_hr2'] = st.slider(
                    "Displacement Acceleration (mm/hr²)",
                    min_value=-0.2, max_value=0.2, value=0.0,
                    help="Acceleration in displacement change"
                )
                
                st.markdown("**Environmental Factors**")
                inputs['cumulative_rainfall_24h'] = st.slider(
                    "Cumulative Rainfall 24h (mm)",
                    min_value=0.0, max_value=200.0, value=10.0,
                    help="Total rainfall in past 24 hours"
                )
                inputs['avg_temp_24h'] = st.slider(
                    "Average Temperature 24h (°C)",
                    min_value=15.0, max_value=35.0, value=25.0,
                    help="Average temperature in past 24 hours"
                )
            
            # Show estimated geotechnical properties
            st.markdown("### 🔬 Estimated Geotechnical Properties")
            col1, col2, col3 = st.columns(3)
            with col1:
                st.metric("Unit Weight", f"{inputs['unit_weight_kN_m3']:.2f} kN/m³")
            with col2:
                st.metric("Cohesion", f"{inputs['cohesion_kPa']:.2f} kPa")
            with col3:
                st.metric("Friction Angle", f"{inputs['friction_angle_deg']:.2f}°")
            
            return inputs
        
        return None
    
    def scenario_input_form(self):
        """Create predefined scenario input form"""
        st.subheader("Quick Scenario Selection")
        
        # Define predefined scenarios
        scenarios = {
            "Stable Slope - Dry Conditions": {
                'unit_weight_kN_m3': 20.0, 'cohesion_kPa': 35.0, 'friction_angle_deg': 38.0,
                'slope_angle_deg': 25.0, 'slope_height_m': 15.0, 'crack_probability': 0.1,
                'pore_pressure_ratio': 0.2, 'displacement_mm': 0.1, 'displacement_velocity_mm_hr': 0.0,
                'displacement_acceleration_mm_hr2': 0.0, 'cumulative_rainfall_24h': 2.0, 'avg_temp_24h': 25.0
            },
            "Moderate Risk - Normal Conditions": {
                'unit_weight_kN_m3': 22.0, 'cohesion_kPa': 25.0, 'friction_angle_deg': 32.0,
                'slope_angle_deg': 35.0, 'slope_height_m': 25.0, 'crack_probability': 0.5,
                'pore_pressure_ratio': 0.4, 'displacement_mm': 0.2, 'displacement_velocity_mm_hr': 0.01,
                'displacement_acceleration_mm_hr2': 0.0, 'cumulative_rainfall_24h': 15.0, 'avg_temp_24h': 24.0
            },
            "High Risk - Wet Conditions": {
                'unit_weight_kN_m3': 18.0, 'cohesion_kPa': 15.0, 'friction_angle_deg': 28.0,
                'slope_angle_deg': 45.0, 'slope_height_m': 35.0, 'crack_probability': 0.8,
                'pore_pressure_ratio': 0.7, 'displacement_mm': 0.5, 'displacement_velocity_mm_hr': 0.05,
                'displacement_acceleration_mm_hr2': 0.02, 'cumulative_rainfall_24h': 50.0, 'avg_temp_24h': 22.0
            },
            "Critical - Extreme Conditions": {
                'unit_weight_kN_m3': 16.0, 'cohesion_kPa': 8.0, 'friction_angle_deg': 24.0,
                'slope_angle_deg': 55.0, 'slope_height_m': 40.0, 'crack_probability': 0.95,
                'pore_pressure_ratio': 0.9, 'displacement_mm': 2.0, 'displacement_velocity_mm_hr': 0.1,
                'displacement_acceleration_mm_hr2': 0.05, 'cumulative_rainfall_24h': 100.0, 'avg_temp_24h': 20.0
            }
        }
        
        selected_scenario = st.selectbox(
            "Choose a predefined scenario:",
            list(scenarios.keys()),
            help="Select a scenario to automatically fill in typical values"
        )
        
        # Display scenario description
        scenario_descriptions = {
            "Stable Slope - Dry Conditions": "Low risk scenario with good rock properties and dry conditions",
            "Moderate Risk - Normal Conditions": "Typical mining conditions with moderate risk factors",
            "High Risk - Wet Conditions": "Elevated risk due to poor drainage and recent rainfall",
            "Critical - Extreme Conditions": "High-risk scenario requiring immediate attention"
        }
        
        st.info(f"**Scenario Description:** {scenario_descriptions[selected_scenario]}")
        
        # Get the selected scenario values
        inputs = scenarios[selected_scenario].copy()
        
        # Allow fine-tuning of the scenario
        st.markdown("**Fine-tune the scenario parameters:**")
        
        col1, col2 = st.columns(2)
        
        features = list(inputs.keys())
        mid_point = len(features) // 2
        
        with col1:
            for feature in features[:mid_point]:
                feature_def = self.feature_definitions[feature]
                inputs[feature] = st.slider(
                    feature_def['name'],
                    min_value=feature_def['min'],
                    max_value=feature_def['max'],
                    value=inputs[feature],
                    help=feature_def['help'],
                    key=f"scenario_{feature}"
                )
        
        with col2:
            for feature in features[mid_point:]:
                feature_def = self.feature_definitions[feature]
                inputs[feature] = st.slider(
                    feature_def['name'],
                    min_value=feature_def['min'],
                    max_value=feature_def['max'],
                    value=inputs[feature],
                    help=feature_def['help'],
                    key=f"scenario_{feature}"
                )
        
        return inputs
    
    def batch_input_form(self):
        """Create batch upload form"""
        st.subheader("Batch Prediction Upload")
        st.markdown("Upload a CSV file with multiple slope measurements for batch prediction.")
        
        # File uploader
        uploaded_file = st.file_uploader(
            "Choose a CSV file",
            type=['csv'],
            help="CSV file should contain columns matching the feature names"
        )
        
        if uploaded_file is not None:
            try:
                # Read the uploaded file
                batch_df = pd.read_csv(uploaded_file)
                st.success(f"✅ File uploaded successfully! Found {len(batch_df)} rows.")
                
                # Display preview
                st.markdown("**Data Preview:**")
                st.dataframe(batch_df.head())
                
                # Check if all required features are present
                required_features = list(self.feature_definitions.keys())
                missing_features = [f for f in required_features if f not in batch_df.columns]
                
                if missing_features:
                    st.error(f"❌ Missing required features: {missing_features}")
                    return None
                else:
                    st.success("✅ All required features found!")
                    return batch_df
                    
            except Exception as e:
                st.error(f"❌ Error reading file: {e}")
                return None
        
        # Show example format
        st.markdown("**Expected CSV format:**")
        example_df = pd.DataFrame({
            feature: [self.feature_definitions[feature]['default']] 
            for feature in self.feature_definitions.keys()
        })
        st.dataframe(example_df)
        
        # Provide download link for template
        csv_template = example_df.to_csv(index=False)
        st.download_button(
            label="📥 Download CSV Template",
            data=csv_template,
            file_name="rockfall_prediction_template.csv",
            mime="text/csv"
        )
        
        return None
    
    def make_prediction(self, inputs):
        """Make prediction using the loaded model"""
        if not self.model_loaded:
            st.error("❌ Model not loaded!")
            return None
        
        try:
            if isinstance(inputs, pd.DataFrame):
                # Batch prediction
                predictions = []
                for _, row in inputs.iterrows():
                    pred = self.predictor.predict_single(row.to_dict())
                    predictions.append(pred)
                return predictions
            else:
                # Single prediction
                prediction = self.predictor.predict_single(inputs)
                return prediction
        except Exception as e:
            st.error(f"❌ Prediction error: {e}")
            return None
    
    def interpret_prediction(self, prediction):
        """Interpret the factor of safety prediction"""
        if prediction is None:
            return None, None, None
        
        # Define safety levels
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
    
    def create_prediction_visualization(self, prediction, inputs):
        """Create visualization for the prediction"""
        if prediction is None:
            return None
        
        # Create gauge chart for factor of safety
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
        
        fig.update_layout(
            height=400,
            title="Factor of Safety Prediction"
        )
        
        return fig
    
    def create_feature_impact_chart(self, inputs):
        """Create chart showing relative impact of input features"""
        # Normalize inputs to 0-1 scale for comparison
        normalized_inputs = {}
        for feature, value in inputs.items():
            feature_def = self.feature_definitions[feature]
            min_val = feature_def['min']
            max_val = feature_def['max']
            normalized_inputs[feature] = (value - min_val) / (max_val - min_val)
        
        # Create horizontal bar chart
        fig = go.Figure(go.Bar(
            x=list(normalized_inputs.values()),
            y=list(normalized_inputs.keys()),
            orientation='h',
            marker_color='skyblue'
        ))
        
        fig.update_layout(
            title="Input Parameter Levels (Normalized 0-1)",
            xaxis_title="Normalized Value",
            height=600,
            margin=dict(l=200)
        )
        
        return fig

def main():
    """Main Streamlit application"""
    st.set_page_config(
        page_title="Rockfall Prediction System",
        page_icon="🏔️",
        layout="wide",
        initial_sidebar_state="expanded"
    )
    
    # Title and description
    st.title("🏔️ Rockfall Prediction System")
    st.markdown("""
    **Advanced Factor of Safety Prediction for Open Pit Mines**
    
    This system uses a GPU-accelerated Random Forest model to predict the factor of safety 
    for slopes in open pit mining operations. Enter your slope parameters to get an instant 
    safety assessment.
    """)
    
    # Initialize interface
    interface = PredictionInterface()
    
    # Sidebar for model loading and info
    with st.sidebar:
        st.header("🔧 Model Configuration")
        
        # Model loading
        model_path = st.selectbox(
            "Select Model",
            ["high_accuracy_rockfall_model.joblib", "rockfall_rf_model.joblib"],
            help="Choose the trained model to use"
        )
        
        if st.button("🔄 Load Model"):
            with st.spinner("Loading model..."):
                success = interface.load_model(model_path)
                if success:
                    st.success("✅ Model loaded successfully!")
                else:
                    st.error("❌ Failed to load model!")
        
        # Model info
        if interface.model_loaded:
            st.success("🤖 Model Status: Ready")
            if hasattr(interface.predictor, 'metrics') and interface.predictor.metrics:
                st.markdown("**Model Performance:**")
                metrics = interface.predictor.metrics
                st.metric("Test R²", f"{metrics['test_r2']:.3f}")
                st.metric("Test RMSE", f"{metrics['test_rmse']:.3f}")
        else:
            st.warning("⚠️ Model Status: Not Loaded")
        
        # Info section
        st.markdown("---")
        st.markdown("**ℹ️ About Factor of Safety:**")
        st.markdown("""
        - **> 2.0**: Safe conditions
        - **1.5-2.0**: Moderate risk
        - **1.0-1.5**: High risk  
        - **< 1.0**: Critical - failure likely
        """)
    
    # Main content
    if not interface.model_loaded:
        st.warning("⚠️ Please load a model first using the sidebar.")
        st.stop()
    
    # Create input form
    inputs = interface.create_input_form()
    
    if inputs is not None:
        # Prediction button
        col1, col2, col3 = st.columns([1, 2, 1])
        with col2:
            predict_button = st.button("🔮 Predict Factor of Safety", type="primary", use_container_width=True)
        
        if predict_button:
            with st.spinner("Making prediction..."):
                if isinstance(inputs, pd.DataFrame):
                    # Batch prediction
                    predictions = interface.make_prediction(inputs)
                    if predictions:
                        # Add predictions to dataframe
                        results_df = inputs.copy()
                        results_df['predicted_factor_of_safety'] = predictions
                        
                        # Add safety levels
                        safety_levels = []
                        for pred in predictions:
                            level, _, _ = interface.interpret_prediction(pred)
                            safety_levels.append(level)
                        results_df['safety_level'] = safety_levels
                        
                        # Display results
                        st.success(f"✅ Batch prediction completed for {len(predictions)} samples!")
                        st.dataframe(results_df)
                        
                        # Download results
                        csv_results = results_df.to_csv(index=False)
                        st.download_button(
                            label="📥 Download Results",
                            data=csv_results,
                            file_name="rockfall_predictions.csv",
                            mime="text/csv"
                        )
                        
                        # Summary statistics
                        st.markdown("**Prediction Summary:**")
                        col1, col2, col3, col4 = st.columns(4)
                        
                        safe_count = sum(1 for p in predictions if p >= 2.0)
                        moderate_count = sum(1 for p in predictions if 1.5 <= p < 2.0)
                        high_risk_count = sum(1 for p in predictions if 1.0 <= p < 1.5)
                        critical_count = sum(1 for p in predictions if p < 1.0)
                        
                        col1.metric("🟢 Safe", safe_count)
                        col2.metric("🟡 Moderate", moderate_count)
                        col3.metric("🟠 High Risk", high_risk_count)
                        col4.metric("🔴 Critical", critical_count)
                
                else:
                    # Single prediction
                    prediction = interface.make_prediction(inputs)
                    if prediction is not None:
                        # Display prediction result
                        level, color, interpretation = interface.interpret_prediction(prediction)
                        
                        # Create columns for results
                        col1, col2 = st.columns([1, 1])
                        
                        with col1:
                            st.markdown(f"### Prediction Result")
                            st.markdown(f"**Factor of Safety:** {prediction:.3f}")
                            st.markdown(f"**Safety Level:** {level}")
                            st.markdown(f"**Interpretation:** {interpretation}")
                        
                        with col2:
                            # Create gauge visualization
                            gauge_fig = interface.create_prediction_visualization(prediction, inputs)
                            if gauge_fig:
                                st.plotly_chart(gauge_fig, use_container_width=True)
                        
                        # Feature impact visualization
                        st.markdown("### Input Parameter Analysis")
                        impact_fig = interface.create_feature_impact_chart(inputs)
                        if impact_fig:
                            st.plotly_chart(impact_fig, use_container_width=True)

if __name__ == "__main__":
    main()
