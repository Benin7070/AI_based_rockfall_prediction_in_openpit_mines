# Anaconda Setup for GPU Training - Step by Step

Complete guide to set up GPU training using Anaconda (handles CUDA/cuDNN automatically).

## 🚀 Step-by-Step Installation

### Step 1: Download and Install Anaconda

1. **Download Anaconda**:
   - Go to: https://www.anaconda.com/download
   - Click "Download" for Windows
   - Choose the latest version (Python 3.11 recommended)
   - File size: ~500 MB

2. **Install Anaconda**:
   - Run the downloaded installer as Administrator
   - **Important**: Check "Add Anaconda to PATH" during installation
   - Choose "Install for all users" if prompted
   - Installation takes ~10-15 minutes

3. **Verify Installation**:
   - Open Command Prompt
   - Type: `conda --version`
   - Should show: `conda 23.x.x` or similar

### Step 2: Create GPU Environment

1. **Open Anaconda Prompt**:
   - Search "Anaconda Prompt" in Start Menu
   - Run as Administrator (right-click → Run as administrator)

2. **Create New Environment**:
   ```cmd
   conda create -n tf_gpu_anaconda python=3.9
   ```
   - Type `y` when prompted
   - This creates isolated environment for GPU training

3. **Activate Environment**:
   ```cmd
   conda activate tf_gpu_anaconda
   ```
   - You should see `(tf_gpu_anaconda)` at the beginning of prompt

### Step 3: Install CUDA and cuDNN via Conda

```cmd
# Install CUDA toolkit and cuDNN (compatible versions)
conda install -c conda-forge cudatoolkit=11.8 cudnn=8.6

# Type 'y' when prompted
```

**Why this works**: Conda automatically handles CUDA/cuDNN compatibility!

### Step 4: Install TensorFlow

```cmd
# Install TensorFlow with GPU support (use pip for latest versions)
pip install tensorflow==2.13.0

# Alternative: Install latest available conda version
# conda install -c conda-forge tensorflow-gpu

# Type 'y' when prompted
```

### Step 5: Install Other Dependencies

```cmd
# Install required packages
conda install -c conda-forge numpy pandas matplotlib pillow scikit-learn

# Type 'y' when prompted
```

### Step 6: Navigate to Your Project

```cmd
# Change to your project directory
cd D:\crack_probability
```

### Step 7: Test GPU Detection

```cmd
# Test if GPU is detected
python check_gpu.py
```

**Expected Output**:
```
✓ Found 1 GPU(s)
✓ GPU memory growth enabled
✓ Training will use GPU
```

## 🎯 Complete Setup Commands (Copy-Paste)

Open **Anaconda Prompt as Administrator** and run these commands one by one:

```cmd
# Create environment
conda create -n tf_gpu_anaconda python=3.9
# Type 'y' and press Enter

# Activate environment
conda activate tf_gpu_anaconda

# Install CUDA and cuDNN
conda install -c conda-forge cudatoolkit=11.8 cudnn=8.6
# Type 'y' and press Enter

# Install TensorFlow (use pip for specific version)
pip install tensorflow==2.13.0
# No prompt needed for pip

# Install other packages
conda install -c conda-forge numpy pandas matplotlib pillow scikit-learn
# Type 'y' and press Enter

# Navigate to project
cd D:\crack_probability

# Test GPU
python check_gpu.py
```

## 📁 Project Structure After Setup

```
D:\crack_probability\
├── train_unet.py
├── predict.py
├── check_gpu.py
├── requirements.txt
├── train.csv
├── validation.csv
├── test.csv
└── (your image folders)
```

**Note**: No `tf_gpu_env` folder needed - Anaconda manages environments centrally.

## 🚀 Start Training

Once GPU is detected:

```cmd
# Make sure you're in the right directory and environment
cd D:\crack_probability
conda activate tf_gpu_anaconda

# Start training
python train_unet.py
```

## 🔄 Daily Usage

Every time you want to work on the project:

```cmd
# Open Anaconda Prompt
# Activate environment
conda activate tf_gpu_anaconda

# Navigate to project
cd D:\crack_probability

# Run your scripts
python train_unet.py
python predict.py
```

## 🛠️ Troubleshooting

### Issue 1: "conda: command not found"
**Solution**: Anaconda not in PATH
- Reinstall Anaconda and check "Add to PATH"
- Or use "Anaconda Prompt" instead of regular Command Prompt

### Issue 2: Environment activation fails
**Solution**: 
```cmd
# Initialize conda for your shell
conda init cmd.exe
# Restart Command Prompt
```

### Issue 3: GPU still not detected
**Solution**:
```cmd
# Check conda environment
conda list tensorflow
conda list cudatoolkit
conda list cudnn

# Should show installed versions
```

### Issue 4: Package conflicts
**Solution**:
```cmd
# Remove environment and start fresh
conda remove -n tf_gpu_anaconda --all
# Then repeat Step 2-5
```

## ✅ Verification Checklist

- [ ] Anaconda installed successfully
- [ ] `conda --version` works
- [ ] Environment created: `tf_gpu_anaconda`
- [ ] CUDA toolkit installed via conda
- [ ] cuDNN installed via conda
- [ ] TensorFlow-GPU installed
- [ ] GPU detected: `python check_gpu.py` shows GPU
- [ ] Can run training: `python train_unet.py`

## 🎯 Why Anaconda is Better

1. **Automatic Compatibility**: Handles CUDA/cuDNN versions automatically
2. **No Manual Installation**: No need to manually install CUDA/cuDNN
3. **Environment Management**: Easy to create/delete environments
4. **Package Management**: Resolves dependencies automatically
5. **Cross-Platform**: Works on Windows, Mac, Linux

## 💡 Pro Tips

1. **Always use Anaconda Prompt** (not regular Command Prompt)
2. **Activate environment first** before running any Python scripts
3. **Use conda install** instead of pip when possible
4. **Create separate environments** for different projects
5. **Update regularly**: `conda update --all`

## 🚦 Success Indicators

When everything works, you'll see:

```cmd
(tf_gpu_anaconda) D:\crack_probability> python check_gpu.py
✓ Found 1 GPU(s)
  GPU 0: /physical_device:GPU:0
✓ GPU memory growth enabled
✓ Training will use GPU
```

## 🎉 Next Steps

Once GPU is working:

1. **Test training**: `python train_unet.py`
2. **Monitor GPU usage**: Task Manager → Performance → GPU
3. **Check training speed**: Should be much faster than CPU
4. **Make predictions**: `python predict.py`

Good luck! This approach should solve your CUDA compatibility issues.