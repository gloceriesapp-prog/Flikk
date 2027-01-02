# 2x "Improve quality" server (server.py). Internal only: it has no auth.
FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 HOST=0.0.0.0 PORT=7080 MODEL_PATH=/models/model.pth
RUN pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch==2.16.0 torchvision==0.29.2
COPY requirements.txt /app/
RUN pip install --no-cache-dir -r /app/requirements.txt
# The model is baked in. The build fails unless the checksum matches; change both
# arguments together.
ARG MODEL_URL=https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesr-general-x4v3.pth
ARG MODEL_SHA256=8dc7edb9ac80ccdc30c3a5dca6616509367f05fbc184ad95b731f05bece96292
ADD ${MODEL_URL} /models/model.pth
RUN echo "$MODEL_SHA256  /models/model.pth" | sha256sum -c -
COPY server.py /app/
RUN useradd --system app && chmod 644 /models/model.pth
USER app
EXPOSE 7080
CMD ["python", "/app/server.py"]
