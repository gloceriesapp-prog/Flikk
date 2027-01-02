"""Compare rembg models and options on local photos. Uploads nothing.

    ../../.venv-images/bin/python compare.py PHOTOS_DIR OUT_DIR [--models a,b]

Each model and option set runs in its own process, so peak memory is its own.
Writes OUT_DIR/<variant>/<photo>.png and OUT_DIR/report.csv. A model that is
not in ~/.u2net yet is downloaded by rembg on first use.
"""
import argparse, csv, json, resource, subprocess, sys, time
from pathlib import Path

MODELS = ["isnet-general-use", "birefnet-general"]
# Names are rembg 2.0.87's; the HTTP server calls these a, ppm and dc.
OPTIONS = {
    "plain": {},
    "matting": {"alpha_matting": True},
    "postmask": {"post_process_mask": True},
    "matting-postmask": {"alpha_matting": True, "post_process_mask": True},
    "decontaminate": {"decontaminate": True},
}
TYPES = {".jpg", ".jpeg", ".png", ".webp"}


def photos(folder: Path):
    return sorted(p for p in folder.iterdir() if p.suffix.lower() in TYPES)


def run_one(source: Path, out: Path, model: str, option: str) -> None:
    from PIL import Image, ImageOps
    from rembg import new_session, remove

    target = out / f"{model}__{option}"
    target.mkdir(parents=True, exist_ok=True)
    start = time.perf_counter()
    session = new_session(model)
    load = time.perf_counter() - start
    times = []
    for path in photos(source):
        image = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
        start = time.perf_counter()
        remove(image, session=session, **OPTIONS[option]).save(target / f"{path.stem}.png")
        times.append(time.perf_counter() - start)
    peak = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    peak_mb = peak / (1024 * 1024 if sys.platform == "darwin" else 1024)
    print(json.dumps({"model": model, "option": option, "load_s": round(load, 1),
                      "mean_s": round(sum(times) / len(times), 2), "max_s": round(max(times), 2),
                      "peak_mb": round(peak_mb)}))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("--models", default=",".join(MODELS))
    parser.add_argument("--one", nargs=2, help=argparse.SUPPRESS)
    args = parser.parse_args()
    if not photos(args.source):
        sys.exit(f"no photos in {args.source}")
    if args.one:
        run_one(args.source, args.out, *args.one)
        return
    rows = []
    for model in args.models.split(","):
        if model not in MODELS:
            sys.exit(f"model not allowed: {model}")
        for option in OPTIONS:
            done = subprocess.run([sys.executable, __file__, str(args.source), str(args.out), "--one", model, option],
                                  capture_output=True, text=True)
            if done.returncode:
                print(f"{model} {option} failed: {done.stderr.strip().splitlines()[-1:]}", file=sys.stderr)
                continue
            rows.append(json.loads(done.stdout.strip().splitlines()[-1]))
            print(rows[-1])
    if rows:
        with open(args.out / "report.csv", "w", newline="") as handle:
            writer = csv.DictWriter(handle, fieldnames=rows[0].keys())
            writer.writeheader()
            writer.writerows(rows)


if __name__ == "__main__":
    main()
