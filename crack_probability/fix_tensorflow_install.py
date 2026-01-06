#!/usr/bin/env python3
"""
Quick fix for TensorFlow GPU installation issue
Provides alternative installation commands when conda fails
"""

import subprocess
import sys
import os

def run_command(command, description):
    """Run a command and handle errors"""
    print(f"\n🔄 {description}")
    print(f"Command: {command}")
    
    try:
        result = subprocess.run(command, shell=True, capture_output=True, text=True)
        if result.returncode == 0:
            print(f"✅ Success: {description}")
            if result.stdout:
                print(result.stdout)
        else:
            print(f"❌ Failed: {description}")
            print(f"Error: {result.stderr}")
            return False
    except Exception as e:
        print(f"❌ Exception: {e}")
        return False
    
    return True

def main():
    print("🚀 TensorFlow GPU Installation Fix")
    print("=" * 50)
    
    # Check if we're in conda environment
    conda_env = os.environ.get('CONDA_DEFAULT_ENV')
    if conda_env:
        print(f"📍 Current conda environment: {conda_env}")
    else:
        print("⚠️  Not in a conda environment")
    
    print("\n🎯 Recommended Solution:")
    print("Since tensorflow-gpu=2.13 is not available via conda,")
    print("we'll use pip to install TensorFlow 2.13 instead.")
    
    # Option 1: Install TensorFlow 2.13 via pip
    print("\n" + "="*50)
    print("OPTION 1: Install TensorFlow 2.13 via pip")
    print("="*50)
    
    commands = [
        ("pip install --upgrade pip", "Upgrade pip"),
        ("pip install tensorflow==2.13.0", "Install TensorFlow 2.13"),
    ]
    
    for cmd, desc in commands:
        print(f"\nRun this command:")
        print(f"  {cmd}")
    
    # Option 2: Use latest conda version
    print("\n" + "="*50)
    print("OPTION 2: Use latest conda TensorFlow version")
    print("="*50)
    
    print("\nRun this command:")
    print("  conda install -c conda-forge tensorflow-gpu")
    print("  (This will install the latest available version)")
    
    # Option 3: Check what's available
    print("\n" + "="*50)
    print("OPTION 3: Check available versions")
    print("="*50)
    
    print("\nTo see available conda versions:")
    print("  conda search tensorflow-gpu -c conda-forge")
    
    print("\nTo see available pip versions:")
    print("  pip index versions tensorflow")
    
    print("\n🎯 RECOMMENDED IMMEDIATE FIX:")
    print("Run these commands in your Anaconda Prompt:")
    print("  conda activate tf_gpu_anaconda")
    print("  pip install tensorflow==2.13.0")
    print("  python check_gpu.py")

if __name__ == "__main__":
    main()