import base64
import json
import math
import zlib
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

# Clean visual density ramp (zero distracting digits)
ASCII_RAMP = " .'`^\",:;Il!i~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$"


def _compute_directional_edges(gray_img: Image.Image) -> str:
    """
    Computes Sobel horizontal/vertical gradients using pure Pillow kernels
    and returns directional edge characters ('|', '-', '/', '\\', or ' ').
    """
    gx_kernel = ImageFilter.Kernel(
        size=(3, 3),
        kernel=(-1, 0, 1, -2, 0, 2, -1, 0, 1),
        scale=1,
        offset=128,
    )
    gy_kernel = ImageFilter.Kernel(
        size=(3, 3),
        kernel=(-1, -2, -1, 0, 0, 0, 1, 2, 1),
        scale=1,
        offset=128,
    )

    gx_data = list(gray_img.filter(gx_kernel).getdata())
    gy_data = list(gray_img.filter(gy_kernel).getdata())

    edge_chars = []
    for px, py in zip(gx_data, gy_data):
        gx = px - 128
        gy = py - 128
        mag = math.hypot(gx, gy)

        if mag < 62:
            edge_chars.append(" ")
            continue

        abs_x = abs(gx)
        abs_y = abs(gy)

        if abs_x > abs_y * 1.85:
            edge_chars.append("|")
        elif abs_y > abs_x * 1.85:
            edge_chars.append("-")
        elif (gx > 0 and gy > 0) or (gx < 0 and gy < 0):
            edge_chars.append("/")
        else:
            edge_chars.append("\\")

    return "".join(edge_chars)


def generate_true_color_ascii(
    clean_img: Image.Image,
    cols: int = 220,
    bg_color: str = "#0a0a0a",
) -> tuple[int, int, bytes]:
    """
    Studio-grade True-Color ASCII generator:
    - Auto-balances shadows & sharpens facial details
    - Extracts directional Sobel edge contours for crisp eye/jawline definition
    - Packs RGB + base characters + directional edge map into zlib payload
    """
    cols = max(80, min(cols, 300))

    orig_w, orig_h = clean_img.size
    aspect_ratio = orig_h / orig_w
    rows = max(30, int(cols * aspect_ratio * 0.52))

    # 1. Recover shadow details + sharpen contours
    balanced = ImageOps.autocontrast(clean_img, cutoff=1)
    sharp_img = balanced.filter(ImageFilter.UnsharpMask(radius=1.3, percent=135, threshold=2))

    # 2. LANCZOS area-averaging downscale
    resized = sharp_img.resize((cols, rows), Image.Resampling.LANCZOS)
    resized = ImageEnhance.Brightness(resized).enhance(1.10)

    # 3. Extract directional edges on grayscale grid
    edges_str = _compute_directional_edges(resized.convert("L"))

    pixels = list(resized.getdata())
    ramp_len = len(ASCII_RAMP) - 1

    chars_list = []
    rgb_bytes = bytearray(len(pixels) * 3)

    for idx, (r, g, b) in enumerate(pixels):
        luminance = 0.299 * r + 0.587 * g + 0.114 * b
        lifted = (luminance / 255.0) ** 0.80
        char_idx = min(ramp_len, int(lifted * ramp_len))

        if luminance < 8:
            chars_list.append(" ")
        else:
            chars_list.append(ASCII_RAMP[max(1, char_idx)])

        offset = idx * 3
        rgb_bytes[offset] = r
        rgb_bytes[offset + 1] = g
        rgb_bytes[offset + 2] = b

    payload_dict = {
        "cols": cols,
        "rows": rows,
        "bg": bg_color,
        "chars": "".join(chars_list),
        "edges": edges_str,
        "rgb_b64": base64.b64encode(bytes(rgb_bytes)).decode("ascii"),
    }

    raw_json = json.dumps(payload_dict, separators=(",", ":")).encode("utf-8")
    compressed = zlib.compress(raw_json, level=6)
    return cols, rows, compressed