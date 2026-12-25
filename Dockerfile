FROM node:24-slim AS build
RUN corepack enable
WORKDIR /app

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml tsconfig.base.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN pnpm install --frozen-lockfile

COPY backend backend
COPY frontend frontend
RUN pnpm build

FROM node:24-slim AS runtime
RUN corepack enable
WORKDIR /app
ENV NODE_ENV=production \
    PORT=8089 \
    DATA_DIR=/data \
    CSV_DIR=/data \
    PYTHON=/opt/scraper-venv/bin/python \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

# Python + Playwright/Chromium so the backend-triggered scrape job can run
# scripts/scrape-and-import.sh inside the container (see ScrapeService).
#
# Every network step below — apt, pip and the Chromium binary download — fails
# transiently in slow or flaky links (classically a pip ReadTimeoutError from
# files.pythonhosted.org). A one-shot RUN then aborts an expensive rebuild from
# scratch over a single dropped connection, so: apt gets Acquire::Retries, and
# the two pip/Playwright downloads are wrapped in a self-retrying shell.
ENV PLAYWRIGHT_DOWNLOAD_TIMEOUT=180

RUN set -e \
    && printf 'Acquire::Retries "5";\nAcquire::http::Timeout "120";\nAcquire::https::Timeout "120";\n' \
         > /etc/apt/apt.conf.d/99retries \
    && retry() { \
         n=1 \
         ; while true; do \
             if "$@"; then return 0; fi \
             ; echo "retry ($n/5): $* failed" >&2 \
             ; if [ "$n" -eq 5 ]; then return 1; fi \
             ; n=$((n + 1)) ; sleep 10 \
           ; done \
       } \
    && apt-get update \
    && apt-get install -y --no-install-recommends python3 python3-venv libatomic1 \
    && python3 -m venv /opt/scraper-venv \
    && retry /opt/scraper-venv/bin/pip install --no-cache-dir playwright \
    && retry /opt/scraper-venv/bin/playwright install --with-deps chromium \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

COPY scripts/scrape-and-import.sh \
     scripts/hobbyland_scraper.py \
     scripts/pbandai_scraper_v2.py \
     scripts/enrich_series.py \
     scripts/jev_series.py \
     scripts/deepseek_resolve.py \
     scripts/jan_lookup.py \
     scripts/

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY backend/package.json backend/
RUN pnpm --filter backend install --prod --frozen-lockfile

COPY --from=build /app/backend/dist backend/dist
COPY --from=build /app/backend/drizzle backend/drizzle
COPY --from=build /app/frontend/dist frontend/dist

RUN chmod +x scripts/scrape-and-import.sh

# HobbyDigi's Cloudflare challenge can only be solved in a headed browser; the
# container has no X server, so force the headless fallback (cached cards).
# Declared last so earlier layers keep their build cache.
ENV HD_HEADLESS=1

EXPOSE 8089
VOLUME ["/data"]
CMD ["node", "backend/dist/index.js"]
