import io
from PIL import Image, UnidentifiedImageError
from django.conf import settings

# Decompression Bomb Protection (~25 Megapixels max)
Image.MAX_IMAGE_PIXELS = 25_000_000


class SecurityValidationError(Exception):
    def __init__(self, message: str, event_type: str):
        super().__init__(message)
        self.event_type = event_type


def validate_magic_bytes(header: bytes) -> bool:
    """Strictly verify real file signatures (JPEG, PNG, WebP)."""
    if header.startswith(b"\xff\xd8\xff"):  # JPEG
        return True
    if header.startswith(b"\x89PNG\r\n\x1a\n"):  # PNG
        return True
    if len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP":  # WebP
        return True
    return False


def sanitize_and_load_image(uploaded_file) -> Image.Image:
    """
    1. Checks file size cap.
    2. Reads file into RAM (BytesIO) — never writes raw upload to disk.
    3. Verifies magic bytes.
    4. Decodes and re-renders onto a fresh RGB canvas to strip 100% EXIF/GPS & polyglots.
    """
    if uploaded_file.size > settings.MAX_IMAGE_UPLOAD_BYTES:
        raise SecurityValidationError("File exceeds 5 MB limit.", "OVERSIZE_FILE")

    raw_bytes = uploaded_file.read()
    if len(raw_bytes) > settings.MAX_IMAGE_UPLOAD_BYTES:
        raise SecurityValidationError("File exceeds 5 MB limit.", "OVERSIZE_FILE")

    if not validate_magic_bytes(raw_bytes[:16]):
        raise SecurityValidationError(
            "Invalid image signature. Only real JPG, PNG, or WebP files are allowed.",
            "INVALID_MAGIC_BYTES",
        )

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img.verify()

        with Image.open(io.BytesIO(raw_bytes)) as img:
            # Handle transparent PNG/WebP by compositing onto dark background
            if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
                rgba = img.convert("RGBA")
                clean_canvas = Image.new("RGB", rgba.size, (10, 10, 10))
                clean_canvas.paste(rgba, mask=rgba.split()[3])
                return clean_canvas

            # Re-copy pixel buffer into brand new Image object (strips all EXIF/ICC/metadata)
            rgb_img = img.convert("RGB")
            clean_canvas = Image.new("RGB", rgb_img.size)
            clean_canvas.putdata(list(rgb_img.getdata()))
            return clean_canvas

    except Image.DecompressionBombError:
        raise SecurityValidationError("Image resolution is dangerously large.", "DECOMPRESSION_BOMB")
    except (UnidentifiedImageError, OSError, ValueError):
        raise SecurityValidationError("Corrupted or malicious image file.", "CORRUPT_IMAGE")