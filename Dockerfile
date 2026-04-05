# ─────────────────────────────────────────────────────────────────────────────
# VentureGuide Production Dockerfile
# Multi-stage: builder → runner
# Final image is ~180MB (node:20-alpine + compiled dist)
# ─────────────────────────────────────────────────────────────────────────────

# ── Stage 1: Build ────────────────────────────────────────────────────────────
FROM node:20-alpine@sha256:f598378b5240225e6beab68fa9f356db1fb8efe55173e6d4d8153113bb8f333c AS builder

WORKDIR /app

# Install deps first (layer-cached unless package.json changes)
COPY package*.json ./
RUN npm ci --prefer-offline

# Copy source
COPY . .

# Build (outputs dist/index.cjs + client bundle)
RUN npm run build

# ── Stage 2: Runtime ──────────────────────────────────────────────────────────
FROM node:20-alpine@sha256:f598378b5240225e6beab68fa9f356db1fb8efe55173e6d4d8153113bb8f333c AS runner

# Non-root user (SOC 2)
RUN addgroup --system --gid 1001 nodejs \
 && adduser  --system --uid 1001 appuser

WORKDIR /app

# Copy only production artifacts
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package*.json ./

# Install production deps only
RUN npm ci --omit=dev --prefer-offline

USER appuser

EXPOSE 5000

ENV NODE_ENV=production

CMD ["node", "dist/index.cjs"]
