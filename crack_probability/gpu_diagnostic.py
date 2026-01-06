#!/usr/bin/env python3
"""
Comprehensive GPU diagnostic script
Identifies why TensorFlow can't detect GPU
"""

import os
import sys
import subprocess
import platform

def run_command(cmd):
    """Run command and return output"""
    try:
        result = subprocess.run(cmd, shell=True, capture_output=True, text=True)
        return result.stdout.strip(), result.stderr.strip(), result.returncode
    except Exception as e:
        return "", str(e), 1

def check_nvidia_driver():
    """Check NVIDIA driver installation"""
    print("🔍 Checking NVIDIA Driver...")
    stdout, stderr, code = run_command("nvidia-smi")
    
    if code == 0:
        print("✅ NVIDIA driver is installed")
        print("Driver info:")
        lines = stdout.split('\n')
        for line in lines[:6]:  # First few lines contain driver info
            if line.strip():
                print(f"  {line}")
        return True
    else:
        print("❌ NVIDIA driver not found or not working")
        print(f"Error: {stderr}")
        return False

def check_cuda_installation():
    """Check CUDA installation"""
    print("\n🔍 Checking CUDA Installation...")
    
    # Check nvcc
    stdout, stderr, code = run_command("nvcc --version")
    if code == 0:
        print("✅ CUDA compiler (nvcc) found")
        version_line = [line for line in stdout.split('\n') if 'release' in line.lower()]
        if version_line:
            print(f"  {version_line[0].strip()}")
    else:
        print("❌ CUDA compiler (nvcc) not found")
    
    # Check CUDA environment variables
    cuda_path = os.environ.get('CUDA_PATH')
    if cuda_path:
        print(f"✅ CUDA_PATH: {cuda_path}")
    else:
        print("❌ CUDA_PATH environment variable not set")
    
    # Check for CUDA libraries
    cuda_paths = [
        os.environ.get('CUDA_PATH'),
        'C:\\Program Files\\NVIDIA GPU Computing Toolkit\\CUDA\\v11.8',
        'C:\\Program Files\\NVIDIA GPU Computing Toolkit\\CUDA\\v11.2',
        'C:\\Program Files\\NVIDIA GPU Computing Toolkit\\CUDA\\v12.0',
    ]
    
    cuda_found = False
    for path in cuda_paths:
        if path and os.path.exists(path):
            print(f"✅ CUDA installation found at: {path}")
            cuda_found = True
            break
    
    if not cuda_found:
        print("❌ CUDA installation directory not found")
    
    return cuda_found

def check_cudnn():
    """Check cuDNN installation"""
    print("\n🔍 Checking cuDNN...")
    
    # Check conda cuDNN
    stdout, stderr, code = run_command("conda list cudnn")
    if "cudnn" in stdout:
        print("✅ cuDNN installed via conda")
        for line in stdout.split('\n'):
            if 'cudnn' in line and not line.startswith('#'):
                print(f"  {line.strip()}")
    else:
        print("❌ cuDNN not found in conda environment")

def check_tensorflow():
    """Check TensorFlow installation and GPU support"""
    print("\n🔍 Checking TensorFlow...")
    
    try:
        import tensorflow as tf
        print(f"✅ TensorFlow version: {tf.__version__}")
        
        # Check if TensorFlow was built with CUDA
        print(f"✅ Built with CUDA: {tf.test.is_built_with_cuda()}")
        print(f"✅ Built with GPU support: {tf.test.is_built_with_gpu_support()}")
        
        # List physical devices
        gpus = tf.config.list_physical_devices('GPU')
        print(f"📊 Physical GPUs detected: {len(gpus)}")
        
        if gpus:
            for i, gpu in enumerate(gpus):
                print(f"  GPU {i}: {gpu}")
        
        # Check CUDA version compatibility
        try:
            cuda_version = tf.sysconfig.get_build_info()['cuda_version']
            cudnn_version = tf.sysconfig.get_build_info()['cudnn_version']
            print(f"✅ TensorFlow built with CUDA: {cuda_version}")
            print(f"✅ TensorFlow built with cuDNN: {cudnn_version}")
        except:
            print("❌ Could not get CUDA/cuDNN build info")
            
    except ImportError:
        print("❌ TensorFlow not installed")
    except Exception as e:
        print(f"❌ TensorFlow error: {e}")

def check_environment():
    """Check environment variables"""
    print("\n🔍 Checking Environment Variables...")
    
    important_vars = [
        'CUDA_PATH',
        'CUDA_PATH_V11_8',
        'CUDA_PATH_V12_0',
        'PATH',
        'CONDA_DEFAULT_ENV'
    ]
    
    for var in important_vars:
        value = os.environ.get(var)
        if value:
            if var == 'PATH':
                # Check if CUDA is in PATH
                cuda_in_path = any('cuda' in path.lower() for path in value.split(os.pathsep))
                print(f"✅ {var}: {'CUDA found in PATH' if cuda_in_path else 'CUDA not in PATH'}")
            else:
                print(f"✅ {var}: {value}")
        else:
            print(f"❌ {var}: Not set")

def check_gpu_hardware():
    """Check GPU hardware"""
    print("\n🔍 Checking GPU Hardware...")
    
    # Use wmic to get GPU info on Windows
    if platform.system() == "Windows":
        stdout, stderr, code = run_command('wmic path win32_VideoController get name')
        if code == 0:
            lines = stdout.split('\n')
            gpus = [line.strip() for line in lines if line.strip() and 'Name' not in line]
            print("✅ Graphics cards found:")
            for gpu in gpus:
                if gpu:
                    print(f"  {gpu}")
                    if 'nvidia' in gpu.lower():
                        print("    ✅ NVIDIA GPU detected")
                    else:
                        print("    ⚠️  Non-NVIDIA GPU")
        else:
            print("❌ Could not detect graphics cards")

def provide_solutions():
    """Provide solutions based on findings"""
    print("\n" + "="*60)
    print("🔧 SOLUTIONS")
    print("="*60)
    
    print("\n1. If NVIDIA driver is missing:")
    print("   - Download from: https://www.nvidia.com/drivers")
    print("   - Install latest driver for your GPU")
    print("   - Restart computer")
    
    print("\n2. If CUDA is missing:")
    print("   - Your conda environment should have CUDA")
    print("   - Run: conda list cudatoolkit")
    print("   - If missing: conda install -c conda-forge cudatoolkit=11.8")
    
    print("\n3. If cuDNN is missing:")
    print("   - Run: conda install -c conda-forge cudnn=8.6")
    
    print("\n4. If TensorFlow can't see GPU:")
    print("   - Restart Anaconda Prompt")
    print("   - Reactivate environment: conda activate tf_gpu_anaconda")
    print("   - Try: pip uninstall tensorflow && pip install tensorflow==2.13.0")
    
    print("\n5. Environment variable issues:")
    print("   - Restart computer after CUDA installation")
    print("   - Check Windows Environment Variables")
    print("   - Add CUDA to PATH if missing")
    
    print("\n6. Quick test commands:")
    print("   - nvidia-smi (check driver)")
    print("   - nvcc --version (check CUDA)")
    print("   - python -c \"import tensorflow as tf; print(tf.config.list_physical_devices('GPU'))\"")

def main():
    print("🚀 GPU Diagnostic Tool")
    print("="*60)
    print(f"Platform: {platform.system()} {platform.release()}")
    print(f"Python: {sys.version}")
    print("="*60)
    
    # Run all checks
    driver_ok = check_nvidia_driver()
    cuda_ok = check_cuda_installation()
    check_cudnn()
    check_tensorflow()
    check_environment()
    check_gpu_hardware()
    
    # Provide solutions
    provide_solutions()
    
    print("\n" + "="*60)
    print("🎯 NEXT STEPS")
    print("="*60)
    
    if not driver_ok:
        print("❗ CRITICAL: Install NVIDIA driver first")
    elif not cuda_ok:
        print("❗ CRITICAL: CUDA installation issue")
    else:
        print("✅ Basic requirements seem OK")
        print("💡 Try restarting Anaconda Prompt and reactivating environment")

if __name__ == "__main__":
    main()