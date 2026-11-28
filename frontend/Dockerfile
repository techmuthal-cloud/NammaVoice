FROM node:22-alpine AS build
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY frontend/package.json frontend/package.json
COPY backend/package.json backend/package.json
COPY packages/shared-types/package.json packages/shared-types/package.json
COPY packages/validation/package.json packages/validation/package.json
# An optional CA can be mounted for registries behind a TLS-inspecting proxy.
RUN --mount=type=secret,id=npm_registry_ca \
    if [ -f /run/secrets/npm_registry_ca ]; then \
        export NODE_EXTRA_CA_CERTS=/run/secrets/npm_registry_ca; \
    fi && \
    npm install --global pnpm@10.17.1 && \
    pnpm install --frozen-lockfile
COPY frontend/ frontend/
RUN pnpm build

FROM nginxinc/nginx-unprivileged:stable-alpine
COPY --chmod=644 frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist/ /usr/share/nginx/html/
EXPOSE 3000
