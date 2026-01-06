import os
import numpy as np
import pandas as pd
import tensorflow as tf
from tensorflow import keras
import matplotlib.pyplot as plt
from PIL import Image

# Configuration
IMG_HEIGHT = 224
IMG_WIDTH = 224
MODEL_PATH = 'best_unet_model.h5'
TEST_CSV = 'test.csv'


def load_model_with_custom_objects():
    """Load the trained model with custom loss and metrics"""
    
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
    
    def iou_metric(y_true, y_pred, threshold=0.5):
        y_pred = tf.cast(y_pred > threshold, tf.float32)
        intersection = tf.reduce_sum(y_true * y_pred)
        union = tf.reduce_sum(y_true) + tf.reduce_sum(y_pred) - intersection
        return (intersection + 1e-6) / (union + 1e-6)
    
    custom_objects = {
        'combined_loss': combined_loss,
        'dice_coefficient': dice_coefficient,
        'iou_metric': iou_metric
    }
    
    model = keras.models.load_model(MODEL_PATH, custom_objects=custom_objects)
    return model


def predict_single_image(model, image_path):
    """Predict crack probability for a single image"""
    # Load and preprocess image
    img = Image.open(image_path).convert('RGB')
    img = img.resize((IMG_WIDTH, IMG_HEIGHT))
    img_array = np.array(img) / 255.0
    img_array = np.expand_dims(img_array, axis=0)
    
    # Predict
    probability_map = model.predict(img_array, verbose=0)[0]
    
    return img_array[0], probability_map


def calculate_crack_score(prob_map, threshold=0.5):
    """Calculate comprehensive crack probability scores"""
    # Overall crack probability (mean of all pixels)
    overall_score = np.mean(prob_map)
    
    # Maximum crack probability (highest confidence pixel)
    max_score = np.max(prob_map)
    
    # Crack coverage (percentage of pixels above threshold)
    coverage = np.mean(prob_map > threshold) * 100
    
    # High confidence crack area (pixels > 0.7)
    high_confidence = np.mean(prob_map > 0.7) * 100
    
    return {
        'overall_score': overall_score,
        'max_score': max_score,
        'coverage_percent': coverage,
        'high_confidence_percent': high_confidence
    }


def visualize_predictions(model, num_samples=10, save_dir='predictions'):
    """Visualize predictions on test set with crack probability scores"""
    os.makedirs(save_dir, exist_ok=True)
    
    # Load test data
    test_df = pd.read_csv(TEST_CSV)
    
    # Randomly select samples
    sample_indices = np.random.choice(len(test_df), min(num_samples, len(test_df)), replace=False)
    
    print("\n" + "=" * 80)
    print("CRACK PROBABILITY SCORES FOR EACH IMAGE")
    print("=" * 80)
    
    for idx, sample_idx in enumerate(sample_indices):
        row = test_df.iloc[sample_idx]
        
        # Load image and ground truth
        img = Image.open(row['Original Image Patch']).convert('RGB')
        img = img.resize((IMG_WIDTH, IMG_HEIGHT))
        img_array = np.array(img) / 255.0
        
        mask = Image.open(row['Binary Mask Image Patch']).convert('L')
        mask = mask.resize((IMG_WIDTH, IMG_HEIGHT))
        mask_array = np.array(mask) / 255.0
        
        # Predict
        img_input = np.expand_dims(img_array, axis=0)
        prob_map = model.predict(img_input, verbose=0)[0, :, :, 0]
        
        # Calculate crack scores
        scores = calculate_crack_score(prob_map)
        
        # Print scores for this image
        image_name = os.path.basename(row['Original Image Patch'])
        print(f"\nImage {idx+1}: {image_name}")
        print(f"  Overall Crack Score:     {scores['overall_score']:.3f} (0-1 scale)")
        print(f"  Maximum Crack Score:     {scores['max_score']:.3f} (highest pixel)")
        print(f"  Crack Coverage:          {scores['coverage_percent']:.1f}% (pixels > 0.5)")
        print(f"  High Confidence Cracks:  {scores['high_confidence_percent']:.1f}% (pixels > 0.7)")
        
        # Determine crack severity
        if scores['overall_score'] < 0.1:
            severity = "MINIMAL"
        elif scores['overall_score'] < 0.3:
            severity = "LOW"
        elif scores['overall_score'] < 0.6:
            severity = "MODERATE"
        else:
            severity = "HIGH"
        print(f"  Crack Severity:          {severity}")
        
        # Create visualization
        fig, axes = plt.subplots(1, 4, figsize=(16, 4))
        
        # Original image
        axes[0].imshow(img_array)
        axes[0].set_title('Original Image')
        axes[0].axis('off')
        
        # Ground truth
        axes[1].imshow(mask_array, cmap='gray', vmin=0, vmax=1)
        axes[1].set_title('Ground Truth')
        axes[1].axis('off')
        
        # Probability map with score
        im = axes[2].imshow(prob_map, cmap='jet', vmin=0, vmax=1)
        axes[2].set_title(f'Crack Probability\nScore: {scores["overall_score"]:.3f}')
        axes[2].axis('off')
        plt.colorbar(im, ax=axes[2], fraction=0.046)
        
        # Binary prediction (threshold = 0.5)
        binary_pred = (prob_map > 0.5).astype(np.float32)
        axes[3].imshow(binary_pred, cmap='gray', vmin=0, vmax=1)
        axes[3].set_title(f'Binary Prediction\nCoverage: {scores["coverage_percent"]:.1f}%')
        axes[3].axis('off')
        
        plt.tight_layout()
        plt.savefig(f'{save_dir}/prediction_{idx+1}.png', dpi=150, bbox_inches='tight')
        plt.close()
    
    print("\n" + "=" * 80)
    print(f"All predictions saved in '{save_dir}/' directory")


def evaluate_on_test_set(model):
    """Evaluate model on test set"""
    print("Evaluating on test set...")
    
    test_df = pd.read_csv(TEST_CSV)
    
    all_images = []
    all_masks = []
    
    for _, row in test_df.iterrows():
        # Load image
        img = Image.open(row['Original Image Patch']).convert('RGB')
        img = img.resize((IMG_WIDTH, IMG_HEIGHT))
        img_array = np.array(img) / 255.0
        
        # Load mask
        mask = Image.open(row['Binary Mask Image Patch']).convert('L')
        mask = mask.resize((IMG_WIDTH, IMG_HEIGHT))
        mask_array = np.array(mask) / 255.0
        mask_array = np.expand_dims(mask_array, axis=-1)
        
        all_images.append(img_array)
        all_masks.append(mask_array)
    
    all_images = np.array(all_images, dtype=np.float32)
    all_masks = np.array(all_masks, dtype=np.float32)
    
    # Evaluate
    results = model.evaluate(all_images, all_masks, batch_size=2, verbose=1)
    
    print("\n" + "=" * 60)
    print("Test Set Results:")
    print("=" * 60)
    for metric_name, value in zip(model.metrics_names, results):
        print(f"{metric_name}: {value:.4f}")
    print("=" * 60)
    
    return results


def predict_and_save_probability_map(model, image_path, output_path='probability_map.png'):
    """Predict and save probability map for a single image with crack score"""
    img_array, prob_map = predict_single_image(model, image_path)
    prob_map = prob_map[:, :, 0]
    
    # Calculate crack scores
    scores = calculate_crack_score(prob_map)
    
    # Print scores
    print(f"\nCrack Analysis for: {os.path.basename(image_path)}")
    print("=" * 50)
    print(f"Overall Crack Score:     {scores['overall_score']:.3f} (0-1 scale)")
    print(f"Maximum Crack Score:     {scores['max_score']:.3f} (highest pixel)")
    print(f"Crack Coverage:          {scores['coverage_percent']:.1f}% (pixels > 0.5)")
    print(f"High Confidence Cracks:  {scores['high_confidence_percent']:.1f}% (pixels > 0.7)")
    
    # Determine crack severity
    if scores['overall_score'] < 0.1:
        severity = "MINIMAL"
    elif scores['overall_score'] < 0.3:
        severity = "LOW"
    elif scores['overall_score'] < 0.6:
        severity = "MODERATE"
    else:
        severity = "HIGH"
    print(f"Crack Severity:          {severity}")
    print("=" * 50)
    
    # Create visualization
    fig, axes = plt.subplots(1, 3, figsize=(15, 5))
    
    # Original image
    axes[0].imshow(img_array)
    axes[0].set_title('Original Image')
    axes[0].axis('off')
    
    # Probability map
    im = axes[1].imshow(prob_map, cmap='jet', vmin=0, vmax=1)
    axes[1].set_title(f'Crack Probability Map\nScore: {scores["overall_score"]:.3f}')
    axes[1].axis('off')
    plt.colorbar(im, ax=axes[1], fraction=0.046)
    
    # Overlay
    axes[2].imshow(img_array)
    axes[2].imshow(prob_map, cmap='jet', alpha=0.5, vmin=0, vmax=1)
    axes[2].set_title(f'Overlay\nCoverage: {scores["coverage_percent"]:.1f}%')
    axes[2].axis('off')
    
    plt.tight_layout()
    plt.savefig(output_path, dpi=300, bbox_inches='tight')
    print(f"Probability map saved as '{output_path}'")
    plt.close()
    
    return prob_map, scores


def analyze_probability_distribution(model, num_samples=100):
    """Analyze the distribution of predicted probabilities"""
    test_df = pd.read_csv(TEST_CSV)
    sample_indices = np.random.choice(len(test_df), min(num_samples, len(test_df)), replace=False)
    
    all_probs = []
    
    for sample_idx in sample_indices:
        row = test_df.iloc[sample_idx]
        img = Image.open(row['Original Image Patch']).convert('RGB')
        img = img.resize((IMG_WIDTH, IMG_HEIGHT))
        img_array = np.array(img) / 255.0
        img_input = np.expand_dims(img_array, axis=0)
        
        prob_map = model.predict(img_input, verbose=0)[0, :, :, 0]
        all_probs.extend(prob_map.flatten())
    
    all_probs = np.array(all_probs)
    
    # Plot histogram
    plt.figure(figsize=(10, 6))
    plt.hist(all_probs, bins=50, edgecolor='black', alpha=0.7)
    plt.xlabel('Crack Probability')
    plt.ylabel('Frequency')
    plt.title('Distribution of Predicted Crack Probabilities')
    plt.axvline(x=0.5, color='r', linestyle='--', label='Threshold = 0.5')
    plt.legend()
    plt.grid(True, alpha=0.3)
    plt.savefig('probability_distribution.png', dpi=300, bbox_inches='tight')
    print("Probability distribution plot saved as 'probability_distribution.png'")
    plt.close()
    
    print(f"\nProbability Statistics:")
    print(f"Min: {all_probs.min():.4f}")
    print(f"Max: {all_probs.max():.4f}")
    print(f"Mean: {all_probs.mean():.4f}")
    print(f"Median: {np.median(all_probs):.4f}")
    print(f"Std: {all_probs.std():.4f}")


if __name__ == '__main__':
    print("=" * 60)
    print("U-Net Crack Probability Prediction")
    print("=" * 60)
    
    # Load model
    print("\nLoading trained model...")
    model = load_model_with_custom_objects()
    print("Model loaded successfully!")
    
    # Evaluate on test set
    print("\n" + "=" * 60)
    evaluate_on_test_set(model)
    
    # Visualize predictions
    print("\n" + "=" * 60)
    print("Generating prediction visualizations...")
    visualize_predictions(model, num_samples=10)
    
    # Analyze probability distribution
    print("\n" + "=" * 60)
    print("Analyzing probability distribution...")
    analyze_probability_distribution(model, num_samples=100)
    
    print("\n" + "=" * 60)
    print("Prediction completed successfully!")
    print("=" * 60)
