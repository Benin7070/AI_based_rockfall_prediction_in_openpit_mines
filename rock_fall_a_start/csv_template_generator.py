"""
CSV Template Generator with Geotechnical Estimation
Creates CSV templates with estimated geotechnical properties
"""

import pandas as pd
import streamlit as st
from geotechnical_estimator import GeotechnicalEstimator

def create_csv_template():
    """Create CSV template with estimated geotechnical properties"""
    st.title("📋 CSV Template Generator")
    st.markdown("**Generate CSV templates with estimated geotechnical properties - no lab tests needed!**")
    
    # Initialize estimator
    geo_estimator = GeotechnicalEstimator()
    
    st.subheader("🪨 Step 1: Estimate Geotechnical Properties")
    
    # Rock type selection
    rock_types = list(geo_estimator.rock_properties.keys())
    selected_rock = st.selectbox("Select your rock type:", rock_types)
    
    col1, col2 = st.columns(2)
    
    with col1:
        weathering = st.selectbox(
            "Weathering condition:",
            list(geo_estimator.weathering_modifiers.keys()),
            index=1
        )
    
    with col2:
        joints = st.selectbox(
            "Joint condition:",
            list(geo_estimator.joint_modifiers.keys()),
            index=1
        )
    
    # Get estimated properties
    if st.button("🔄 Estimate Geotechnical Properties"):
        estimated_props = geo_estimator.estimate_from_rock_type(
            selected_rock, weathering, joints, add_uncertainty=False
        )
        
        st.success("✅ Geotechnical properties estimated!")
        
        col1, col2, col3 = st.columns(3)
        with col1:
            st.metric("Unit Weight", f"{estimated_props['unit_weight_kN_m3']:.2f} kN/m³")
        with col2:
            st.metric("Cohesion", f"{estimated_props['cohesion_kPa']:.2f} kPa")
        with col3:
            st.metric("Friction Angle", f"{estimated_props['friction_angle_deg']:.2f}°")
        
        # Store in session state
        st.session_state['geo_props'] = estimated_props
    
    # Step 2: Create template
    if 'geo_props' in st.session_state:
        st.subheader("📊 Step 2: Create CSV Template")
        
        num_rows = st.number_input("Number of rows in template:", min_value=1, max_value=1000, value=10)
        
        if st.button("📋 Generate CSV Template"):
            # Create template with estimated geotechnical properties
            geo_props = st.session_state['geo_props']
            
            template_data = {
                'unit_weight_kN_m3': [geo_props['unit_weight_kN_m3']] * num_rows,
                'cohesion_kPa': [geo_props['cohesion_kPa']] * num_rows,
                'friction_angle_deg': [geo_props['friction_angle_deg']] * num_rows,
                'slope_angle_deg': [35.0] * num_rows,  # Default values
                'slope_height_m': [25.0] * num_rows,
                'crack_probability': [0.5] * num_rows,
                'pore_pressure_ratio': [0.3] * num_rows,
                'displacement_mm': [0.2] * num_rows,
                'displacement_velocity_mm_hr': [0.0] * num_rows,
                'displacement_acceleration_mm_hr2': [0.0] * num_rows,
                'cumulative_rainfall_24h': [10.0] * num_rows,
                'avg_temp_24h': [25.0] * num_rows
            }
            
            template_df = pd.DataFrame(template_data)
            
            st.success(f"✅ Template created with {num_rows} rows!")
            st.markdown("**📋 Template Preview:**")
            st.dataframe(template_df.head())
            
            # Download button
            csv_template = template_df.to_csv(index=False)
            st.download_button(
                label="📥 Download CSV Template",
                data=csv_template,
                file_name=f"rockfall_template_{selected_rock.lower()}_{num_rows}rows.csv",
                mime="text/csv"
            )
            
            st.markdown("### 🎯 How to Use This Template:")
            st.markdown("""
            1. **Download the template** above
            2. **Open in Excel/Sheets** and modify the values you can measure:
               - `slope_angle_deg` - Measure with inclinometer
               - `slope_height_m` - Measure with tape
               - `crack_probability` - Visual estimate (0-1)
               - `pore_pressure_ratio` - Water conditions (0=dry, 0.8=wet)
               - `cumulative_rainfall_24h` - Weather data
               - `avg_temp_24h` - Weather data
               - `displacement_*` - Monitoring data (or leave defaults)
            3. **Keep the geotechnical properties** (already estimated!)
            4. **Upload to CSV predictor** for batch predictions
            """)

def create_multiple_rock_templates():
    """Create templates for multiple rock types"""
    st.title("🏭 Multiple Rock Type Templates")
    st.markdown("**Generate templates for different rock types in your mine**")
    
    geo_estimator = GeotechnicalEstimator()
    
    # Common mining rock types
    mining_rocks = {
        'Coal Mine': 'Coal',
        'Iron Ore Mine': 'Iron Ore', 
        'Limestone Quarry': 'Limestone',
        'Granite Quarry': 'Granite',
        'Sandstone Quarry': 'Sandstone'
    }
    
    selected_mine_type = st.selectbox("Select your mine type:", list(mining_rocks.keys()))
    rock_type = mining_rocks[selected_mine_type]
    
    # Default conditions for mining
    weathering = "Moderately Weathered"
    joints = "Moderately Jointed"
    
    st.info(f"**Selected**: {rock_type} - {weathering} - {joints}")
    
    if st.button("🚀 Generate Mining Template"):
        # Get estimated properties
        estimated_props = geo_estimator.estimate_from_rock_type(
            rock_type, weathering, joints, add_uncertainty=False
        )
        
        # Create template with mining-specific defaults
        template_data = {
            'unit_weight_kN_m3': [estimated_props['unit_weight_kN_m3']] * 20,
            'cohesion_kPa': [estimated_props['cohesion_kPa']] * 20,
            'friction_angle_deg': [estimated_props['friction_angle_deg']] * 20,
            'slope_angle_deg': [40.0] * 20,  # Typical mining slope
            'slope_height_m': [30.0] * 20,   # Typical bench height
            'crack_probability': [0.4] * 20,  # Some cracking expected
            'pore_pressure_ratio': [0.3] * 20,  # Some moisture
            'displacement_mm': [0.2] * 20,
            'displacement_velocity_mm_hr': [0.0] * 20,
            'displacement_acceleration_mm_hr2': [0.0] * 20,
            'cumulative_rainfall_24h': [15.0] * 20,  # Moderate rainfall
            'avg_temp_24h': [25.0] * 20
        }
        
        template_df = pd.DataFrame(template_data)
        
        st.success("✅ Mining template created!")
        st.dataframe(template_df.head())
        
        # Download
        csv_template = template_df.to_csv(index=False)
        st.download_button(
            label=f"📥 Download {selected_mine_type} Template",
            data=csv_template,
            file_name=f"{selected_mine_type.lower().replace(' ', '_')}_template.csv",
            mime="text/csv"
        )

def main():
    """Main template generator interface"""
    tab1, tab2 = st.tabs(["📋 Custom Template", "🏭 Mining Templates"])
    
    with tab1:
        create_csv_template()
    
    with tab2:
        create_multiple_rock_templates()

if __name__ == "__main__":
    main()
