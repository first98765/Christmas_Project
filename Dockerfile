FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONPATH=/app

WORKDIR /app

COPY requirements.txt .
COPY requirements-camera.txt .
RUN pip install --no-cache-dir -r requirements.txt
ARG INSTALL_CAMERA=0
RUN if [ "$INSTALL_CAMERA" = "1" ]; then \
      apt-get update \
      && apt-get install -y --no-install-recommends libglib2.0-0 \
      && pip install --no-cache-dir -r requirements-camera.txt \
      && rm -rf /var/lib/apt/lists/*; \
    fi

COPY backend ./backend
COPY frontend ./frontend
COPY scripts/test_camera.py ./scripts/test_camera.py
COPY data ./data

EXPOSE 5000

CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "1", "--threads", "8", "--timeout", "120", "backend.app:app"]
