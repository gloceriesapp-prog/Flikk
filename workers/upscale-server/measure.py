#!/usr/bin/env python3
"""Time, memory and quality of server.py on your own photos.

    python measure.py PHOTOS_DIR OUT_DIR MODEL.pth [MODEL2.pth ...]

Per model it starts server.py on 127.0.0.1, sends each photo, and writes
report.csv plus side-by-side sheets (plain resize | model). "psnr" halves the
photo, upscales it again and compares with the original: higher is closer, but
look at the sheets too. OUT_DIR must be outside the repo (it is public).
"""
import csv
import io
import math
import os
import subprocess
import sys
import threading
import time
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageOps

HERE = Path(__file__).resolve().parent
PORT = 7099
URL = f"http://127.0.0.1:{PORT}"


def png(image):
    out = io.BytesIO()
    image.save(out, "PNG")
    return out.getvalue()


def post(data):
    request = urllib.request.Request(f"{URL}/upscale", data=data, method="POST")
    with urllib.request.urlopen(request, timeout=600) as response:
        return Image.open(io.BytesIO(response.read())).convert("RGB")


def psnr(a, b):
    error = np.mean((np.asarray(a, np.float64) - np.asarray(b, np.float64)) ** 2)
    return 99.0 if error == 0 else 10 * math.log10(255 ** 2 / error)


class PeakMemory:
    def __init__(self, pid):
        self.pid, self.peak, self.done = pid, 0, False
        self.thread = threading.Thread(target=self.watch, daemon=True)
        self.thread.start()

    def watch(self):
        while not self.done:
            out = subprocess.run(["ps", "-o", "rss=", "-p", str(self.pid)], capture_output=True, text=True).stdout.strip()
            self.peak = max(self.peak, int(out or 0) / 1024)
            time.sleep(0.05)

    def stop(self):
        self.done = True
        self.thread.join()
        return self.peak


def main():
    if len(sys.argv) < 4:
        sys.exit(__doc__)
    photos, out = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
    if out.is_relative_to(HERE.parent.parent):
        sys.exit("OUT_DIR must be outside the repo.")
    out.mkdir(parents=True, exist_ok=True)
    files = sorted(p for p in photos.iterdir() if p.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp"))
    rows = []
    for model in map(Path, sys.argv[3:]):
        env = {**os.environ, "MODEL_PATH": str(model.resolve()), "PORT": str(PORT), "HOST": "127.0.0.1"}
        server = subprocess.Popen([sys.executable, "-I", str(HERE / "server.py")], env=env)
        try:
            for _ in range(600):
                try:
                    urllib.request.urlopen(f"{URL}/health", timeout=1)
                    break
                except OSError:
                    if server.poll() is not None:
                        sys.exit("server.py did not start")
                    time.sleep(0.1)
            for path in files:
                image = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
                if max(image.size) >= 800:
                    print(f"skip {path.name}: longer side is {max(image.size)} px")
                    continue
                memory = PeakMemory(server.pid)
                start = time.monotonic()
                result = post(png(image))
                seconds = time.monotonic() - start
                peak = memory.stop()
                image = image.crop((0, 0, image.width // 2 * 2, image.height // 2 * 2))
                small = image.resize((image.width // 2, image.height // 2), Image.LANCZOS)
                plain = psnr(small.resize(image.size, Image.LANCZOS), image)
                model_score = psnr(post(png(small)), image)
                rows.append([model.stem, path.name, f"{image.width}x{image.height}", f"{seconds:.2f}", f"{peak:.0f}", f"{plain:.2f}", f"{model_score:.2f}"])
                print(*rows[-1], sep="  ")
                # Sheet: the middle of the picture at 100%, plain resize beside the model.
                base = png(image)
                plain_2x = Image.open(io.BytesIO(base)).resize(result.size, Image.LANCZOS)
                w, h = min(500, result.width), min(500, result.height)
                box = ((result.width - w) // 2, (result.height - h) // 2, (result.width + w) // 2, (result.height + h) // 2)
                sheet = Image.new("RGB", (w * 2 + 10, h + 24), "white")
                sheet.paste(plain_2x.crop(box), (0, 24))
                sheet.paste(result.crop(box), (w + 10, 24))
                draw = ImageDraw.Draw(sheet)
                draw.text((6, 6), "plain resize", fill="black")
                draw.text((w + 16, 6), model.stem, fill="black")
                sheet.save(out / f"{model.stem}__{path.stem}.png")
        finally:
            server.terminate()
            server.wait()
    with open(out / "report.csv", "w", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(["model", "photo", "size", "seconds", "peak_mb", "psnr_plain", "psnr_model"])
        writer.writerows(rows)


if __name__ == "__main__":
    main()
