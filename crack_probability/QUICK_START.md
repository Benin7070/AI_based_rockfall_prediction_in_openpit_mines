# Quick Start Guide

## 🚀 Fastest Way to Start

### Option 1: Google Colab (Recommended for Beginners)
**No installation needed! Free GPU!**

1. Go to: https://colab.research.google.com/
2. Upload your CSV files and images
3. Run training script
4. See **COLAB_SETUP.md** for details

⏱️ **Setup time**: 5 minutes  
💰 **Cost**: Free

---

### Option 2: Local GPU (If You Have NVIDIA GPU)

#### Step 1: Check Your System
```bash
python diagnose_gpu.py
```

#### Step 2: If GPU Not Ready
Follow **GPU_SETUP_GUIDE.md** to install:
1. CUDA Toolkit (15 min)
2. cuDNN (5 min)
3. TensorFlow (2 min)

⏱️ **Setup time**: ~30 minutes  
💰 **Cost**: Free (if you have GPU)

#### Step 3: Install Dependencies
```bash
pip install -r requirements.txt
```

#### Step 4: Train
```bash
python train_unet.py
```

---

### Option 3: Local CPU (Slowest)

```bash
# Install dependencies
pip install -r requirements.txt

# Train (will be slow)
python train_unet.py
```

⏱️ **Training time**: 8-12 hours  
⚠️ **Not recommended** unless you have no other option

---

## 📊 Training Time Comparison

| Method | Setup Time | Training Time | Cost |
|--------|------------|---------------|------|
| Google Colab | 5 min | 35 min | Free |
| Local GPU (RTX 3060) | 30 min | 40 min | Free* |
| Local GPU (RTX 4090) | 30 min | 15 min | Free* |
| Local CPU | 2 min | 10 hours | Free |

*Free if you already own the GPU

---

## 🎯 Recommended Path

### For Beginners:
```
1. Use Google Colab
2. See COLAB_SETUP.md
3. Start training in 5 minutes
```

### For Developers with GPU:
```
1. Run: python diagnose_gpu.py
2. If GPU ready → python train_unet.py
3. If not ready → Follow GPU_SETUP_GUIDE.md
```

### For Developers without GPU:
```
1. Use Google Colab (easiest)
2. Or rent cloud GPU (AWS, Azure, Paperspace)
3. Or train on CPU (slow but works)
```

---

## 📁 Files You Need

### Essential:
- `train.csv` - Training data paths
- `validation.csv` - Validation data paths  
- `test.csv` - Test data paths
- Image folders with your patches

### Scripts:
- `train_unet.py` - Main training script
- `predict.py` - Prediction script
- `diagnose_gpu.py` - System checker

---

## ⚡ Quick Commands

```bash
# Check GPU
python diagnose_gpu.py

# Train model
python train_unet.py

# Make predictions
python predict.py

# Check specific GPU info
python check_gpu.py
```

---

## 🆘 Troubleshooting

### "No GPU detected"
→ Run `python diagnose_gpu.py` for detailed diagnosis  
→ See **GPU_SETUP_GUIDE.md** for installation  
→ Or use **Google Colab**

### "Out of memory"
→ Reduce `BATCH_SIZE` in `train_unet.py` (try 8 or 4)  
→ Close other applications  
→ Use smaller model

### "Training too slow"
→ Check if GPU is being used: `python check_gpu.py`  
→ If no GPU, use Google Colab  
→ Or reduce dataset size for testing

### "Can't find CSV files"
→ Make sure CSV files are in the same directory  
→ Check file paths in CSV are correct  
→ Use absolute paths if needed

---

## 📚 Documentation

- **GPU_SETUP_GUIDE.md** - Complete GPU installation guide
- **COLAB_SETUP.md** - Google Colab instructions
- **README.md** - Full project documentation

---

## 🎓 Learning Path

1. **Start**: Use Google Colab to understand the workflow
2. **Experiment**: Try different parameters
3. **Optimize**: Set up local GPU for faster iteration
4. **Deploy**: Use trained model for predictions

---

## 💡 Pro Tips

1. **Always check GPU first**: `python diagnose_gpu.py`
2. **Start small**: Test with 10 epochs first
3. **Monitor training**: Watch the loss curves
4. **Save checkpoints**: Model auto-saves best version
5. **Use Colab for experiments**: Free GPU is perfect for testing

---

## 🚦 Status Indicators

When you run `train_unet.py`, you'll see:

```
✓ Found 1 GPU(s)          ← GPU detected, training will be fast
✓ GPU memory growth enabled
✓ Training will use GPU
```

or

```
✗ No GPU found            ← No GPU, training will be slow
⚠ Training on CPU (this will be slow)
```

---

## Next Steps

1. Run `python diagnose_gpu.py`
2. Follow the recommendations
3. Start training!

Good luck! 🚀
