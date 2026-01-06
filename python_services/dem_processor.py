#!/usr/bin/env python3
"""
DEM Processor
- Computes slope_angle_deg and slope_height_m rasters from a DEM GeoTIFF
- Aggregates them to a regular grid of zones and outputs JSON describing zones

Inputs:
  --dem <path_to_dem.tif>
  --cell_size_m <int, default 100>
  --rows <int, optional>  (mutually exclusive with --cell_size_m)
  --cols <int, optional>  (mutually exclusive with --cell_size_m)
  --output <path_to_json, optional> (if omitted, prints to stdout)

Notes:
- Reference slope calculation follows the user-provided Colab code (np.gradient on a 3x3 window, arctan of magnitude)
- Slope height approximated as (max - min) over local 3x3 neighborhoods
- Bounding box is reported in EPSG:4326
- Grid is computed over the DEM bounding box (EPSG:4326) using approximate meters-per-degree conversion
"""
import argparse
import json
import math
import os
from typing import List, Tuple, Dict, Any

import numpy as np
import rasterio
from rasterio.warp import transform_bounds, transform
from rasterio.windows import Window, from_bounds
from scipy.ndimage import generic_filter


def compute_slope_and_height(dem: np.ndarray, x_res: float, y_res: float) -> Tuple[np.ndarray, np.ndarray]:
    # Replace invalid values
    dem = dem.astype("float64")
    dem[dem <= 0] = np.nan

    # np.gradient expects spacing. Use absolute pixel sizes.
    # y_res may be negative depending on transform; use absolute value for spacing magnitude
    gx, gy = np.gradient(dem, abs(y_res), abs(x_res))  # note order: row spacing then col spacing
    slope_rad = np.arctan(np.sqrt(gx * gx + gy * gy))
    slope_deg = np.degrees(slope_rad)

    def local_height(window):
        return np.nanmax(window) - np.nanmin(window)

    slope_height = generic_filter(dem, local_height, size=3, mode='nearest')
    slope_height[np.isnan(dem)] = np.nan

    return slope_deg, slope_height


def approx_rows_cols(bounds_deg: Dict[str, float], cell_size_m: int) -> Tuple[int, int]:
    lat_range_deg = bounds_deg["north"] - bounds_deg["south"]
    lon_range_deg = bounds_deg["east"] - bounds_deg["west"]
    mean_lat = (bounds_deg["north"] + bounds_deg["south"]) / 2.0
    lat_range_m = lat_range_deg * 111320.0
    lon_range_m = lon_range_deg * 111320.0 * math.cos(math.radians(mean_lat))
    rows = max(1, int(math.ceil(lat_range_m / cell_size_m)))
    cols = max(1, int(math.ceil(lon_range_m / cell_size_m)))
    return rows, cols


def latlon_grid(bounds_deg: Dict[str, float], rows: int, cols: int) -> List[Dict[str, Any]]:
    south, north = bounds_deg["south"], bounds_deg["north"]
    west, east = bounds_deg["west"], bounds_deg["east"]
    zones = []
    dlat = (north - south) / rows
    dlon = (east - west) / cols
    for r in range(rows):
        for c in range(cols):
            s = south + r * dlat
            n = s + dlat
            w = west + c * dlon
            e = w + dlon
            poly = [
                [s, w],
                [n, w],
                [n, e],
                [s, e],
                [s, w],
            ]
            zones.append({
                "id": f"zone_{r}_{c}",
                "row": r,
                "col": c,
                "polygon": poly,
            })
    return zones


def polygon_bounds_latlon(poly: List[List[float]]) -> Tuple[float, float, float, float]:
    lats = [p[0] for p in poly]
    lons = [p[1] for p in poly]
    return min(lons), min(lats), max(lons), max(lats)  # west, south, east, north


def aggregate_zone_stats(
    src: rasterio.DatasetReader,
    slope_deg: np.ndarray,
    slope_height: np.ndarray,
    zones: List[Dict[str, Any]]
) -> List[Dict[str, Any]]:
    out = []
    for z in zones:
        poly = z["polygon"]
        w, s, e, n = polygon_bounds_latlon(poly)
        # Transform bounds to DEM CRS
        (xw, ys), (xe, yn) = list(zip(*transform("EPSG:4326", src.crs, [w, e], [s, n])))
        # Window from bounds
        try:
            win: Window = from_bounds(min(xw, xe), min(ys, yn), max(xw, xe), max(ys, yn), src.transform).round_offsets().round_lengths()
        except Exception:
            continue
        # Clip to dataset bounds
        win = win.intersection(Window(col_off=0, row_off=0, width=src.width, height=src.height))
        if win.width <= 0 or win.height <= 0:
            continue
        r0, c0 = int(win.row_off), int(win.col_off)
        r1, c1 = r0 + int(win.height), c0 + int(win.width)
        sd = slope_deg[r0:r1, c0:c1]
        sh = slope_height[r0:r1, c0:c1]
        if sd.size == 0 or sh.size == 0:
            continue
        mean_slope = float(np.nanmean(sd)) if np.isfinite(sd).any() else 0.0
        max_height = float(np.nanmax(sh)) if np.isfinite(sh).any() else 0.0
        out.append({
            "id": z["id"],
            "row": z["row"],
            "col": z["col"],
            "polygon": z["polygon"],
            "slope_angle_deg": mean_slope,
            "slope_height_m": max_height,
        })
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dem', required=True)
    ap.add_argument('--cell_size_m', type=int, default=100)
    ap.add_argument('--rows', type=int)
    ap.add_argument('--cols', type=int)
    ap.add_argument('--output', default=None)
    args = ap.parse_args()

    with rasterio.open(args.dem) as src:
        dem = src.read(1)
        # Pixel sizes from transform
        x_res = src.transform.a
        y_res = src.transform.e
        slope_deg, slope_height = compute_slope_and_height(dem, x_res, y_res)

        # Bounds in EPSG:4326
        left, bottom, right, top = src.bounds
        try:
            bounds4326 = transform_bounds(src.crs, "EPSG:4326", left, bottom, right, top, densify_pts=21)
        except Exception:
            bounds4326 = (left, bottom, right, top)
        bounds_dict = {
            "west": float(bounds4326[0]),
            "south": float(bounds4326[1]),
            "east": float(bounds4326[2]),
            "north": float(bounds4326[3]),
        }

        # Grid sizing
        if args.rows and args.cols:
            rows, cols = args.rows, args.cols
        else:
            rows, cols = approx_rows_cols(bounds_dict, args.cell_size_m)

        zones = latlon_grid(bounds_dict, rows, cols)
        zone_stats = aggregate_zone_stats(src, slope_deg, slope_height, zones)

        result = {
            "bounds4326": bounds_dict,
            "rows": rows,
            "cols": cols,
            "cell_size_m": args.cell_size_m,
            "zones": zone_stats,
        }

    txt = json.dumps(result)
    if args.output:
        os.makedirs(os.path.dirname(args.output), exist_ok=True)
        with open(args.output, 'w', encoding='utf-8') as f:
            f.write(txt)
    else:
        print(txt)


if __name__ == '__main__':
    main()
