# GPU Setup Guide for Windows 11

Complete step-by-step guide to enable GPU training with TensorFlow on Windows 11.

## Prerequisites

1. **NVIDIA GPU** - Check if you have a compatible GPU:
   - Open Command Prompt and run: `nvidia-smi`
   - If this works, you have an NVIDIA GPU
   - If not, check Device Manager → Display adapters

2. **Supported GPUs**: NVIDIA GPUs with CUDA Compute Capability 3.5 or higher
   - Check your GPU: https://developer.nvidia.com/cuda-gpus

## Step-by-Step Installation

### ✅ Quick Setup for CUDA 13.0.1 Users

**Since you already have CUDA 13.0.1 installed, follow these steps:**

1. **Verify CUDA**: `nvcc --version` (should show release 13.0)
2. **Install cuDNN 8.9+** (see Step 3 below)
3. **Install TensorFlow 2.15+**: `pip install tensorflow>=2.15.0`
4. **Test GPU**: `python check_gpu.py`

### Step 1: Check Your GPU

```cmd
nvidia-smi
```

If this command doesn't work, install NVIDIA drivers first:
- Go to: https://www.nvidia.com/Download/index.aspx
- Select your GPU model
- Download and install the latest driver

### Step 2: Install CUDA Toolkit

**You have CUDA 13.0.1 installed! ✓**

Since you already have CUDA 13.0.1 installed, you can skip the CUDA installation step.

3. Verify your installation:
   ```cmd
   nvcc --version
   ```
   Should show: `Cuda compilation tools, release 13.0`

**CUDA 13.0.1 Compatibility:**
- **TensorFlow 2.15+**: Compatible with CUDA 12.x/13.x
- **TensorFlow 2.13-2.14**: May work but officially supports CUDA 11.8
- **TensorFlow 2.10-2.12**: Not officially supported (use CUDA 11.2)

**Recommended TensorFlow Version for CUDA 13.0.1:**
```cmd
pip install tensorflow>=2.15.0
```

### Step 3: Install cuDNN

1. Create NVIDIA Developer account (free):
   - Go to: https://developer.nvidia.com/cudnn
   - Click "Download cuDNN"
   - Sign up/Login

2. Download cuDNN 8.9+ for CUDA 13.0:
   - Select: cuDNN v8.9.x for CUDA 12.x (compatible with 13.0)
   - Download: "cuDNN Library for Windows (x86)"
   - File: `cudnn-windows-x86_64-8.9.x.x_cuda12-archive.zip`

3. Extract and copy files:
   ```cmd
   # Extract the zip file
   # You'll see folders: bin, include, lib
   
   # Copy files to CUDA installation directory
   # Default location: C:\Program Files\NVIDIA GPU Computing Toolkit\CUDA\v13.0
   
   # Copy:
   # cudnn-windows-x86_64-8.9.x.x_cuda12-archive\bin\*.dll → C:\Program Files\NVIDIA GPU Computing Toolkit\CUDA\v13.0\bin
   # cudnn-windows-x86_64-8.9.x.x_cuda12-archive\include\*.h → C:\Program Files\NVIDIA GPU Computing Toolkit\CUDA\v13.0\include
   # cudnn-windows-x86_64-8.9.x.x_cuda12-archive\lib\*.lib → C:\Program Files\NVIDIA GPU Computing Toolkit\CUDA\v13.0\lib\x64
   ```

4. Manual copy steps for CUDA 13.0.1:
   - Open extracted cuDNN folder
   - Copy all files from `bin` folder to `C:\Program Files\NVIDIA GPU Computing Toolkit\CUDA\v13.0\bin`
   - Copy all files from `include` folder to `C:\Program Files\NVIDIA GPU Computing Toolkit\CUDA\v13.0\include`
   - Copy all files from `lib` folder to `C:\Program Files\NVIDIA GPU Computing Toolkit\CUDA\v13.0\lib\x64`

### Step 4: Set Environment Variables

1. Open System Environment Variables (Windows 11):
   - **Method 1**: Press `Win + R`, type `sysdm.cpl`, press Enter
   - **Method 2**: Right-click "This PC" → Properties → Advanced system settings
   - **Method 3**: Settings → System → About → Advanced system settings
   - Click "Environment Variables"

2. Add to PATH (if not already there):
   - Under "System variables", find "Path"
   - Click "Edit"
   - Add these paths (if missing):
     ```
     C:\Program Files\NVIDIA GPU Computing Toolkit\CUDA\v13.0\bin
     C:\Program Files\NVIDIA GPU Computing Toolkit\CUDA\v13.0\libnvvp
     ```

3. Click OK to save

4. **Restart your computer** (important!)

### Step 5: Install TensorFlow with GPU Support

1. Open Command Prompt or PowerShell (as Administrator):
   - **Method 1**: Press `Win + X`, select "Windows Terminal (Admin)"
   - **Method 2**: Search "cmd" → Right-click → "Run as administrator"
   - **Method 3**: Press `Win + R`, type `cmd`, press `Ctrl + Shift + Enter`

2. Create a new virtual environment (recommended):
   ```cmd
   python -m venv tf_gpu_env
   tf_gpu_env\Scripts\activate
   ```
   
   **For PowerShell users**:
   ```powershell
   python -m venv tf_gpu_env
   .\tf_gpu_env\Scripts\Activate.ps1
   ```

3. Install TensorFlow (compatible with CUDA 13.0.1):
   ```cmd
   pip install tensorflow>=2.15.0
   ```
   
   **Note**: TensorFlow 2.15+ officially supports CUDA 12.x/13.x. Earlier versions may not work properly.

4. Install other dependencies:
   ```cmd
   pip install numpy pandas matplotlib pillow scikit-learn
   ```

### Step 6: Verify GPU Installation

1. Run the check script:
   ```cmd
   python check_gpu.py
   ```

2. Or test manually:
   ```cmd
   python -c "import tensorflow as tf; print('GPU Available:', len(tf.config.list_physical_devices('GPU')) > 0)"
   ```

Expected output:
```
GPU Available: True
```

## Troubleshooting (Windows 11 Specific)

### Windows 11 Specific Issues

**Issue: PowerShell Execution Policy Error**
```
.\tf_gpu_env\Scripts\Activate.ps1 : cannot be loaded because running scripts is disabled
```
**Solution**:
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

**Issue: Windows 11 Security Warning for CUDA Installer**
- Right-click CUDA installer → Properties → Unblock → OK
- Or run installer as Administrator

**Issue: Windows Defender blocking CUDA installation**
- Temporarily disable real-time protection during installation
- Settings → Privacy & security → Windows Security → Virus & threat protection → Manage settings

### General Issues

### Issue 1: "Could not load dynamic library 'cudart64_110.dll'"

**Solution**: CUDA not installed or not in PATH
- Reinstall CUDA Toolkit
- Check PATH environment variable
- Restart computer

### Issue 2: "Could not load dynamic library 'cudnn64_8.dll'"

**Solution**: cuDNN not installed correctly
- Re-copy cuDNN files to CUDA directory
- Make sure you copied to the correct CUDA version folder
- Restart computer

### Issue 3: GPU not detected

**Solution**:
```cmd
# Check NVIDIA driver
nvidia-smi

# Check CUDA
nvcc --version

# Check TensorFlow can see GPU
python -c "import tensorflow as tf; print(tf.config.list_physical_devices('GPU'))"
```

### Issue 4: "Failed to get convolution algorithm"

**Solution**: Out of GPU memory
- Reduce batch size in train_unet.py
- Close other GPU-using applications
- Enable memory growth (already in the script)

### Issue 5: Different CUDA versions

If you need a different CUDA version:

**For TensorFlow 2.13+:**
- CUDA 11.8: https://developer.nvidia.com/cuda-11-8-0-download-archive
- cuDNN 8.6: https://developer.nvidia.com/rdp/cudnn-archive

**For TensorFlow 2.15+:**
- CUDA 12.2: https://developer.nvidia.com/cuda-12-2-0-download-archive
- cuDNN 8.9: https://developer.nvidia.com/rdp/cudnn-archive

## Quick Installation Script (Windows 11 PowerShell)

```powershell
# Run Windows Terminal as Administrator (Win + X → Windows Terminal (Admin))

# Check GPU
nvidia-smi

# Create virtual environment
python -m venv tf_gpu_env
.\tf_gpu_env\Scripts\Activate.ps1

# Install TensorFlow (compatible with CUDA 13.0.1)
pip install --upgrade pip
pip install tensorflow>=2.15.0
pip install numpy pandas matplotlib pillow scikit-learn

# Verify
python -c "import tensorflow as tf; print('Num GPUs:', len(tf.config.list_physical_devices('GPU')))"
```

**Windows 11 PowerShell Execution Policy Fix** (if needed):
```powershell
# If you get execution policy error, run this first:
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

## Alternative: Use Pre-configured Environments

### Option 1: Anaconda (Easier for Windows 11)

```cmd
# Install Anaconda for Windows 11 from: https://www.anaconda.com/download
# Choose "Add Anaconda to PATH" during installation (recommended)

# Open Anaconda Prompt (search "Anaconda Prompt" in Start Menu)
# Create environment with GPU support
conda create -n tf_gpu python=3.9
conda activate tf_gpu
conda install -c conda-forge cudatoolkit=12.0 cudnn=8.9.0
pip install tensorflow>=2.15.0
pip install numpy pandas matplotlib pillow scikit-learn

# Verify installation
python -c "import tensorflow as tf; print('GPU Available:', len(tf.config.list_physical_devices('GPU')) > 0)"
```

### Option 2: Docker (Most Reliable)

```cmd
# Install Docker Desktop for Windows 11
# Download from: https://www.docker.com/products/docker-desktop/

# Enable WSL 2 backend (recommended for Windows 11)
# Pull TensorFlow GPU image
docker pull tensorflow/tensorflow:latest-gpu

# Run container (Windows 11 PowerShell)
docker run --gpus all -it -v ${PWD}:/workspace tensorflow/tensorflow:latest-gpu bash

# Run container (Windows 11 CMD)
docker run --gpus all -it -v %cd%:/workspace tensorflow/tensorflow:latest-gpu bash
```

### Option 3: Google Colab (No Setup Required)

See `COLAB_SETUP.md` for instructions - completely free GPU access!

## Verification Checklist (Windows 11)

- [ ] NVIDIA driver installed (`nvidia-smi` works in PowerShell/CMD)
- [ ] CUDA Toolkit installed (`nvcc --version` works)
- [ ] cuDNN files copied to CUDA directory
- [ ] Environment variables set correctly (check with `echo $env:PATH` in PowerShell)
- [ ] Computer restarted
- [ ] TensorFlow installed
- [ ] GPU detected by TensorFlow (`python check_gpu.py`)
- [ ] PowerShell execution policy set (if using PowerShell)

**Windows 11 Quick Check Commands**:
```powershell
# Check all at once
nvidia-smi; nvcc --version; python -c "import tensorflow as tf; print('GPU:', len(tf.config.list_physical_devices('GPU')) > 0)"
```

## Performance Comparison

| Hardware | Training Time (50 epochs) | Cost |
|----------|---------------------------|------|
| RTX 4090 | ~15 minutes | $1,599 |
| RTX 3080 | ~25 minutes | $699 |
| RTX 3060 | ~40 minutes | $329 |
| GTX 1660 | ~60 minutes | $229 |
| CPU (i7) | ~10 hours | - |
| Google Colab (Free) | ~35 minutes | Free |

## Recommended Setup

**For Beginners:**
- Use Google Colab (free, no setup)
- See `COLAB_SETUP.md`

**For Local Development:**
- Install Anaconda
- Use conda to install CUDA/cuDNN
- Less manual configuration

**For Advanced Users:**
- Manual CUDA/cuDNN installation
- More control over versions
- Better performance

## Need Help?

1. Run diagnostics:
   ```cmd
   python check_gpu.py
   ```

2. Check TensorFlow compatibility:
   - https://www.tensorflow.org/install/source_windows#gpu

3. Common issues:
   - Wrong CUDA version for TensorFlow version
   - cuDNN files not copied correctly
   - Environment variables not set
   - Need to restart computer after installation

## Summary for Windows 11

**Easiest Path (Recommended):**
1. Use Google Colab (no installation needed)
2. Upload your data
3. Run training with free GPU

**Local Installation (Windows 11):**
1. Install NVIDIA drivers (latest for Windows 11)
2. Install CUDA Toolkit 11.2 (select Windows 11 or Windows 10)
3. Download and copy cuDNN files
4. Set PowerShell execution policy if needed
5. Install TensorFlow 2.10
6. Verify with `python check_gpu.py`

**Windows 11 Anaconda Path (Easiest Local Setup):**
1. Install Anaconda for Windows 11
2. Use conda to install CUDA/cuDNN automatically
3. Install TensorFlow
4. Start training

**Windows 11 Specific Tips:**
- Use Windows Terminal (modern PowerShell) for better experience
- Enable Developer Mode in Settings for easier development
- Windows 11 has better WSL2 integration if you prefer Linux environment

Good luck! 🚀
