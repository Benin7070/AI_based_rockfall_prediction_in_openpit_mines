"""
Geotechnical Properties Estimator
Estimates unit weight, cohesion, and friction angle from easily observable parameters
"""

import pandas as pd
import numpy as np
import streamlit as st

class GeotechnicalEstimator:
    def __init__(self):
        """Initialize the geotechnical estimator with rock type databases"""
        
        # Rock type database with typical properties
        self.rock_properties = {
            'Granite': {
                'unit_weight': {'min': 24.0, 'max': 28.0, 'typical': 26.0},
                'cohesion': {'min': 20.0, 'max': 50.0, 'typical': 35.0},
                'friction_angle': {'min': 35.0, 'max': 45.0, 'typical': 40.0},
                'description': 'Hard, crystalline igneous rock'
            },
            'Limestone': {
                'unit_weight': {'min': 22.0, 'max': 26.0, 'typical': 24.0},
                'cohesion': {'min': 15.0, 'max': 40.0, 'typical': 25.0},
                'friction_angle': {'min': 30.0, 'max': 40.0, 'typical': 35.0},
                'description': 'Sedimentary carbonate rock'
            },
            'Sandstone': {
                'unit_weight': {'min': 20.0, 'max': 25.0, 'typical': 22.5},
                'cohesion': {'min': 10.0, 'max': 30.0, 'typical': 20.0},
                'friction_angle': {'min': 25.0, 'max': 35.0, 'typical': 30.0},
                'description': 'Clastic sedimentary rock'
            },
            'Shale': {
                'unit_weight': {'min': 18.0, 'max': 23.0, 'typical': 20.5},
                'cohesion': {'min': 5.0, 'max': 20.0, 'typical': 12.0},
                'friction_angle': {'min': 20.0, 'max': 30.0, 'typical': 25.0},
                'description': 'Fine-grained sedimentary rock'
            },
            'Basalt': {
                'unit_weight': {'min': 25.0, 'max': 30.0, 'typical': 27.5},
                'cohesion': {'min': 25.0, 'max': 50.0, 'typical': 37.5},
                'friction_angle': {'min': 35.0, 'max': 45.0, 'typical': 40.0},
                'description': 'Volcanic igneous rock'
            },
            'Quartzite': {
                'unit_weight': {'min': 24.0, 'max': 27.0, 'typical': 25.5},
                'cohesion': {'min': 30.0, 'max': 50.0, 'typical': 40.0},
                'friction_angle': {'min': 35.0, 'max': 45.0, 'typical': 40.0},
                'description': 'Metamorphic rock from sandstone'
            },
            'Slate': {
                'unit_weight': {'min': 22.0, 'max': 26.0, 'typical': 24.0},
                'cohesion': {'min': 15.0, 'max': 35.0, 'typical': 25.0},
                'friction_angle': {'min': 25.0, 'max': 35.0, 'typical': 30.0},
                'description': 'Fine-grained metamorphic rock'
            },
            'Coal': {
                'unit_weight': {'min': 12.0, 'max': 16.0, 'typical': 14.0},
                'cohesion': {'min': 3.0, 'max': 10.0, 'typical': 6.0},
                'friction_angle': {'min': 20.0, 'max': 30.0, 'typical': 25.0},
                'description': 'Combustible sedimentary rock'
            },
            'Iron Ore': {
                'unit_weight': {'min': 35.0, 'max': 50.0, 'typical': 42.0},
                'cohesion': {'min': 15.0, 'max': 35.0, 'typical': 25.0},
                'friction_angle': {'min': 30.0, 'max': 40.0, 'typical': 35.0},
                'description': 'Metallic ore deposit'
            }
        }
        
        # Weathering condition modifiers
        self.weathering_modifiers = {
            'Fresh/Unweathered': {'cohesion_factor': 1.0, 'friction_factor': 1.0, 'weight_factor': 1.0},
            'Slightly Weathered': {'cohesion_factor': 0.8, 'friction_factor': 0.95, 'weight_factor': 0.98},
            'Moderately Weathered': {'cohesion_factor': 0.6, 'friction_factor': 0.9, 'weight_factor': 0.95},
            'Highly Weathered': {'cohesion_factor': 0.4, 'friction_factor': 0.8, 'weight_factor': 0.9},
            'Completely Weathered': {'cohesion_factor': 0.2, 'friction_factor': 0.7, 'weight_factor': 0.85}
        }
        
        # Joint/fracture condition modifiers
        self.joint_modifiers = {
            'Massive (No joints)': {'cohesion_factor': 1.0, 'friction_factor': 1.0},
            'Slightly Jointed': {'cohesion_factor': 0.9, 'friction_factor': 0.95},
            'Moderately Jointed': {'cohesion_factor': 0.7, 'friction_factor': 0.9},
            'Highly Jointed': {'cohesion_factor': 0.5, 'friction_factor': 0.8},
            'Intensely Jointed': {'cohesion_factor': 0.3, 'friction_factor': 0.7}
        }
    
    def estimate_from_rock_type(self, rock_type, weathering='Fresh/Unweathered', 
                               joint_condition='Slightly Jointed', add_uncertainty=True):
        """Estimate geotechnical properties from rock type and conditions"""
        
        if rock_type not in self.rock_properties:
            raise ValueError(f"Unknown rock type: {rock_type}")
        
        # Get base properties
        base_props = self.rock_properties[rock_type]
        
        # Get modifiers
        weather_mod = self.weathering_modifiers[weathering]
        joint_mod = self.joint_modifiers[joint_condition]
        
        # Calculate modified properties
        unit_weight = base_props['unit_weight']['typical'] * weather_mod['weight_factor']
        cohesion = base_props['cohesion']['typical'] * weather_mod['cohesion_factor'] * joint_mod['cohesion_factor']
        friction_angle = base_props['friction_angle']['typical'] * weather_mod['friction_factor'] * joint_mod['friction_factor']
        
        # Add uncertainty if requested
        if add_uncertainty:
            unit_weight += np.random.normal(0, unit_weight * 0.05)  # 5% uncertainty
            cohesion += np.random.normal(0, cohesion * 0.1)        # 10% uncertainty
            friction_angle += np.random.normal(0, friction_angle * 0.05)  # 5% uncertainty
        
        # Ensure values are within reasonable bounds
        unit_weight = np.clip(unit_weight, 12.0, 50.0)
        cohesion = np.clip(cohesion, 3.0, 50.0)
        friction_angle = np.clip(friction_angle, 15.0, 50.0)
        
        return {
            'unit_weight_kN_m3': round(unit_weight, 2),
            'cohesion_kPa': round(cohesion, 2),
            'friction_angle_deg': round(friction_angle, 2)
        }
    
    def estimate_from_field_observations(self, hardness_scale, color, texture, 
                                       visible_joints, weathering_signs):
        """Estimate properties from simple field observations"""
        
        # Simple rock identification based on observations
        estimated_rock_type = self._identify_rock_type(hardness_scale, color, texture)
        
        # Determine weathering condition
        weathering_condition = self._assess_weathering(weathering_signs)
        
        # Determine joint condition
        joint_condition = self._assess_joints(visible_joints)
        
        # Get estimated properties
        properties = self.estimate_from_rock_type(
            estimated_rock_type, weathering_condition, joint_condition
        )
        
        return {
            **properties,
            'estimated_rock_type': estimated_rock_type,
            'weathering_condition': weathering_condition,
            'joint_condition': joint_condition,
            'confidence': self._calculate_confidence(hardness_scale, visible_joints, weathering_signs)
        }
    
    def _identify_rock_type(self, hardness, color, texture):
        """Simple rock identification from field observations"""
        
        # Very simplified rock identification logic
        if hardness >= 7:  # Very hard
            if 'light' in color.lower() or 'gray' in color.lower():
                return 'Granite'
            else:
                return 'Basalt'
        elif hardness >= 5:  # Medium hard
            if 'red' in color.lower() or 'brown' in color.lower():
                return 'Sandstone'
            else:
                return 'Limestone'
        elif hardness >= 3:  # Medium
            if 'layered' in texture.lower():
                return 'Slate'
            else:
                return 'Shale'
        else:  # Soft
            if 'black' in color.lower():
                return 'Coal'
            else:
                return 'Shale'
    
    def _assess_weathering(self, weathering_signs):
        """Assess weathering condition from signs"""
        signs_count = len([s for s in weathering_signs if s])
        
        if signs_count == 0:
            return 'Fresh/Unweathered'
        elif signs_count <= 1:
            return 'Slightly Weathered'
        elif signs_count <= 2:
            return 'Moderately Weathered'
        elif signs_count <= 3:
            return 'Highly Weathered'
        else:
            return 'Completely Weathered'
    
    def _assess_joints(self, joint_description):
        """Assess joint condition from description"""
        joint_lower = joint_description.lower()
        
        if 'none' in joint_lower or 'massive' in joint_lower:
            return 'Massive (No joints)'
        elif 'few' in joint_lower or 'slight' in joint_lower:
            return 'Slightly Jointed'
        elif 'moderate' in joint_lower or 'some' in joint_lower:
            return 'Moderately Jointed'
        elif 'many' in joint_lower or 'high' in joint_lower:
            return 'Highly Jointed'
        else:
            return 'Intensely Jointed'
    
    def _calculate_confidence(self, hardness, joints, weathering):
        """Calculate confidence level of estimation"""
        confidence = 0.5  # Base confidence
        
        # Higher confidence for clearer hardness values
        if hardness >= 7 or hardness <= 3:
            confidence += 0.2
        
        # Higher confidence for clear joint descriptions
        if any(word in joints.lower() for word in ['none', 'few', 'many', 'massive']):
            confidence += 0.15
        
        # Higher confidence for clear weathering signs
        if len(weathering) >= 2:
            confidence += 0.15
        
        return min(confidence, 0.95)  # Cap at 95%
    
    def create_streamlit_interface(self):
        """Create Streamlit interface for geotechnical estimation"""
        
        st.header("🔍 Geotechnical Properties Estimator")
        st.markdown("Don't have lab test results? Estimate geotechnical properties using these methods:")
        
        # Method selection
        method = st.selectbox(
            "Choose estimation method:",
            ["Rock Type Database", "Field Observations", "Regional Correlations"]
        )
        
        if method == "Rock Type Database":
            return self._rock_type_interface()
        elif method == "Field Observations":
            return self._field_observations_interface()
        else:
            return self._regional_correlations_interface()
    
    def _rock_type_interface(self):
        """Interface for rock type based estimation"""
        
        st.subheader("🪨 Rock Type Based Estimation")
        
        col1, col2 = st.columns(2)
        
        with col1:
            rock_type = st.selectbox(
                "Select rock type:",
                list(self.rock_properties.keys()),
                help="Choose the dominant rock type in your slope"
            )
            
            weathering = st.selectbox(
                "Weathering condition:",
                list(self.weathering_modifiers.keys()),
                index=1,  # Default to "Slightly Weathered"
                help="Assess the degree of rock weathering"
            )
        
        with col2:
            joint_condition = st.selectbox(
                "Joint/Fracture condition:",
                list(self.joint_modifiers.keys()),
                index=1,  # Default to "Slightly Jointed"
                help="Assess the degree of rock fracturing"
            )
            
            add_uncertainty = st.checkbox(
                "Add natural uncertainty",
                value=True,
                help="Adds realistic variation to estimates"
            )
        
        # Show rock description
        if rock_type in self.rock_properties:
            st.info(f"**{rock_type}:** {self.rock_properties[rock_type]['description']}")
        
        # Calculate properties
        if st.button("🔄 Estimate Properties"):
            try:
                properties = self.estimate_from_rock_type(
                    rock_type, weathering, joint_condition, add_uncertainty
                )
                
                st.success("✅ Properties estimated successfully!")
                
                col1, col2, col3 = st.columns(3)
                with col1:
                    st.metric("Unit Weight", f"{properties['unit_weight_kN_m3']:.2f} kN/m³")
                with col2:
                    st.metric("Cohesion", f"{properties['cohesion_kPa']:.2f} kPa")
                with col3:
                    st.metric("Friction Angle", f"{properties['friction_angle_deg']:.2f}°")
                
                return properties
                
            except Exception as e:
                st.error(f"Error in estimation: {e}")
                return None
        
        return None
    
    def _field_observations_interface(self):
        """Interface for field observation based estimation"""
        
        st.subheader("👁️ Field Observation Based Estimation")
        st.markdown("Estimate properties from simple field observations:")
        
        col1, col2 = st.columns(2)
        
        with col1:
            hardness = st.slider(
                "Rock hardness (Mohs scale):",
                min_value=1, max_value=10, value=5,
                help="1=Soft (fingernail), 5=Medium (knife), 10=Very hard (diamond)"
            )
            
            color = st.selectbox(
                "Dominant rock color:",
                ["Light gray", "Dark gray", "Black", "Brown", "Red", "White", "Green"],
                help="Overall color of fresh rock surface"
            )
            
            texture = st.selectbox(
                "Rock texture:",
                ["Fine-grained", "Medium-grained", "Coarse-grained", "Layered", "Crystalline"],
                help="Grain size and structure of the rock"
            )
        
        with col2:
            joints = st.text_input(
                "Joint/fracture description:",
                placeholder="e.g., few widely spaced joints",
                help="Describe visible fractures and joints"
            )
            
            st.markdown("**Weathering signs observed:**")
            weathering_signs = []
            weathering_signs.append(st.checkbox("Discoloration/staining"))
            weathering_signs.append(st.checkbox("Surface cracking"))
            weathering_signs.append(st.checkbox("Loose/crumbly material"))
            weathering_signs.append(st.checkbox("Rust/oxidation"))
            weathering_signs.append(st.checkbox("Vegetation growth in cracks"))
        
        if st.button("🔄 Estimate from Observations"):
            if joints.strip():
                try:
                    result = self.estimate_from_field_observations(
                        hardness, color, texture, joints, weathering_signs
                    )
                    
                    st.success("✅ Properties estimated from field observations!")
                    
                    # Show results
                    col1, col2, col3 = st.columns(3)
                    with col1:
                        st.metric("Unit Weight", f"{result['unit_weight_kN_m3']:.2f} kN/m³")
                    with col2:
                        st.metric("Cohesion", f"{result['cohesion_kPa']:.2f} kPa")
                    with col3:
                        st.metric("Friction Angle", f"{result['friction_angle_deg']:.2f}°")
                    
                    # Show interpretation
                    st.markdown("**Interpretation:**")
                    st.info(f"""
                    - **Estimated Rock Type:** {result['estimated_rock_type']}
                    - **Weathering Condition:** {result['weathering_condition']}
                    - **Joint Condition:** {result['joint_condition']}
                    - **Confidence Level:** {result['confidence']:.1%}
                    """)
                    
                    return {
                        'unit_weight_kN_m3': result['unit_weight_kN_m3'],
                        'cohesion_kPa': result['cohesion_kPa'],
                        'friction_angle_deg': result['friction_angle_deg']
                    }
                    
                except Exception as e:
                    st.error(f"Error in estimation: {e}")
                    return None
            else:
                st.warning("Please provide a description of joint/fracture conditions.")
                return None
        
        return None
    
    def _regional_correlations_interface(self):
        """Interface for regional correlation based estimation"""
        
        st.subheader("🌍 Regional Correlation Based Estimation")
        st.markdown("Use typical values for your mining region:")
        
        # Regional databases (simplified)
        regions = {
            "Appalachian Coal Region (USA)": {
                'unit_weight_kN_m3': 22.0, 'cohesion_kPa': 15.0, 'friction_angle_deg': 28.0
            },
            "Iron Ore - Pilbara (Australia)": {
                'unit_weight_kN_m3': 40.0, 'cohesion_kPa': 25.0, 'friction_angle_deg': 35.0
            },
            "Copper - Andes Mountains": {
                'unit_weight_kN_m3': 26.0, 'cohesion_kPa': 30.0, 'friction_angle_deg': 38.0
            },
            "Gold - Canadian Shield": {
                'unit_weight_kN_m3': 27.0, 'cohesion_kPa': 35.0, 'friction_angle_deg': 40.0
            },
            "Limestone Quarries - Europe": {
                'unit_weight_kN_m3': 24.0, 'cohesion_kPa': 25.0, 'friction_angle_deg': 35.0
            },
            "Custom Values": {
                'unit_weight_kN_m3': 22.0, 'cohesion_kPa': 20.0, 'friction_angle_deg': 30.0
            }
        }
        
        selected_region = st.selectbox(
            "Select similar mining region:",
            list(regions.keys()),
            help="Choose a region with similar geology to your site"
        )
        
        if selected_region == "Custom Values":
            st.markdown("**Enter approximate ranges based on similar sites:**")
            col1, col2, col3 = st.columns(3)
            
            with col1:
                unit_weight = st.slider("Unit Weight (kN/m³)", 15.0, 45.0, 22.0)
            with col2:
                cohesion = st.slider("Cohesion (kPa)", 5.0, 50.0, 20.0)
            with col3:
                friction_angle = st.slider("Friction Angle (°)", 20.0, 45.0, 30.0)
        else:
            base_values = regions[selected_region]
            
            st.markdown("**Adjust typical values for local conditions:**")
            col1, col2, col3 = st.columns(3)
            
            with col1:
                unit_weight = st.slider(
                    "Unit Weight (kN/m³)", 
                    15.0, 45.0, 
                    float(base_values['unit_weight_kN_m3'])
                )
            with col2:
                cohesion = st.slider(
                    "Cohesion (kPa)", 
                    5.0, 50.0, 
                    float(base_values['cohesion_kPa'])
                )
            with col3:
                friction_angle = st.slider(
                    "Friction Angle (°)", 
                    20.0, 45.0, 
                    float(base_values['friction_angle_deg'])
                )
        
        # Adjustment factors
        st.markdown("**Local condition adjustments:**")
        col1, col2 = st.columns(2)
        
        with col1:
            water_condition = st.selectbox(
                "Water conditions:",
                ["Dry", "Occasional seepage", "Persistent seepage", "Flowing water"],
                help="Presence of water reduces effective stress"
            )
        
        with col2:
            structural_condition = st.selectbox(
                "Structural condition:",
                ["Intact rock", "Minor fractures", "Moderate fractures", "Highly fractured"],
                help="Fractures reduce rock strength"
            )
        
        # Apply adjustments
        water_factors = {"Dry": 1.0, "Occasional seepage": 0.9, "Persistent seepage": 0.8, "Flowing water": 0.7}
        structure_factors = {"Intact rock": 1.0, "Minor fractures": 0.9, "Moderate fractures": 0.7, "Highly fractured": 0.5}
        
        adjusted_cohesion = cohesion * water_factors[water_condition] * structure_factors[structural_condition]
        adjusted_friction = friction_angle * water_factors[water_condition] * structure_factors[structural_condition]
        
        if st.button("✅ Use These Values"):
            st.success("✅ Regional correlation values applied!")
            
            col1, col2, col3 = st.columns(3)
            with col1:
                st.metric("Unit Weight", f"{unit_weight:.2f} kN/m³")
            with col2:
                st.metric("Adjusted Cohesion", f"{adjusted_cohesion:.2f} kPa")
            with col3:
                st.metric("Adjusted Friction Angle", f"{adjusted_friction:.2f}°")
            
            return {
                'unit_weight_kN_m3': round(unit_weight, 2),
                'cohesion_kPa': round(adjusted_cohesion, 2),
                'friction_angle_deg': round(adjusted_friction, 2)
            }
        
        return None

# Example usage function
def main():
    """Example usage of the geotechnical estimator"""
    estimator = GeotechnicalEstimator()
    
    # Example 1: Rock type based estimation
    print("Example 1: Granite slope, moderately weathered, highly jointed")
    props1 = estimator.estimate_from_rock_type(
        rock_type='Granite',
        weathering='Moderately Weathered',
        joint_condition='Highly Jointed'
    )
    print(f"Estimated properties: {props1}")
    
    # Example 2: Field observation based estimation
    print("\nExample 2: Field observations")
    props2 = estimator.estimate_from_field_observations(
        hardness_scale=6,
        color='Light gray',
        texture='Crystalline',
        visible_joints='moderately spaced joints',
        weathering_signs=[True, False, True, False, False]  # Some weathering signs
    )
    print(f"Estimated properties: {props2}")

if __name__ == "__main__":
    main()
