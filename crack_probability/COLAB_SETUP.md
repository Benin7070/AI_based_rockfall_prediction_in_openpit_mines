# Running on Google Colab (Free GPU)

If you don't have a local GPU, you can use Google Colab for free GPU training.

## Steps to Run on Google Colab

### 1. Upload Your Data to Google Drive

1. Create a folder in Google Drive: `MyDrive/crack_detection/`
2. Upload these files:
   - `train.csv`
   - `validation.csv`
   - `test.csv`
   - All image folders (or zip them first)

### 2. Create a New Colab Notebook

Go to: https://colab.research.google.com/

### 3. Enable GPU

- Click `Runtime` → `Change runtime type`
- Select `GPU` under Hardware accelerator
- Click `Save`

### 4. Mount Google Drive

```python
from google.colab import drive
drive.mount('/content/drive')
```

### 5. Install Dependencies

```python
!pip install tensorflow pandas matplotlib pillow scikit-learn
```

### 6. Navigate to Your Project Folder

```python
import os
os.chdir('/content/drive/MyDrive/crack_detection/')
```

### 7. Upload Training Script

Either:
- Upload `train_unet.py` to your Drive folder, OR
- Copy-paste the code directly into Colab cells

### 8. Check GPU

```python
import tensorflow as tf
print("GPU Available:", tf.config.list_physical_devices('GPU'))
```

### 9. Run Training

```python
!python train_unet.py
```

Or run directly in notebook:
```python
# Copy entire train_unet.py code here and run
```

### 10. Download Trained Model

```python
from google.colab import files
files.download('best_unet_model.h5')
files.download('training_history.png')
```

## Alternative: Kaggle Notebooks

Kaggle also provides free GPU access:

1. Go to: https://www.kaggle.com/
2. Create a new notebook
3. Enable GPU in settings
4. Upload your dataset as a Kaggle dataset
5. Run the training script

## Colab Tips

- **Session Timeout**: Colab disconnects after ~12 hours or 90 minutes of inactivity
- **Save Frequently**: Save model checkpoints to Drive regularly
- **Monitor Training**: Use TensorBoard or print statements
- **GPU Quota**: Free tier has usage limits, use wisely

## Complete Colab Notebook Template

```python
# 1. Mount Drive
from google.colab import drive
drive.mount('/content/drive')

# 2. Install packages
!pip install -q tensorflow pandas matplotlib pillow

# 3. Check GPU
import tensorflow as tf
print("GPU:", tf.config.list_physical_devices('GPU'))

# 4. Navigate to project
import os
os.chdir('/content/drive/MyDrive/crack_detection/')

# 5. Verify files
!ls -lh

# 6. Run training
!python train_unet.py

# 7. Run predictions
!python predict.py

# 8. Download results
from google.colab import files
files.download('best_unet_model.h5')
files.download('training_history.png')
```

## Troubleshooting

**"No such file or directory"**
- Check your Drive folder path
- Verify CSV files are uploaded

**"Out of Memory"**
- Reduce `BATCH_SIZE` in train_unet.py
- Use smaller model

**"Session disconnected"**
- Colab has usage limits
- Try again later or use Kaggle

**Slow training even with GPU**
- Verify GPU is enabled: `Runtime → Change runtime type`
- Check GPU usage: `!nvidia-smi`
