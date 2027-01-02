# Upscale server

Optional 2x "Improve quality" for product photos under 800 px on the longer
side. The backend and admin call `POST $UPSCALE_URL/upscale` with the photo
bytes (`packages/server-media/upscaleImage.cjs`). Unset `UPSCALE_URL`, a 25 s
timeout or any error keeps the original photo; an upload never fails for this.

**Status:** not deployed. Run directly on an Apple-silicon Mac; the Docker image
has not been built. Not yet measured on real product photos.

## Measured (2026-12-30, Mac CPU, repo illustrations as stand-ins)

| Model | Input | Time | Peak memory |
|---|---|---|---|
| general-x4v3 | 400x224 to 798x450 | 1-9 s | 0.6-1.5 GB |
| x2plus | 400x224 to 798x450 | 12-99 s | 1.5-3.7 GB |

x2plus is over the 25 s client timeout on the larger inputs, so it is not usable
on CPU. Edges from general-x4v3 look sharper than a plain resize; its PSNR
against the original was not better. Measure your own photos (OUT_DIR outside
the repo):

    python measure.py PHOTOS_DIR OUT_DIR realesr-general-x4v3.pth

## Limits

One job at a time (others get 429), body 6 MB (`MAX_BYTES`), longer side 799 px
(`MAX_SIDE`), JPEG/PNG/WebP, single frame. No authentication: keep it on a
private network or on 127.0.0.1, never on a public address.

## Model and licence

Default: `realesr-general-x4v3` (4x, scaled down to 2x), the small model.
`--build-arg MODEL_URL=…/v0.2.1/RealESRGAN_x2plus.pth` uses the larger true 2x
model. Real-ESRGAN's code is BSD-3-Clause; **no separate licence for the weights
was found** (checked 2026-12-30). Loaded with `spandrel`, because the original
`realesrgan`/`basicsr` packages have had no release since 2022.

## Run

    docker build -t upscale-server workers/upscale-server
    docker run --rm -p 127.0.0.1:7080:7080 upscale-server
    UPSCALE_URL=http://127.0.0.1:7080     # backend and admin environment

An admin hosted on Vercel cannot reach a private server.

## Without Docker (Mac)

Python 3.12, from the repo root; keep the environment and model outside the repo:

    python3.12 -m venv ../.upscale/venv
    ../.upscale/venv/bin/pip install torch==2.16.0 torchvision==0.29.2 -r workers/upscale-server/requirements.txt
    # put the model (MODEL_URL in the Dockerfile, check its SHA-256) in ../.upscale/models
    MODEL_PATH=../.upscale/models/realesr-general-x4v3.pth ../.upscale/venv/bin/python -I workers/upscale-server/server.py

It listens on 127.0.0.1:7080.
