from flask import Flask, request, jsonify
from flask_cors import CORS
import tensorflow as tf
from tensorflow import keras
import numpy as np
from PIL import Image
import io
import base64
import os

app = Flask(__name__)
CORS(app)  # Enable CORS for all routes

# Model configuration
IMG_HEIGHT = 224
IMG_WIDTH = 224
IMG_CHANNELS = 3

# Global model variable
model = None

def combined_loss(y_true, y_pred):
    """Combined Binary Cross-Entropy and Dice Loss"""
    # Binary Cross-Entropy
    bce = keras.losses.binary_crossentropy(y_true, y_pred)
    
    # Dice Loss
    smooth = 1e-6
    y_true_f = keras.backend.flatten(y_true)
    y_pred_f = keras.backend.flatten(y_pred)
    intersection = keras.backend.sum(y_true_f * y_pred_f)
    dice_coef = (2. * intersection + smooth) / (keras.backend.sum(y_true_f) + keras.backend.sum(y_pred_f) + smooth)
    dice_loss = 1 - dice_coef
    
    return bce + dice_loss

def dice_coefficient(y_true, y_pred):
    """Dice coefficient metric"""
    smooth = 1e-6
    y_true_f = keras.backend.flatten(y_true)
    y_pred_f = keras.backend.flatten(y_pred)
    intersection = keras.backend.sum(y_true_f * y_pred_f)
    return (2. * intersection + smooth) / (keras.backend.sum(y_true_f) + keras.backend.sum(y_pred_f) + smooth)

def iou_metric(y_true, y_pred):
    """Intersection over Union metric"""
    smooth = 1e-6
    y_true_f = keras.backend.flatten(y_true)
    y_pred_f = keras.backend.flatten(y_pred)
    intersection = keras.backend.sum(y_true_f * y_pred_f)
    union = keras.backend.sum(y_true_f) + keras.backend.sum(y_pred_f) - intersection
    return (intersection + smooth) / (union + smooth)

def load_model():
    """Load the trained model"""
    global model
    try:
        model = keras.models.load_model('best_unet_model.h5', custom_objects={
            'combined_loss': combined_loss,
            'dice_coefficient': dice_coefficient,
            'iou_metric': iou_metric
        })
        print("✓ Model loaded successfully!")
        return True
    except Exception as e:
        print(f"✗ Error loading model: {e}")
        return False

def calculate_crack_score(prob_map, threshold=0.5):
    """Calculate comprehensive crack probability scores"""
    # Overall crack probability (mean of all pixels)
    overall_score = float(np.mean(prob_map))
    
    # Maximum crack probability (highest confidence pixel)
    max_score = float(np.max(prob_map))
    
    # Crack coverage (percentage of pixels above threshold)
    coverage = float(np.mean(prob_map > threshold) * 100)
    
    # High confidence crack area (pixels > 0.7)
    high_confidence = float(np.mean(prob_map > 0.7) * 100)
    
    # Determine crack severity
    if overall_score < 0.1:
        severity = "MINIMAL"
    elif overall_score < 0.3:
        severity = "LOW"
    elif overall_score < 0.6:
        severity = "MODERATE"
    else:
        severity = "HIGH"
    
    return {
        'overall_score': overall_score,
        'max_score': max_score,
        'coverage_percent': coverage,
        'high_confidence_percent': high_confidence,
        'severity': severity
    }

def preprocess_image(image):
    """Preprocess image for model prediction"""
    # Convert to RGB if needed
    if image.mode != 'RGB':
        image = image.convert('RGB')
    
    # Resize to model input size
    image = image.resize((IMG_WIDTH, IMG_HEIGHT))
    
    # Convert to numpy array and normalize
    img_array = np.array(image) / 255.0
    
    # Add batch dimension
    img_array = np.expand_dims(img_array, axis=0)
    
    return img_array

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'model_loaded': model is not None
    })

@app.route('/predict', methods=['POST'])
def predict_crack():
    """Predict crack probability from uploaded image"""
    try:
        if model is None:
            return jsonify({'error': 'Model not loaded'}), 500
        
        # Check if image is provided
        if 'image' not in request.files:
            return jsonify({'error': 'No image provided'}), 400
        
        file = request.files['image']
        if file.filename == '':
            return jsonify({'error': 'No image selected'}), 400
        
        # Load and preprocess image
        image = Image.open(file.stream)
        img_array = preprocess_image(image)
        
        # Make prediction
        prob_map = model.predict(img_array, verbose=0)[0, :, :, 0]
        
        # Calculate crack scores
        scores = calculate_crack_score(prob_map)
        
        # Convert probability map to base64 for optional visualization
        prob_map_normalized = (prob_map * 255).astype(np.uint8)
        prob_image = Image.fromarray(prob_map_normalized, mode='L')
        
        # Convert to base64
        buffer = io.BytesIO()
        prob_image.save(buffer, format='PNG')
        prob_map_b64 = base64.b64encode(buffer.getvalue()).decode()
        
        return jsonify({
            'success': True,
            'scores': scores,
            'probability_map': prob_map_b64,
            'message': f'Crack detection completed. Severity: {scores["severity"]}'
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/predict_base64', methods=['POST'])
def predict_crack_base64():
    """Predict crack probability from base64 encoded image"""
    try:
        if model is None:
            return jsonify({'error': 'Model not loaded'}), 500
        
        data = request.get_json()
        if 'image' not in data:
            return jsonify({'error': 'No image data provided'}), 400
        
        # Decode base64 image
        image_data = base64.b64decode(data['image'])
        image = Image.open(io.BytesIO(image_data))
        
        # Preprocess image
        img_array = preprocess_image(image)
        
        # Make prediction
        prob_map = model.predict(img_array, verbose=0)[0, :, :, 0]
        
        # Calculate crack scores
        scores = calculate_crack_score(prob_map)
        
        return jsonify({
            'success': True,
            'scores': scores,
            'message': f'Crack detection completed. Severity: {scores["severity"]}'
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    print("Starting Crack Detection API...")
    
    # Load model on startup
    if load_model():
        print("API ready to serve predictions!")
        app.run(host='0.0.0.0', port=5000, debug=True)
    else:
        print("Failed to load model. Please check if 'best_unet_model.h5' exists.")
