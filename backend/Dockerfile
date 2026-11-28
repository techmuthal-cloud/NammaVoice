FROM node:22-alpine AS builder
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

COPY --from=builder /app/node_modules /app/node_modules
COPY --from=builder /app/backend/node_modules ./node_modules
COPY --from=builder /app/packages /app/packages
COPY --from=builder /app/backend/dist ./dist
COPY --from=builder /app/backend/migrations ./migrations
COPY --from=builder /app/backend/seeds ./seeds
COPY --from=builder /app/backend/package.json ./package.json

RUN mkdir -p /app/backend/data/evidence && \
    chown -R node:node /app/backend/data/evidence

USER node
EXPOSE 4000
CMD ["node", "dist/server.js"]
