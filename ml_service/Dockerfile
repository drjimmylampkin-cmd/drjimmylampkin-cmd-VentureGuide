FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8000

WORKDIR /app

RUN addgroup --system ventureguide \
    && adduser --system --ingroup ventureguide --uid 10001 ventureguide

COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir --requirement /app/requirements.txt

COPY main.py feature_schema.json model_registry.json /app/
RUN mkdir -p /var/lib/ventureguide-ml \
    && chown -R ventureguide:ventureguide /app /var/lib/ventureguide-ml

USER ventureguide

ENV PREDICTION_AUDIT_PATH=/var/lib/ventureguide-ml/predictions.jsonl \
    PREDICTION_FEEDBACK_PATH=/var/lib/ventureguide-ml/feedback.jsonl

EXPOSE 8000

HEALTHCHECK --interval=20s --timeout=5s --start-period=10s --retries=3 \
  CMD python -c "import os,urllib.request; urllib.request.urlopen('http://127.0.0.1:%s/health' % os.environ.get('PORT','8000'), timeout=3)" || exit 1

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT} --workers ${UVICORN_WORKERS:-2}"]
