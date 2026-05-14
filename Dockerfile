# ─────────────────────────────────────────────────────────────────────────────
# VentureGuide Production Dockerfile
# Multi-stage: builder → runner
# Final image is ~180MB (node:20-alpine + compiled dist)
# ─────────────────────────────────────────────────────────────────────────────

# ── Stage 1: Build ────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Install deps first (layer-cached unless package.json changes)
COPY package*.json ./
RUN npm ci --prefer-offline

# Copy source
COPY . .

# Build (outputs dist/index.cjs + client bundle)
RUN npm run build

# ── Stage 2: Runtime ──────────────────────────────────────────────────────────
FROM node:20-alpine AS runner

# Non-root user (SOC 2)
RUN addgroup --system --gid 1001 nodejs \
 && adduser  --system --uid 1001 appuser

WORKDIR /app

# Copy only production artifacts
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package*.json ./
# Drizzle migrations are applied at startup; the SQL files must be present
# in the runtime image since esbuild does not bundle them.
COPY --from=builder /app/migrations ./migrations

# Install production deps only
RUN npm ci --omit=dev --prefer-offline

USER appuser

EXPOSE 5000

ENV NODE_ENV=production

CMD ["node", "dist/index.cjs"]
