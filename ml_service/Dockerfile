FROM python:3.15-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PORT=8000 \
    UVICORN_WORKERS=1

WORKDIR /app

RUN addgroup --system ventureguide \
    && adduser --system --ingroup ventureguide --uid 10001 ventureguide \
    && mkdir -p /app/model-artifacts /tmp/ventureguide-ml \
    && chown -R ventureguide:ventureguide /app /tmp/ventureguide-ml

COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir --requirement /app/requirements.txt

COPY main.py model_runtime.py feature_schema.json model_registry.json /app/

USER ventureguide
EXPOSE 8000

HEALTHCHECK --interval=20s --timeout=5s --start-period=10s --retries=3 \
  CMD python -c "import os,urllib.request; urllib.request.urlopen('http://127.0.0.1:%s/health' % os.environ.get('PORT','8000'), timeout=3)" || exit 1

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT} --workers 1"]
