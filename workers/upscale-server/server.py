"""2x photo upscaling over HTTP (Real-ESRGAN weights). Internal only: no auth.

POST /upscale  body = JPEG, PNG or WebP bytes  ->  PNG at twice the size
GET  /health
"""
import io
import os
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import numpy as np
import torch
from PIL import Image, ImageOps
from spandrel import ModelLoader

MODEL_PATH = os.environ.get("MODEL_PATH", "/models/model.pth")
MAX_BYTES = int(os.environ.get("MAX_BYTES", 6 * 1024 * 1024))
MAX_SIDE = int(os.environ.get("MAX_SIDE", 799))
FORMATS = {"JPEG", "PNG", "WEBP"}
Image.MAX_IMAGE_PIXELS = MAX_SIDE * MAX_SIDE * 4  # refuse decompression bombs early

torch.set_num_threads(int(os.environ.get("THREADS", os.cpu_count() or 1)))
model = ModelLoader().load_from_file(MODEL_PATH).eval()
busy = threading.Semaphore(1)  # one job at a time: each one fills the CPU


class Refused(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status


def upscale(data: bytes) -> bytes:
    try:
        source = Image.open(io.BytesIO(data))
        if source.format not in FORMATS or getattr(source, "n_frames", 1) > 1:
            raise Refused(415, "JPEG, PNG or WebP only")
        if max(source.size) > MAX_SIDE:
            raise Refused(413, "image too large to upscale")
        image = ImageOps.exif_transpose(source)
        has_alpha = image.mode in ("RGBA", "LA") or "transparency" in image.info
        image = image.convert("RGBA" if has_alpha else "RGB")
    except Refused:
        raise
    except Exception as error:
        raise Refused(400, "not an image") from error
    size = (image.width * 2, image.height * 2)
    pixels = torch.from_numpy(np.asarray(image.convert("RGB"), dtype=np.float32) / 255.0)
    with torch.inference_mode():
        output = model(pixels.permute(2, 0, 1).unsqueeze(0)).clamp(0, 1)
    result = Image.fromarray((output[0].permute(1, 2, 0).numpy() * 255.0 + 0.5).astype(np.uint8))
    if result.size != size:  # a 4x model: bring it down to 2x
        result = result.resize(size, Image.LANCZOS)
    if has_alpha:  # the model knows nothing about transparency: resize it plainly
        result.putalpha(image.getchannel("A").resize(size, Image.LANCZOS))
    out = io.BytesIO()
    result.save(out, "PNG")
    return out.getvalue()


class Handler(BaseHTTPRequestHandler):
    timeout = 30  # a slow or silent client cannot hold a thread for ever

    def reply(self, status: int, body: bytes, kind: str = "text/plain") -> None:
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        self.reply(200 if self.path == "/health" else 404, b"ok" if self.path == "/health" else b"not found")

    def do_POST(self) -> None:
        if self.path != "/upscale":
            return self.reply(404, b"not found")
        try:
            length = int(self.headers.get("Content-Length", ""))
        except ValueError:
            return self.reply(411, b"length required")
        if not 0 < length <= MAX_BYTES:
            return self.reply(413, b"body too large")
        data = self.rfile.read(length)
        if not busy.acquire(blocking=False):
            return self.reply(429, b"busy")
        try:
            self.reply(200, upscale(data), "image/png")
        except Refused as error:
            self.reply(error.status, str(error).encode())
        except Exception as error:  # never leak details or image data
            self.log_error("upscale failed: %s", type(error).__name__)
            self.reply(500, b"failed")
        finally:
            busy.release()


if __name__ == "__main__":
    host, port = os.environ.get("HOST", "127.0.0.1"), int(os.environ.get("PORT", 7080))
    server = ThreadingHTTPServer((host, port), Handler)
    print(f"Upscale server ready on http://{host}:{port} (Ctrl+C stops it)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("Stopped.")
