"""
Complete Rockfall Prediction Analysis Pipeline
Runs the entire analysis and training pipeline in sequence
"""

import os
import sys
import subprocess
import time
from datetime import datetime

def run_script(script_name, description):
    """Run a Python script and handle errors"""
    print(f"\n{'='*60}")
    print(f"Running: {description}")
    print(f"Script: {script_name}")
    print(f"Started at: {datetime.now().strftime('%H:%M:%S')}")
    print('='*60)
    
    try:
        start_time = time.time()
        result = subprocess.run([sys.executable, script_name], 
                              capture_output=True, text=True, check=True)
        
        end_time = time.time()
        duration = end_time - start_time
        
        print(f"{description} completed successfully!")
        print(f"Duration: {duration:.2f} seconds")
        
        if result.stdout:
            print("\nOutput:")
            print(result.stdout)
        
        return True
        
    except subprocess.CalledProcessError as e:
        print(f"{description} failed!")
        print(f"Error code: {e.returncode}")
        
        if e.stdout:
            print("\nOutput:")
            print(e.stdout)
        
        if e.stderr:
            print("\nError details:")
            print(e.stderr)
        
        return False
    
    except Exception as e:
        print(f"Unexpected error in {description}: {e}")
        return False

def check_requirements():
    """Check if required files exist"""
    print("Checking requirements...")
    
    required_files = [
        'final_dataset.csv',
        'data_analysis.py',
        'gpu_random_forest.py',
        'prediction_interface.py'
    ]
    
    missing_files = []
    for file in required_files:
        if not os.path.exists(file):
            missing_files.append(file)
    
    if missing_files:
        print(f"Missing required files: {missing_files}")
        return False
    
    print("All required files found!")
    return True

def install_requirements():
    """Install required packages"""
    print("\nInstalling requirements...")
    
    if os.path.exists('requirements.txt'):
        try:
            subprocess.run([sys.executable, '-m', 'pip', 'install', '-r', 'requirements.txt'], 
                         check=True)
            print("Requirements installed successfully!")
            return True
        except subprocess.CalledProcessError as e:
            print(f"Failed to install requirements: {e}")
            return False
    else:
        print("requirements.txt not found, skipping installation")
        return True

def main():
    """Main execution pipeline"""
    print("ROCKFALL PREDICTION ANALYSIS PIPELINE")
    print("="*60)
    print(f"Started at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print("="*60)
    
    # Check requirements
    if not check_requirements():
        print("\nPipeline aborted due to missing files!")
        return False
    
    # Install requirements
    if not install_requirements():
        print("\nContinuing without installing requirements...")
    
    # Pipeline steps
    steps = [
        ('data_analysis.py', 'Dataset Analysis & Visualization'),
        ('gpu_random_forest.py', 'Model Training & Evaluation')
    ]
    
    success_count = 0
    total_start_time = time.time()
    
    # Execute each step
    for script, description in steps:
        success = run_script(script, description)
        if success:
            success_count += 1
        else:
            print(f"\n{description} failed, but continuing with pipeline...")
    
    # Final summary
    total_duration = time.time() - total_start_time
    
    print("\n" + "="*60)
    print("PIPELINE SUMMARY")
    print("="*60)
    print(f"Completed steps: {success_count}/{len(steps)}")
    print(f"Total duration: {total_duration:.2f} seconds")
    print(f"Finished at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    
    # List generated files
    generated_files = [
        'rockfall_rf_model.joblib',
        'factor_of_safety_analysis.png',
        'correlation_heatmap.png',
        'feature_importance.png',
        'model_results.png',
        'dataset_analysis_report.md'
    ]
    
    existing_files = [f for f in generated_files if os.path.exists(f)]
    
    if existing_files:
        print(f"\nGenerated files ({len(existing_files)}):")
        for file in existing_files:
            file_size = os.path.getsize(file) / 1024  # KB
            print(f"   {file} ({file_size:.1f} KB)")
    
    # Next steps
    print("\nNEXT STEPS:")
    print("1. Review the analysis report: dataset_analysis_report.md")
    print("2. Check model performance plots: model_results.png")
    print("3. Launch the prediction interface:")
    print("   streamlit run prediction_interface.py")
    print("4. Open browser to: http://localhost:8501")
    
    if success_count == len(steps):
        print("\nPipeline completed successfully!")
        return True
    else:
        print(f"\nPipeline completed with {len(steps) - success_count} errors.")
        return False

if __name__ == "__main__":
    try:
        success = main()
        sys.exit(0 if success else 1)
    except KeyboardInterrupt:
        print("\n\nPipeline interrupted by user!")
        sys.exit(1)
    except Exception as e:
        print(f"\n\nUnexpected error: {e}")
        sys.exit(1)
