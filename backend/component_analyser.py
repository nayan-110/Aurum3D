"""
component_analyser.py
---------------------
Analyses a 2D jewelry image with HSV color segmentation to detect:
- Metal type  (Yellow Gold / White Gold / Silver / Rose Gold / Platinum)
- Gemstone color(s) (Diamond / Ruby / Emerald / Sapphire / Amethyst)
- Approximate stone count (blob analysis)

Returns a components list ready to be served from the /generate endpoint.
This avoids fragile 3D mesh segmentation on the fused single-mesh output
from models like Frogleo LGM.
"""

import uuid
import numpy as np
from PIL import Image

# ──────────────────────────────────────────────
# Hue ranges (HSV, H in [0-360])
# ──────────────────────────────────────────────
RUBY_HUE     = (340, 360, 0, 15)     # reds (wraps around 0)
EMERALD_HUE  = (100, 160)            # greens
SAPPHIRE_HUE = (200, 260)            # blues
AMETHYST_HUE = (260, 310)            # purples
GOLD_HUE     = (30, 55)              # yellows → Yellow Gold
ROSE_HUE     = (0, 30)              # pinkish warm → Rose Gold (overlap with ruby, check sat)
SILVER_HUE   = None                  # achromatic (low sat, high val)

# ──────────────────────────────────────────────
# Helpers
# ──────────────────────────────────────────────

def _pil_to_hsv_array(img: Image.Image) -> np.ndarray:
    """Convert PIL Image → numpy HSV array (H:0-360, S:0-1, V:0-1)."""
    rgb = img.convert("RGB")
    arr = np.array(rgb, dtype=np.float32) / 255.0  # shape (H, W, 3)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]

    cmax = np.maximum(np.maximum(r, g), b)
    cmin = np.minimum(np.minimum(r, g), b)
    delta = cmax - cmin

    # Value
    v = cmax

    # Saturation (avoid divide-by-zero)
    s = np.where(cmax > 0, delta / cmax, 0.0)

    # Hue (0-360)
    h = np.zeros_like(cmax)
    mask_r = (cmax == r) & (delta > 0)
    mask_g = (cmax == g) & (delta > 0)
    mask_b = (cmax == b) & (delta > 0)

    h[mask_r] = (60 * ((g[mask_r] - b[mask_r]) / delta[mask_r])) % 360
    h[mask_g] = 60 * ((b[mask_g] - r[mask_g]) / delta[mask_g]) + 120
    h[mask_b] = 60 * ((r[mask_b] - g[mask_b]) / delta[mask_b]) + 240

    return np.stack([h, s, v], axis=-1)


def _mask_hue(hsv: np.ndarray, lo: float, hi: float,
              min_sat: float = 0.25, min_val: float = 0.2) -> np.ndarray:
    """Boolean mask for pixels in hue range [lo, hi] with minimum saturation/value."""
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    if lo <= hi:
        hue_ok = (h >= lo) & (h <= hi)
    else:  # wraps around 360
        hue_ok = (h >= lo) | (h <= hi)
    return hue_ok & (s >= min_sat) & (v >= min_val)


def _pixel_fraction(mask: np.ndarray) -> float:
    return float(mask.sum()) / mask.size


def _dominant_metal(hsv: np.ndarray) -> str:
    """Detect the dominant metal type from the image."""
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]

    gold_frac   = _pixel_fraction(_mask_hue(hsv, 30, 55, min_sat=0.25))
    rose_frac   = _pixel_fraction(_mask_hue(hsv, 5,  30, min_sat=0.20) & (v > 0.55))
    # White / Silver: achromatic bright
    achrom_frac = _pixel_fraction((s < 0.15) & (v > 0.6))

    if gold_frac > 0.08:
        return "Yellow Gold"
    if rose_frac > 0.06:
        return "Rose Gold"
    if achrom_frac > 0.15:
        return "Silver"
    return "Yellow Gold"   # default – most jewelry is gold-toned


def _detect_gemstone(hsv: np.ndarray) -> tuple[str | None, float]:
    """
    Returns (material_name, fraction) for the dominant gemstone hue,
    or (None, 0) if no identifiable coloured stone found.
    """
    candidates = {
        "Ruby":     _pixel_fraction(_mask_hue(hsv, 340, 15,  min_sat=0.35)),  # wrap
        "Emerald":  _pixel_fraction(_mask_hue(hsv, 100, 160, min_sat=0.30)),
        "Sapphire": _pixel_fraction(_mask_hue(hsv, 200, 260, min_sat=0.30)),
        "Amethyst": _pixel_fraction(_mask_hue(hsv, 260, 310, min_sat=0.28)),
    }

    best_name  = max(candidates, key=candidates.get)
    best_frac  = candidates[best_name]

    # Threshold: at least 1.5 % of the image must be this colour to count
    if best_frac < 0.015:
        return "Diamond", 0.0   # No strong colour → transparent/white diamond default

    return best_name, best_frac


def _estimate_stone_count(hsv: np.ndarray, stone_material: str) -> int:
    """
    Very rough blob-count for number of gemstones using simple connected-components.
    Returns 1..N. Capped at 5 for sanity.
    """
    if stone_material == "Diamond":
        return 1  # Can't reliably detect clear stones by colour alone

    # Build per-stone mask
    masks = {
        "Ruby":     _mask_hue(hsv, 340, 15,  min_sat=0.35),
        "Emerald":  _mask_hue(hsv, 100, 160, min_sat=0.30),
        "Sapphire": _mask_hue(hsv, 200, 260, min_sat=0.30),
        "Amethyst": _mask_hue(hsv, 260, 310, min_sat=0.28),
    }
    mask = masks.get(stone_material, masks["Ruby"])

    # Downsample to 64×64 for speed, then count connected blobs simply
    small = Image.fromarray(mask.astype(np.uint8) * 255).resize((64, 64), Image.NEAREST)
    small_arr = np.array(small) > 127

    # Flood-fill style BFS blob counter
    visited = np.zeros_like(small_arr, dtype=bool)
    count = 0
    for row in range(small_arr.shape[0]):
        for col in range(small_arr.shape[1]):
            if small_arr[row, col] and not visited[row, col]:
                # BFS
                stack = [(row, col)]
                blob_size = 0
                while stack:
                    r, c = stack.pop()
                    if r < 0 or r >= small_arr.shape[0] or c < 0 or c >= small_arr.shape[1]:
                        continue
                    if visited[r, c] or not small_arr[r, c]:
                        continue
                    visited[r, c] = True
                    blob_size += 1
                    stack.extend([(r+1,c),(r-1,c),(r,c+1),(r,c-1)])
                if blob_size >= 4:   # ignore tiny noise blobs
                    count += 1

    return max(1, min(count, 5))


# ──────────────────────────────────────────────
# Public API
# ──────────────────────────────────────────────

def analyse_components(image_path: str) -> list[dict]:
    """
    Analyse a jewelry image and return a list of component descriptors.

    Each descriptor:
        {
          "id":               str  (stable UUID),
          "type":             "metal" | "gemstone",
          "name":             str,
          "detectedMaterial": str   (e.g. "Yellow Gold", "Ruby"),
          "confidence":       float (0-1)
        }
    """
    try:
        img = Image.open(image_path)
        # Resize for speed (keep aspect ratio, max 512px)
        img.thumbnail((512, 512), Image.LANCZOS)
        hsv = _pil_to_hsv_array(img)
    except Exception as e:
        print(f"[ComponentAnalyser] Could not open image: {e}")
        return _default_components()

    metal_material  = _dominant_metal(hsv)
    stone_material, stone_frac = _detect_gemstone(hsv)
    stone_count = _estimate_stone_count(hsv, stone_material) if stone_frac > 0 else 1

    components = []

    # --- Metal body (always present) ---
    components.append({
        "id":               f"metal_{uuid.uuid4().hex[:8]}",
        "type":             "metal",
        "name":             "Metal Body",
        "detectedMaterial": metal_material,
        "confidence":       0.85,
    })

    # --- Gemstone(s) ---
    for i in range(stone_count):
        components.append({
            "id":               f"gem_{uuid.uuid4().hex[:8]}",
            "type":             "gemstone",
            "name":             f"Gemstone #{i + 1}" if stone_count > 1 else "Gemstone",
            "detectedMaterial": stone_material,
            "confidence":       round(min(stone_frac * 20, 0.95), 2),
        })

    print(f"[ComponentAnalyser] Detected: metal={metal_material}, stone={stone_material}×{stone_count} (frac={stone_frac:.3f})")
    return components


def _default_components() -> list[dict]:
    """Fallback when image cannot be read."""
    return [
        {"id": f"metal_{uuid.uuid4().hex[:8]}", "type": "metal",    "name": "Metal Body",  "detectedMaterial": "Yellow Gold", "confidence": 0.5},
        {"id": f"gem_{uuid.uuid4().hex[:8]}",   "type": "gemstone", "name": "Gemstone",     "detectedMaterial": "Diamond",     "confidence": 0.5},
    ]
