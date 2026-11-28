FROM node:22-alpine AS build
WORKDIR /app

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY frontend/package.json frontend/package.json
COPY backend/package.json backend/package.json
COPY packages/shared-types/package.json packages/shared-types/package.json
COPY packages/validation/package.json packages/validation/package.json

RUN corepack enable && corepack prepare pnpm@10.17.1 --activate && \
    pnpm install --frozen-lockfile --filter @nammavoice/frontend...

COPY packages/ packages/
COPY frontend/ frontend/

RUN pnpm --filter "./packages/*" build && \
    pnpm --filter @nammavoice/frontend build

FROM nginxinc/nginx-unprivileged:stable-alpine
COPY --chmod=644 frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist/ /usr/share/nginx/html/
EXPOSE 3000
