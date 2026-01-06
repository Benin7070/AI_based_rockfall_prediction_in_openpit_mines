import tensorflow as tf
import sys

print("=" * 60)
print("GPU Configuration Check")
print("=" * 60)

# Check TensorFlow version
print(f"\nTensorFlow Version: {tf.__version__}")

# Check for GPUs
gpus = tf.config.list_physical_devices('GPU')
print(f"\nNumber of GPUs Available: {len(gpus)}")

if len(gpus) > 0:
    print("\n✓ GPU(s) Detected:")
    for i, gpu in enumerate(gpus):
        print(f"  GPU {i}: {gpu.name}")
    
    # Get GPU details
    try:
        gpu_details = tf.config.experimental.get_device_details(gpus[0])
        print(f"\nGPU Details:")
        for key, value in gpu_details.items():
            print(f"  {key}: {value}")
    except:
        pass
    
    # Check memory growth setting
    try:
        for gpu in gpus:
            tf.config.experimental.set_memory_growth(gpu, True)
        print("\n✓ GPU memory growth enabled (prevents OOM errors)")
    except RuntimeError as e:
        print(f"\n⚠ Could not set memory growth: {e}")
    
    print("\n" + "=" * 60)
    print("✓ Training will use GPU automatically")
    print("=" * 60)
    
else:
    print("\n✗ No GPU detected")
    print("\nTraining will use CPU (much slower)")
    print("\nTo enable GPU:")
    print("  1. Install CUDA Toolkit")
    print("  2. Install cuDNN")
    print("  3. Install tensorflow-gpu or tensorflow>=2.0")
    print("\n" + "=" * 60)
    
    response = input("\nDo you want to continue with CPU training? (y/n): ")
    if response.lower() != 'y':
        print("Exiting...")
        sys.exit(0)

# Test GPU computation
print("\nTesting GPU computation...")
try:
    with tf.device('/GPU:0' if len(gpus) > 0 else '/CPU:0'):
        a = tf.constant([[1.0, 2.0], [3.0, 4.0]])
        b = tf.constant([[1.0, 1.0], [0.0, 1.0]])
        c = tf.matmul(a, b)
        print(f"✓ Test computation successful on {'GPU' if len(gpus) > 0 else 'CPU'}")
except Exception as e:
    print(f"✗ Test computation failed: {e}")

print("\n" + "=" * 60)
