import os
import numpy as np
import pandas as pd
import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers
import matplotlib.pyplot as plt
from PIL import Image

# Configure GPU
print("=" * 60)
print("Checking GPU availability...")
print("=" * 60)

gpus = tf.config.list_physical_devices('GPU')
if gpus:
    try:
        # Enable memory growth to prevent TensorFlow from allocating all GPU memory
        for gpu in gpus:
            tf.config.experimental.set_memory_growth(gpu, True)
        print(f"✓ Found {len(gpus)} GPU(s)")
        for i, gpu in enumerate(gpus):
            print(f"  GPU {i}: {gpu.name}")
        print("✓ GPU memory growth enabled")
        print("✓ Training will use GPU")
    except RuntimeError as e:
        print(f"GPU configuration error: {e}")
else:
    print("✗ No GPU found - training will use CPU (slower)")
    print("  Consider using Google Colab or a GPU-enabled machine")

print("=" * 60 + "\n")

# Set random seeds for reproducibility
np.random.seed(42)
tf.random.set_seed(42)

# Configuration
IMG_HEIGHT = 224
IMG_WIDTH = 224
IMG_CHANNELS = 3
BATCH_SIZE = 2
EPOCHS = 50
LEARNING_RATE = 1e-4

# Paths
TRAIN_CSV = 'train.csv'
VAL_CSV = 'validation.csv'
TEST_CSV = 'test.csv'


# Data loading and preprocessing
class CrackDataset(tf.keras.utils.Sequence):
    def __init__(self, csv_path, batch_size=16, augment=False):
        self.df = pd.read_csv(csv_path)
        self.batch_size = batch_size
        self.augment = augment
        self.indexes = np.arange(len(self.df))
        
    def __len__(self):
        return int(np.ceil(len(self.df) / self.batch_size))
    
    def __getitem__(self, idx):
        batch_indexes = self.indexes[idx * self.batch_size:(idx + 1) * self.batch_size]
        batch_data = self.df.iloc[batch_indexes]
        
        images = []
        masks = []
        
        for _, row in batch_data.iterrows():
            # Load image
            img = Image.open(row['Original Image Patch']).convert('RGB')
            img = np.array(img) / 255.0  # Normalize to [0, 1]
            
            # Load mask
            mask = Image.open(row['Binary Mask Image Patch']).convert('L')
            mask = np.array(mask) / 255.0  # Normalize to [0, 1]
            mask = np.expand_dims(mask, axis=-1)
            
            images.append(img)
            masks.append(mask)
        
        images = np.array(images, dtype=np.float32)
        masks = np.array(masks, dtype=np.float32)
        
        if self.augment:
            images, masks = self.augment_data(images, masks)
        
        return images, masks
    
    def augment_data(self, images, masks):
        # Random horizontal flip
        if np.random.rand() > 0.5:
            images = np.flip(images, axis=2)
            masks = np.flip(masks, axis=2)
        
        # Random vertical flip
        if np.random.rand() > 0.5:
            images = np.flip(images, axis=1)
            masks = np.flip(masks, axis=1)
        
        # Random rotation (90, 180, 270 degrees)
        k = np.random.randint(0, 4)
        if k > 0:
            images = np.rot90(images, k, axes=(1, 2))
            masks = np.rot90(masks, k, axes=(1, 2))
        
        return images, masks
    
    def on_epoch_end(self):
        np.random.shuffle(self.indexes)


# U-Net Model Architecture
def conv_block(inputs, filters, dropout=0.1):
    x = layers.Conv2D(filters, 3, padding='same', kernel_initializer='he_normal')(inputs)
    x = layers.BatchNormalization()(x)
    x = layers.Activation('relu')(x)
    x = layers.Dropout(dropout)(x)
    
    x = layers.Conv2D(filters, 3, padding='same', kernel_initializer='he_normal')(x)
    x = layers.BatchNormalization()(x)
    x = layers.Activation('relu')(x)
    
    return x


def encoder_block(inputs, filters, dropout=0.1):
    x = conv_block(inputs, filters, dropout)
    p = layers.MaxPooling2D(pool_size=(2, 2))(x)
    return x, p


def decoder_block(inputs, skip_features, filters, dropout=0.1):
    x = layers.Conv2DTranspose(filters, (2, 2), strides=2, padding='same')(inputs)
    x = layers.Concatenate()([x, skip_features])
    x = conv_block(x, filters, dropout)
    return x


def build_unet(input_shape=(224, 224, 3)):
    inputs = layers.Input(input_shape)
    
    # Encoder
    s1, p1 = encoder_block(inputs, 64, dropout=0.1)
    s2, p2 = encoder_block(p1, 128, dropout=0.1)
    s3, p3 = encoder_block(p2, 256, dropout=0.2)
    s4, p4 = encoder_block(p3, 512, dropout=0.2)
    
    # Bottleneck
    b = conv_block(p4, 1024, dropout=0.3)
    
    # Decoder
    d1 = decoder_block(b, s4, 512, dropout=0.2)
    d2 = decoder_block(d1, s3, 256, dropout=0.2)
    d3 = decoder_block(d2, s2, 128, dropout=0.1)
    d4 = decoder_block(d3, s1, 64, dropout=0.1)
    
    # Output layer with Sigmoid activation for probability [0, 1]
    outputs = layers.Conv2D(1, 1, padding='same', activation='sigmoid')(d4)
    
    model = keras.Model(inputs, outputs, name='U-Net')
    return model


# Combined Loss Function
def dice_coefficient(y_true, y_pred, smooth=1e-6):
    y_true_f = tf.reshape(y_true, [-1])
    y_pred_f = tf.reshape(y_pred, [-1])
    intersection = tf.reduce_sum(y_true_f * y_pred_f)
    return (2. * intersection + smooth) / (tf.reduce_sum(y_true_f) + tf.reduce_sum(y_pred_f) + smooth)


def dice_loss(y_true, y_pred):
    return 1 - dice_coefficient(y_true, y_pred)


def combined_loss(y_true, y_pred):
    bce = tf.keras.losses.binary_crossentropy(y_true, y_pred)
    dice = dice_loss(y_true, y_pred)
    return bce + dice


# Metrics
def iou_metric(y_true, y_pred, threshold=0.5):
    y_pred = tf.cast(y_pred > threshold, tf.float32)
    intersection = tf.reduce_sum(y_true * y_pred)
    union = tf.reduce_sum(y_true) + tf.reduce_sum(y_pred) - intersection
    return (intersection + 1e-6) / (union + 1e-6)


# Training
def train_model():
    print("Loading datasets...")
    train_dataset = CrackDataset(TRAIN_CSV, batch_size=BATCH_SIZE, augment=True)
    val_dataset = CrackDataset(VAL_CSV, batch_size=BATCH_SIZE, augment=False)
    
    print(f"Training samples: {len(train_dataset) * BATCH_SIZE}")
    print(f"Validation samples: {len(val_dataset) * BATCH_SIZE}")
    
    print("\nBuilding U-Net model...")
    
    # Try to load existing model, otherwise build new one
    try:
        print("Attempting to load existing model...")
        model = keras.models.load_model('best_unet_model.h5', custom_objects={
            'combined_loss': combined_loss,
            'dice_coefficient': dice_coefficient,
            'iou_metric': iou_metric
        })
        print("✓ Loaded existing model from 'best_unet_model.h5'")
    except:
        print("No existing model found. Building new U-Net model...")
        model = build_unet(input_shape=(IMG_HEIGHT, IMG_WIDTH, IMG_CHANNELS))
    
    model.summary()
    
    # Compile model
    optimizer = keras.optimizers.Adam(learning_rate=LEARNING_RATE)
    model.compile(
        optimizer=optimizer,
        loss=combined_loss,
        metrics=[
            'accuracy',
            dice_coefficient,
            iou_metric,
            tf.keras.metrics.Precision(name='precision'),
            tf.keras.metrics.Recall(name='recall')
        ]
    )
    
    # Determine starting epoch from existing log
    initial_epoch = 0
    if os.path.exists('training_log.csv'):
        try:
            log_df = pd.read_csv('training_log.csv')
            initial_epoch = len(log_df)
            print(f"✓ Found existing training log. Resuming from epoch {initial_epoch}")
        except:
            print("Could not read existing log. Starting from epoch 0")
    
    # Callbacks
    callbacks = [
        keras.callbacks.ModelCheckpoint(
            'best_unet_model.h5',
            monitor='val_dice_coefficient',
            mode='max',
            save_best_only=True,
            verbose=1
        ),
        keras.callbacks.ReduceLROnPlateau(
            monitor='val_loss',
            factor=0.5,
            patience=5,
            min_lr=1e-7,
            verbose=1
        ),
        keras.callbacks.EarlyStopping(
            monitor='val_loss',
            patience=15,
            restore_best_weights=True,
            verbose=1
        ),
        keras.callbacks.CSVLogger('training_log.csv', append=True)
    ]
    
    print(f"\nStarting training from epoch {initial_epoch}...")
    history = model.fit(
        train_dataset,
        validation_data=val_dataset,
        epochs=EPOCHS,
        initial_epoch=initial_epoch,
        callbacks=callbacks,
        verbose=1
    )
    
    # Save final model
    model.save('final_unet_model.h5')
    print("\nModel saved as 'final_unet_model.h5'")
    
    return model, history


# Visualization
def plot_training_history(history):
    fig, axes = plt.subplots(2, 3, figsize=(18, 10))
    
    # Loss
    axes[0, 0].plot(history.history['loss'], label='Train Loss')
    axes[0, 0].plot(history.history['val_loss'], label='Val Loss')
    axes[0, 0].set_title('Loss')
    axes[0, 0].set_xlabel('Epoch')
    axes[0, 0].legend()
    
    # Dice Coefficient
    axes[0, 1].plot(history.history['dice_coefficient'], label='Train Dice')
    axes[0, 1].plot(history.history['val_dice_coefficient'], label='Val Dice')
    axes[0, 1].set_title('Dice Coefficient')
    axes[0, 1].set_xlabel('Epoch')
    axes[0, 1].legend()
    
    # IoU
    axes[0, 2].plot(history.history['iou_metric'], label='Train IoU')
    axes[0, 2].plot(history.history['val_iou_metric'], label='Val IoU')
    axes[0, 2].set_title('IoU Metric')
    axes[0, 2].set_xlabel('Epoch')
    axes[0, 2].legend()
    
    # Accuracy
    axes[1, 0].plot(history.history['accuracy'], label='Train Acc')
    axes[1, 0].plot(history.history['val_accuracy'], label='Val Acc')
    axes[1, 0].set_title('Accuracy')
    axes[1, 0].set_xlabel('Epoch')
    axes[1, 0].legend()
    
    # Precision
    axes[1, 1].plot(history.history['precision'], label='Train Precision')
    axes[1, 1].plot(history.history['val_precision'], label='Val Precision')
    axes[1, 1].set_title('Precision')
    axes[1, 1].set_xlabel('Epoch')
    axes[1, 1].legend()
    
    # Recall
    axes[1, 2].plot(history.history['recall'], label='Train Recall')
    axes[1, 2].plot(history.history['val_recall'], label='Val Recall')
    axes[1, 2].set_title('Recall')
    axes[1, 2].set_xlabel('Epoch')
    axes[1, 2].legend()
    
    plt.tight_layout()
    plt.savefig('training_history.png', dpi=300, bbox_inches='tight')
    print("Training history plot saved as 'training_history.png'")
    plt.close()


if __name__ == '__main__':
    print("=" * 60)
    print("U-Net Training for Crack Probability Prediction")
    print("Output: Probability maps with values between 0 and 1")
    print("=" * 60)
    
    # Show device being used
    print("\nDevice Configuration:")
    if tf.config.list_physical_devices('GPU'):
        print("✓ Training on GPU")
    else:
        print("⚠ Training on CPU (this will be slow)")
    print("=" * 60 + "\n")
    
    model, history = train_model()
    plot_training_history(history)
    
    print("\n" + "=" * 60)
    print("Training completed successfully!")
    print("=" * 60)
