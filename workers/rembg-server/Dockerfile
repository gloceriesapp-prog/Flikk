# Background-removal HTTP server for the admin "Remove background" button
# (packages/server-media/removeBackground.cjs). Internal only: rembg has no
# auth. Same rembg version as workers/image-cutout.
FROM python:3.12-slim
ENV U2NET_HOME=/models PYTHONUNBUFFERED=1
RUN pip install --no-cache-dir "rembg[cpu,cli]==2.0.87"
# Bake models into the image so the first request is not a 170 MB download.
# PRELOAD_MODELS="isnet-general-use birefnet-general" to also ship BiRefNet
# (about 970 MB more on disk, about 3 GB more RAM while it runs).
ARG PRELOAD_MODELS="birefnet-general isnet-general-use"
RUN for model in $PRELOAD_MODELS; do rembg d "$model"; done
EXPOSE 7000
CMD ["sh", "-c", "rembg s --host 0.0.0.0 --port ${PORT:-7000}"]
