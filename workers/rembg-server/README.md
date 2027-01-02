# rembg server

HTTP background removal (`rembg s`) for the admin **Remove background** button
and bulk action. The admin calls `POST $REMBG_URL/api/remove` with the photo
and `model` (from `REMBG_MODEL`, default `birefnet-general`, which needs about
4 GB of memory) and waits up to 3 minutes. Unset
`REMBG_URL`, a timeout or any error just keeps the original photo
(`packages/server-media/removeBackground.cjs`).

The queue worker in `workers/image-cutout` is separate and unchanged in how it
runs; both use rembg 2.0.87.

## Licences

rembg (MIT), `isnet-general-use` (Apache-2.0) and `birefnet-general` (MIT) are
fine for commercial use. Never add `bria-rmbg` (non-commercial) or
`@imgly/background-removal` (AGPL).

## Railway

1. New service → Deploy from repo → root directory `workers/rembg-server`
   (Railway picks up the Dockerfile).
2. Memory: **2 GB** for `isnet-general-use` (uses about 1–1.5 GB while
   working). For `birefnet-general`, build with
   `PRELOAD_MODELS="isnet-general-use birefnet-general"` and give it **4 GB**.
3. Networking: keep it **private** (no public domain). rembg has no
   authentication, so a public URL lets anyone use the compute. Callers on
   Railway use `http://<service>.railway.internal:7000`.
4. On the caller (admin), set `REMBG_URL` to that address and, optionally,
   `REMBG_MODEL=birefnet-general` for better edges.

The admin currently runs on Vercel, which can't reach Railway's private
network. Until the admin moves next to it, either keep `REMBG_URL` unset (the
button reports that removal is not configured) or put the service behind an
access proxy (Cloudflare Access or an IP allowlist), not a bare public domain.

## Local (Mac)

No Docker needed: the cut-out worker's Python environment already has rembg.

    .venv-images/bin/pip install "rembg[cli]==2.0.87"          # once: the server extras
    .venv-images/bin/rembg s --host 127.0.0.1 --port 7070        # keep it running
    REMBG_URL=http://127.0.0.1:7070                              # in apps/admin/.env.local, then restart the admin

Use 7070, not 7000: macOS AirPlay Receiver listens on 7000 and answers 403.
`127.0.0.1` keeps it private to this Mac. The first request loads the model
(about 5 s); later ones take a few seconds each.

With Docker instead:

    docker build -t rembg-server workers/rembg-server
    docker run --rm -p 127.0.0.1:7070:7000 rembg-server
