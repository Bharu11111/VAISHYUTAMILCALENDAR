# Vaishyu Tamil Calendar — Self-Owned Thirukanitham Astrology Calculation Engine
# Runs 100% offline with bundled local NASA JPL DE440s ephemeris (zero external astrology APIs)
FROM python:3.12-slim AS runtime
WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PORT=8090
ENV EPHEMERIS_DIR=/app/data

RUN addgroup --system appgroup && adduser --system --ingroup appgroup appuser

COPY services/astrology-engine/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY services/astrology-engine/app ./app
COPY services/astrology-engine/data/de440s.bsp ./data/de440s.bsp

RUN chown -R appuser:appgroup /app
USER appuser

EXPOSE 8090
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8090"]
