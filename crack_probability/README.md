# U-Net Crack Probability Prediction

This project trains a U-Net model to predict **crack probability maps** with values between 0 and 1 for each pixel.

## Features

- **U-Net Architecture**: Encoder-decoder with skip connections
- **Probability Output**: Sigmoid activation outputs values in [0, 1]
- **Combined Loss**: Binary Cross-Entropy + Dice Loss
- **Data Augmentation**: Flips and rotations during training
- **Comprehensive Metrics**: Dice coefficient, IoU, Precision, Recall

## Project Structure

```
.
├── train_unet.py          # Training script
├── predict.py             # Prediction and evaluation script
├── requirements.txt       # Python dependencies
├── train.csv             # Training data paths
├── validation.csv        # Validation data paths
├── test.csv              # Test data paths
└── README.md             # This file
```

## Installation

### Quick Start (Check GPU First)

```bash
# 1. Diagnose your system
python diagnose_gpu.py

# 2. Install dependencies
pip install -r requirements.txt

# 3. Verify GPU
python check_gpu.py
```

### GPU Setup

**If you don't have GPU configured:**
- See **GPU_SETUP_GUIDE.md** for complete Windows installation instructions
- Or use **Google Colab** (free GPU) - see **COLAB_SETUP.md**

**Note**: The model will automatically use GPU if available. Training on CPU is much slower (~10-20x).

## Usage

### 1. Train the Model

```bash
python train_unet.py
```

This will:
- Load training and validation data
- Build U-Net model
- Train for 50 epochs (with early stopping)
- Save best model as `best_unet_model.h5`
- Save final model as `final_unet_model.h5`
- Generate training history plot

**Training Configuration:**
- Image size: 224x224
- Batch size: 16
- Learning rate: 1e-4
- Data augmentation: Flips and rotations

### 2. Make Predictions

```bash
python predict.py
```

This will:
- Load the trained model
- Evaluate on test set
- Generate 10 sample predictions with visualizations
- Analyze probability distribution
- Save results in `predictions/` directory

## Model Output

The model outputs a **probability map** where each pixel value represents:
- **0.0**: No crack (0% probability)
- **0.5**: Uncertain (50% probability)
- **1.0**: Definite crack (100% probability)

You can apply different thresholds:
- **Threshold = 0.5**: Standard binary classification
- **Threshold = 0.3**: More sensitive (detects more cracks, more false positives)
- **Threshold = 0.7**: More conservative (fewer false positives, may miss some cracks)

## Model Architecture

```
Input (224x224x3)
    ↓
Encoder (64 → 128 → 256 → 512)
    ↓
Bottleneck (1024)
    ↓
Decoder (512 → 256 → 128 → 64)
    ↓
Output (224x224x1) with Sigmoid
```

## Loss Function

Combined loss = Binary Cross-Entropy + Dice Loss

- **BCE**: Pixel-wise probability loss
- **Dice Loss**: Handles class imbalance

## Metrics

- **Dice Coefficient**: Overlap between prediction and ground truth
- **IoU (Intersection over Union)**: Segmentation accuracy
- **Precision**: True positives / (True positives + False positives)
- **Recall**: True positives / (True positives + False negatives)

## Output Files

After training:
- `best_unet_model.h5` - Best model based on validation Dice coefficient
- `final_unet_model.h5` - Final model after all epochs
- `training_log.csv` - Training metrics per epoch
- `training_history.png` - Training curves visualization

After prediction:
- `predictions/prediction_*.png` - Sample predictions
- `probability_distribution.png` - Histogram of predicted probabilities

## Customization

### Adjust Training Parameters

Edit `train_unet.py`:
```python
BATCH_SIZE = 16      # Increase for faster training (if GPU memory allows)
EPOCHS = 50          # Increase for longer training
LEARNING_RATE = 1e-4 # Adjust learning rate
```

### Change Prediction Threshold

Edit `predict.py`:
```python
binary_pred = (prob_map > 0.5).astype(np.float32)  # Change 0.5 to your threshold
```

## Tips for Better Results

1. **More Training Data**: Collect more diverse crack images
2. **Data Augmentation**: Add brightness/contrast adjustments
3. **Longer Training**: Increase epochs if validation loss still decreasing
4. **Learning Rate**: Try different learning rates (1e-3, 1e-5)
5. **Model Size**: Increase filters for more capacity (may need more data)

## GPU Acceleration

**The model automatically uses GPU if available.**

### Check GPU Status:
```bash
python check_gpu.py
```

### GPU Requirements:
- NVIDIA GPU with CUDA support
- CUDA Toolkit (11.2 or later)
- cuDNN (8.1 or later)
- TensorFlow will automatically detect and use GPU

### Training Time Estimates:
- **With GPU (RTX 3060/3070)**: ~30-45 minutes for 50 epochs
- **With CPU**: ~8-12 hours for 50 epochs

### If No GPU Available:
- Use **Google Colab** (free GPU): Upload files and run training
- Use **Kaggle Notebooks** (free GPU)
- Reduce batch size and epochs for faster CPU training

## Troubleshooting

**Out of Memory Error:**
- Reduce `BATCH_SIZE` in `train_unet.py`
- Use smaller model (reduce filters)

**Poor Performance:**
- Train longer (increase `EPOCHS`)
- Adjust learning rate
- Check data quality and balance

**Model Not Learning:**
- Verify data paths are correct
- Check if images and masks are properly normalized
- Try different learning rate

## Example Results

After training, you should see:
- Dice Coefficient: > 0.80
- IoU: > 0.70
- Precision: > 0.85
- Recall: > 0.80

## License

MIT License
