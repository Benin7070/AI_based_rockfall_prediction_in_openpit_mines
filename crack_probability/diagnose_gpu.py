"""
GPU Setup Diagnostic Tool
Checks your system for GPU training readiness
"""

import subprocess
import sys
import os

def run_command(cmd):
    """Run a command and return output"""
    try:
        result = subprocess.run(cmd, shell=True, capture_output=True, text=True, timeout=5)
        return result.returncode == 0, result.stdout + result.stderr
    except Exception as e:
        return False, str(e)

def check_nvidia_driver():
    """Check if NVIDIA driver is installed"""
    print("\n1. Checking NVIDIA Driver...")
    success, output = run_command("nvidia-smi")
    if success:
        print("   ✓ NVIDIA driver installed")
        # Extract GPU name
        for line in output.split('\n'):
            if 'NVIDIA' in line or 'GeForce' in line or 'RTX' in line or 'GTX' in line:
                print(f"   GPU: {line.strip()}")
                break
        return True
    else:
        print("   ✗ NVIDIA driver not found")
        print("   → Install from: https://www.nvidia.com/Download/index.aspx")
        return False

def check_cuda():
    """Check if CUDA is installed"""
    print("\n2. Checking CUDA Toolkit...")
    success, output = run_command("nvcc --version")
    if success:
        print("   ✓ CUDA Toolkit installed")
        for line in output.split('\n'):
            if 'release' in line.lower():
                print(f"   {line.strip()}")
        return True
    else:
        print("   ✗ CUDA Toolkit not found")
        print("   → Install from: https://developer.nvidia.com/cuda-11.2.0-download-archive")
        return False

def check_cudnn():
    """Check if cuDNN is installed"""
    print("\n3. Checking cuDNN...")
    cuda_path = os.environ.get('CUDA_PATH', 'C:\\Program Files\\NVIDIA GPU Computing Toolkit\\CUDA\\v11.2')
    cudnn_dll = os.path.join(cuda_path, 'bin', 'cudnn64_8.dll')
    
    if os.path.exists(cudnn_dll):
        print("   ✓ cuDNN found")
        print(f"   Location: {cudnn_dll}")
        return True
    else:
        print("   ✗ cuDNN not found")
        print(f"   Expected location: {cudnn_dll}")
        print("   → Download from: https://developer.nvidia.com/cudnn")
        print("   → Copy files to CUDA directory")
        return False

def check_python():
    """Check Python version"""
    print("\n4. Checking Python...")
    version = sys.version_info
    print(f"   Python version: {version.major}.{version.minor}.{version.micro}")
    if version.major == 3 and 7 <= version.minor <= 11:
        print("   ✓ Python version compatible")
        return True
    else:
        print("   ⚠ Python version may not be compatible")
        print("   Recommended: Python 3.8-3.10")
        return False

def check_tensorflow():
    """Check if TensorFlow is installed"""
    print("\n5. Checking TensorFlow...")
    try:
        import tensorflow as tf
        print(f"   ✓ TensorFlow installed: {tf.__version__}")
        return True, tf
    except ImportError:
        print("   ✗ TensorFlow not installed")
        print("   → Install: pip install tensorflow==2.10.0")
        return False, None

def check_tensorflow_gpu(tf):
    """Check if TensorFlow can detect GPU"""
    print("\n6. Checking TensorFlow GPU Support...")
    try:
        gpus = tf.config.list_physical_devices('GPU')
        if gpus:
            print(f"   ✓ TensorFlow detected {len(gpus)} GPU(s)")
            for i, gpu in enumerate(gpus):
                print(f"   GPU {i}: {gpu.name}")
            
            # Test GPU computation
            print("\n   Testing GPU computation...")
            with tf.device('/GPU:0'):
                a = tf.constant([[1.0, 2.0], [3.0, 4.0]])
                b = tf.constant([[1.0, 1.0], [0.0, 1.0]])
                c = tf.matmul(a, b)
            print("   ✓ GPU computation successful")
            return True
        else:
            print("   ✗ TensorFlow cannot detect GPU")
            return False
    except Exception as e:
        print(f"   ✗ Error testing GPU: {e}")
        return False

def check_dependencies():
    """Check other required packages"""
    print("\n7. Checking Other Dependencies...")
    packages = ['numpy', 'pandas', 'matplotlib', 'PIL']
    all_installed = True
    
    for package in packages:
        try:
            if package == 'PIL':
                __import__('PIL')
                print(f"   ✓ Pillow installed")
            else:
                __import__(package)
                print(f"   ✓ {package} installed")
        except ImportError:
            print(f"   ✗ {package} not installed")
            all_installed = False
    
    if not all_installed:
        print("\n   → Install missing packages:")
        print("   pip install numpy pandas matplotlib pillow scikit-learn")
    
    return all_installed

def main():
    print("=" * 70)
    print("GPU SETUP DIAGNOSTIC TOOL")
    print("=" * 70)
    print("\nThis tool will check if your system is ready for GPU training.")
    
    results = {}
    
    # Run all checks
    results['nvidia_driver'] = check_nvidia_driver()
    results['cuda'] = check_cuda()
    results['cudnn'] = check_cudnn()
    results['python'] = check_python()
    results['tensorflow'], tf = check_tensorflow()
    
    if results['tensorflow'] and tf:
        results['tensorflow_gpu'] = check_tensorflow_gpu(tf)
    else:
        results['tensorflow_gpu'] = False
    
    results['dependencies'] = check_dependencies()
    
    # Summary
    print("\n" + "=" * 70)
    print("SUMMARY")
    print("=" * 70)
    
    all_passed = all(results.values())
    
    if all_passed:
        print("\n✓ ALL CHECKS PASSED!")
        print("\nYour system is ready for GPU training.")
        print("You can now run: python train_unet.py")
    else:
        print("\n⚠ SOME CHECKS FAILED")
        print("\nFailed checks:")
        for check, passed in results.items():
            if not passed:
                print(f"  ✗ {check.replace('_', ' ').title()}")
        
        print("\n" + "=" * 70)
        print("RECOMMENDATIONS")
        print("=" * 70)
        
        if not results['nvidia_driver']:
            print("\n1. Install NVIDIA Driver:")
            print("   https://www.nvidia.com/Download/index.aspx")
        
        if not results['cuda']:
            print("\n2. Install CUDA Toolkit 11.2:")
            print("   https://developer.nvidia.com/cuda-11.2.0-download-archive")
        
        if not results['cudnn']:
            print("\n3. Install cuDNN 8.1:")
            print("   https://developer.nvidia.com/cudnn")
            print("   Copy files to CUDA directory")
        
        if not results['tensorflow']:
            print("\n4. Install TensorFlow:")
            print("   pip install tensorflow==2.10.0")
        
        if not results['dependencies']:
            print("\n5. Install dependencies:")
            print("   pip install numpy pandas matplotlib pillow scikit-learn")
        
        print("\n" + "=" * 70)
        print("ALTERNATIVE: Use Google Colab (Free GPU)")
        print("=" * 70)
        print("\nIf local GPU setup is too complex, use Google Colab:")
        print("1. Go to: https://colab.research.google.com/")
        print("2. Enable GPU: Runtime → Change runtime type → GPU")
        print("3. See COLAB_SETUP.md for detailed instructions")
        
        print("\n" + "=" * 70)
        print("For detailed setup instructions, see: GPU_SETUP_GUIDE.md")
        print("=" * 70)
    
    print("\n")

if __name__ == '__main__':
    main()
