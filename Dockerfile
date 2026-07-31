# VentureGuide production image
# Multi-stage build with compiled web, API, workers, migrations, and bootstrap tools.

FROM node:24-alpine AS builder

WORKDIR /app
COPY package*.json .npmrc ./
RUN npm ci --prefer-offline --ignore-scripts
COPY . .
RUN npm run build

FROM node:24-alpine AS runner

RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 appuser \
 && mkdir -p /app /tmp/ventureguide \
 && chown -R appuser:nodejs /app /tmp/ventureguide

WORKDIR /app
COPY --from=builder --chown=appuser:nodejs /app/dist ./dist
COPY --from=builder --chown=appuser:nodejs /app/package*.json /app/.npmrc ./
COPY --from=builder --chown=appuser:nodejs /app/migrations ./migrations
RUN npm ci --omit=dev --prefer-offline --ignore-scripts \
 && npm cache clean --force

USER appuser
EXPOSE 5000 9000 9001 9002 9003
ENV NODE_ENV=production \
    HOME=/tmp/ventureguide \
    TMPDIR=/tmp/ventureguide

CMD ["node", "dist/index.cjs"]
