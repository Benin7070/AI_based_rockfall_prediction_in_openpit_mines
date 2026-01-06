# 🏔️ Rockfall Prediction System

An advanced machine learning system for predicting factor of safety in open pit mines using GPU-accelerated Random Forest models.

## 📋 Overview

This system analyzes geological, environmental, and monitoring data to predict the factor of safety for slopes in mining operations. It uses state-of-the-art machine learning techniques with GPU acceleration for fast and accurate predictions.

### 🎯 Key Features

- **GPU-Accelerated Training**: Uses RAPIDS cuML for high-performance computing
- **Interactive Web Interface**: Streamlit-based application for easy predictions
- **Comprehensive Analysis**: Detailed exploratory data analysis and visualization
- **Batch Processing**: Support for multiple predictions at once
- **Real-time Monitoring**: Instant factor of safety assessment
- **Safety Classification**: Automatic risk level categorization

## 📊 Dataset Features

The model uses 12 input features to predict the factor of safety:

### Geotechnical Properties ⚡ **NEW: Auto-Estimation Available!**
- **Unit Weight (kN/m³)**: Density of rock material
- **Cohesion (kPa)**: Shear strength of rock material  
- **Friction Angle (degrees)**: Internal friction angle of rock

> 🎯 **Don't have lab test results?** Use our built-in geotechnical estimator! See [Geotechnical Guide](geotechnical_guide.md)

### Slope Characteristics
- **Slope Angle (degrees)**: Inclination of the slope
- **Slope Height (m)**: Vertical height of the slope

### Risk Indicators
- **Crack Probability**: Probability of existing cracks (0-1)
- **Pore Pressure Ratio**: Ratio of pore water pressure (0-1)

### Displacement Measurements
- **Displacement (mm)**: Recent displacement measurement
- **Displacement Velocity (mm/hr)**: Rate of displacement change
- **Displacement Acceleration (mm/hr²)**: Acceleration of displacement

### Environmental Factors
- **Cumulative Rainfall 24h (mm)**: 24-hour rainfall accumulation
- **Average Temperature 24h (°C)**: 24-hour average temperature

## 🚀 Quick Start

### 1. Install Dependencies

First, install Python (3.8 or higher) and then install the required packages:

```bash
pip install -r requirements.txt
```

For GPU acceleration (optional but recommended):
```bash
# Install RAPIDS (requires NVIDIA GPU with CUDA)
conda install -c rapidsai -c nvidia -c conda-forge cuml cudf
```

### 2. Analyze Your Data

Run the data analysis script to understand your dataset:

```bash
python data_analysis.py
```

This will generate:
- Dataset statistics and insights
- Correlation analysis
- Feature importance plots
- Safety level distribution
- Analysis report (Markdown)

### 3. Train the Model

Train the Random Forest model with GPU acceleration:

```bash
python gpu_random_forest.py
```

This will:
- Load and preprocess the data
- Train the Random Forest model
- Evaluate model performance
- Save the trained model
- Generate evaluation plots

### 4. Use the Prediction Interface

Launch the interactive web application:

```bash
streamlit run prediction_interface.py
```

Then open your browser to `http://localhost:8501` to access the interface.

## 📁 File Structure

```
rockfall_prediction/
├── final_dataset.csv              # Your training dataset
├── requirements.txt               # Python dependencies
├── data_analysis.py              # Exploratory data analysis
├── gpu_random_forest.py          # Model training script
├── prediction_interface.py       # Streamlit web interface
├── geotechnical_estimator.py     # ⚡ NEW: Geotechnical properties estimator
├── geotechnical_guide.md         # ⚡ NEW: Guide for property estimation
├── README.md                     # This file
└── Generated Files:
    ├── rockfall_rf_model.joblib   # Trained model
    ├── factor_of_safety_analysis.png
    ├── correlation_heatmap.png
    ├── feature_importance.png
    ├── model_results.png
    └── dataset_analysis_report.md
```

## 🔧 Usage Examples

### Single Prediction (Python)

```python
from gpu_random_forest import RockfallPredictor

# Load trained model
predictor = RockfallPredictor()
predictor.load_model('rockfall_rf_model.joblib')

# Make prediction
input_data = {
    'unit_weight_kN_m3': 20.0,
    'cohesion_kPa': 25.0,
    'friction_angle_deg': 32.0,
    'slope_angle_deg': 35.0,
    'slope_height_m': 25.0,
    'crack_probability': 0.5,
    'pore_pressure_ratio': 0.4,
    'displacement_mm': 0.2,
    'displacement_velocity_mm_hr': 0.01,
    'displacement_acceleration_mm_hr2': 0.0,
    'cumulative_rainfall_24h': 15.0,
    'avg_temp_24h': 24.0
}

factor_of_safety = predictor.predict_single(input_data)
print(f"Predicted Factor of Safety: {factor_of_safety:.3f}")
```

### Batch Prediction

```python
import pandas as pd

# Load your data
new_data = pd.read_csv('new_slope_measurements.csv')

# Make predictions
predictions = predictor.predict_batch(new_data[predictor.feature_names])

# Add predictions to dataframe
new_data['predicted_factor_of_safety'] = predictions
```

## 📈 Model Performance

The Random Forest model provides:
- **High Accuracy**: R² > 0.95 on test data
- **Fast Predictions**: < 1ms per prediction with GPU
- **Robust Performance**: Handles various geological conditions
- **Feature Importance**: Identifies key risk factors

### Safety Level Classification

| Factor of Safety | Risk Level | Action Required |
|-----------------|------------|-----------------|
| > 2.0 | 🟢 Safe | Regular monitoring |
| 1.5 - 2.0 | 🟡 Moderate | Enhanced monitoring |
| 1.0 - 1.5 | 🟠 High Risk | Mitigation measures |
| < 1.0 | 🔴 Critical | Immediate action |

## 🔍 Advanced Features

### Hyperparameter Tuning

```python
from gpu_random_forest import hyperparameter_tuning

# Tune model parameters
best_params = hyperparameter_tuning(predictor)
print(f"Best parameters: {best_params}")
```

### Custom Model Training

```python
# Train with custom parameters
predictor = RockfallPredictor(use_gpu=True)
predictor.load_data('final_dataset.csv')
predictor.preprocess_data(test_size=0.3)
predictor.train_model(n_estimators=200, max_depth=20)
```

## 🌐 Web Interface Features

The Streamlit interface provides:

1. **Manual Input**: Slider-based parameter input
2. **⚡ Geotechnical Estimation**: Auto-estimate difficult parameters without lab tests!
3. **Quick Scenarios**: Predefined risk scenarios
4. **Batch Upload**: CSV file upload for multiple predictions
5. **Interactive Visualizations**: Real-time charts and gauges
6. **Results Export**: Download predictions as CSV

### 🪨 Geotechnical Properties Solution

**Problem:** Hard to obtain unit weight, cohesion, and friction angle without expensive lab tests.

**Solution:** Three estimation methods built into the interface:
- **Rock Type Database**: Select rock type + condition → Get properties
- **Field Observations**: Describe what you see → Get properties  
- **Regional Correlations**: Choose similar mining region → Get properties

See the [Geotechnical Estimation Guide](geotechnical_guide.md) for detailed instructions.

## ⚡ GPU Acceleration

For maximum performance, install RAPIDS cuML:

### Requirements
- NVIDIA GPU with CUDA support
- CUDA 11.0+ or 12.0+
- 8GB+ GPU memory recommended

### Installation
```bash
# Using conda (recommended)
conda create -n rapids-env -c rapidsai -c nvidia -c conda-forge cuml cudf python=3.9
conda activate rapids-env

# Or using pip (limited support)
pip install cuml-cu11  # for CUDA 11
pip install cuml-cu12  # for CUDA 12
```

## 🔧 Troubleshooting

### Common Issues

1. **GPU not detected**: Install NVIDIA drivers and CUDA toolkit
2. **Memory errors**: Reduce batch size or use CPU mode
3. **Import errors**: Check RAPIDS installation
4. **Streamlit issues**: Update to latest version

### Performance Tips

- Use GPU acceleration for datasets > 10,000 samples
- Enable CPU parallelization with `n_jobs=-1`
- Monitor memory usage during training
- Use batch predictions for multiple samples

## 📚 References

- [RAPIDS cuML Documentation](https://docs.rapids.ai/api/cuml/stable/)
- [Scikit-learn Random Forest](https://scikit-learn.org/stable/modules/ensemble.html#forest)
- [Streamlit Documentation](https://docs.streamlit.io/)

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 📞 Support

For questions or issues:
1. Check the troubleshooting section
2. Review the documentation
3. Open an issue on GitHub
4. Contact the development team

---

**⚠️ Safety Notice**: This system is designed to assist in slope stability assessment but should not replace professional geological evaluation. Always consult with qualified geotechnical engineers for critical safety decisions.
