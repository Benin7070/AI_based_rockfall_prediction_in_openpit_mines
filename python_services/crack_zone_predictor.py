#!/usr/bin/env python3
"""
Crack Zone Predictor using pretrained U-Net from crack_probability/

Inputs:
  --image <path_to_drone_image>
  --zones_json <path_to_zones_json>   # output from dem_processor.py
  --model <path_to_unet_h5>           # default: ../crack_probability/best_unet_model.h5
  --output <path_to_output_json>

Behavior:
- If the image is a GeoTIFF with georeferencing, crop each zone polygon bounds to a window and
  compute crack probability on the cropped image (resized to 224x224)
- Otherwise, run once on full image and assign the same crack score to all zones

Output JSON fields per zone:
  {
    id, crack_probability (overall_score in [0,1])
  }
"""
import argparse
import json
import os
from typing import Any, Dict, List, Tuple

import numpy as np
from PIL import Image

# Optional: rasterio for georeferenced crops
try:
    import rasterio
    from rasterio.warp import transform
    from rasterio.windows import from_bounds
    RIO_AVAILABLE = True
except Exception:
    RIO_AVAILABLE = False

import tensorflow as tf
from tensorflow import keras

IMG_WIDTH = 224
IMG_HEIGHT = 224


# ---- Keras compatibility shim -------------------------------------------------
# Some models saved with newer Keras include a 'groups' argument in Conv2DTranspose
# configs. Older TF/Keras builds don't accept this kwarg and error at load time.
# This shim accepts 'groups' and forwards it only if supported; otherwise ignores it.
try:
    _BaseConv2DTranspose = keras.layers.Conv2DTranspose

    class Conv2DTransposeShim(_BaseConv2DTranspose):
        def __init__(self, *args, groups=None, **kwargs):
            # Try to pass through groups if underlying Keras supports it
            if groups is not None:
                try:
                    super().__init__(*args, groups=groups, **kwargs)
                    return
                except TypeError:
                    # Fall back to ignoring groups when not supported
                    pass
            super().__init__(*args, **kwargs)
except Exception:
    Conv2DTransposeShim = None


def load_model(model_path: str):
    # custom objects as in crack_probability/predict.py
    def dice_coefficient(y_true, y_pred, smooth=1e-6):
        y_true_f = tf.reshape(y_true, [-1])
        y_pred_f = tf.reshape(y_pred, [-1])
        intersection = tf.reduce_sum(y_true_f * y_pred_f)
        return (2.0 * intersection + smooth) / (tf.reduce_sum(y_true_f) + tf.reduce_sum(y_pred_f) + smooth)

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
        'iou_metric': iou_metric,
        # Ensure we can deserialize Conv2DTranspose with optional 'groups' kwarg
        'Conv2DTranspose': Conv2DTransposeShim or keras.layers.Conv2DTranspose,
    }
    model = keras.models.load_model(model_path, custom_objects=custom_objects)
    return model


def preprocess_img(arr: np.ndarray) -> np.ndarray:
    # ensure 3-channels
    if arr.ndim == 2:
        arr = np.stack([arr] * 3, axis=-1)
    elif arr.shape[-1] > 3:
        arr = arr[:, :, :3]
    img = Image.fromarray(arr.astype(np.uint8)).resize((IMG_WIDTH, IMG_HEIGHT))
    x = np.array(img).astype(np.float32) / 255.0
    x = np.expand_dims(x, axis=0)
    return x


def crack_score_from_prob_map(prob_map: np.ndarray) -> float:
    return float(np.mean(prob_map))


def predict_on_image(model, image_arr: np.ndarray) -> float:
    x = preprocess_img(image_arr)
    prob_map = model.predict(x, verbose=0)[0][:, :, 0]
    return crack_score_from_prob_map(prob_map)


def is_geotiff(path: str) -> bool:
    ext = os.path.splitext(path)[1].lower()
    return ext in ['.tif', '.tiff']


def crop_window_to_array(src, w, s, e, n) -> np.ndarray:
    win = from_bounds(w, s, e, n, src.transform).round_offsets().round_lengths()
    win = win.intersection(rasterio.windows.Window(0, 0, src.width, src.height))
    if win.width <= 0 or win.height <= 0:
        return None
    arr = src.read([1, 2, 3], window=win, out_dtype='uint8', boundless=True, fill_value=0)
    arr = np.transpose(arr, (1, 2, 0))  # HWC
    return arr


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--image', required=True)
    ap.add_argument('--zones_json', required=True)
    ap.add_argument('--model', default=os.path.join('..', 'crack_probability', 'best_unet_model.h5'))
    ap.add_argument('--output', required=True)
    args = ap.parse_args()

    with open(args.zones_json, 'r', encoding='utf-8') as f:
        zones_data = json.load(f)

    zones = zones_data.get('zones', [])
    results: List[Dict[str, Any]] = []

    model = load_model(args.model)

    # If geotiff and rasterio available, per-zone crop; else global score
    if RIO_AVAILABLE and is_geotiff(args.image):
        with rasterio.open(args.image) as src:
            for z in zones:
                poly = z.get('polygon')
                if not poly:
                    continue
                # polygon array is [[lat, lon]...]; convert to bounds lon/lat order
                lats = [p[0] for p in poly]
                lons = [p[1] for p in poly]
                s, n = min(lats), max(lats)
                w, e = min(lons), max(lons)
                # Convert to image CRS
                (xw, xs), (xe, xn) = list(zip(*transform('EPSG:4326', src.crs, [w, e], [s, n])))
                w_img, s_img, e_img, n_img = min(xw, xe), min(xs, xn), max(xw, xe), max(xs, xn)
                arr = crop_window_to_array(src, w_img, s_img, e_img, n_img)
                if arr is None or arr.size == 0:
                    cp = 0.0
                else:
                    cp = predict_on_image(model, arr)
                results.append({
                    'id': z['id'],
                    'crack_probability': cp,
                })
    else:
        # Load single image via PIL and compute once
        img = Image.open(args.image).convert('RGB')
        arr = np.array(img)
        cp = predict_on_image(model, arr)
        for z in zones:
            results.append({'id': z['id'], 'crack_probability': cp})

    out = {
        'rows': zones_data.get('rows'),
        'cols': zones_data.get('cols'),
        'cell_size_m': zones_data.get('cell_size_m'),
        'zone_crack': results
    }
    os.makedirs(os.path.dirname(args.output), exist_ok=True)
    with open(args.output, 'w', encoding='utf-8') as f:
        json.dump(out, f)


if __name__ == '__main__':
    main()
