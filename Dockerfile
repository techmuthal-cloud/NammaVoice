FROM node:22-alpine AS frontend-builder
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@10.17.1 --activate

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY frontend/package.json ./frontend/package.json
COPY backend/package.json ./backend/package.json
COPY packages/shared-types/package.json ./packages/shared-types/package.json
COPY packages/validation/package.json ./packages/validation/package.json

RUN pnpm install --frozen-lockfile --filter @nammavoice/frontend...

COPY packages ./packages
COPY frontend ./frontend

RUN pnpm --filter "./packages/*" build && \
    pnpm --filter @nammavoice/frontend build

FROM node:22-alpine AS backend-builder
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@10.17.1 --activate

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY backend/package.json ./backend/package.json
COPY packages/shared-types/package.json ./packages/shared-types/package.json
COPY packages/validation/package.json ./packages/validation/package.json
COPY frontend/package.json ./frontend/package.json

RUN pnpm install --frozen-lockfile --filter @nammavoice/backend...

COPY packages ./packages
COPY backend ./backend

RUN pnpm --filter "./packages/*" build && \
    pnpm --filter @nammavoice/backend build

FROM node:22-alpine AS runner
WORKDIR /app/backend

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3000
ENV SERVE_FRONTEND=true
ENV FRONTEND_DIST_DIR=/app/frontend/dist
ENV EVIDENCE_STORAGE=database
ENV TRUST_PROXY=true
ENV ENABLE_DEMO_ADMIN=false

COPY --from=backend-builder /app/node_modules /app/node_modules
COPY --from=backend-builder /app/backend/node_modules ./node_modules
COPY --from=backend-builder /app/packages /app/packages
COPY --from=backend-builder /app/backend/dist ./dist
COPY --from=backend-builder /app/backend/migrations ./migrations
COPY --from=backend-builder /app/backend/seeds ./seeds
COPY --from=backend-builder /app/backend/package.json ./package.json
COPY --from=frontend-builder /app/frontend/dist /app/frontend/dist

RUN mkdir -p /app/backend/data/evidence && \
    chown -R node:node /app/backend/data/evidence /app/frontend/dist

USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]
