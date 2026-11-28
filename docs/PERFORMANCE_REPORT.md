# Phase 7 Performance & Bundle Report

## Production Build Measurements (`pnpm build`)

- `dist/index.html`: `0.48 kB` (gzip `0.30 kB`)
- Main CSS (`dist/assets/index-*.css`): `31.71 kB` (gzip `7.32 kB`)
- Main JS (`dist/assets/index-*.js`): `490.14 kB` (gzip `157.33 kB`)
- Lazy-loaded MapLibre chunk (`dist/assets/maplibre-gl-*.js`): `1,117.26 kB` (gzip `308.00 kB`) — loaded **only** when visiting `/report/location` or `/map`.
- Bundled local variable fonts (`Inter`, `Noto Sans Kannada`, `Noto Sans Devanagari`): served locally from `dist/assets/*.woff2` without external font CDNs.

## Runtime & Latency Notes

- Core Web Vitals (LCP/INP/CLS) under Lighthouse were not measured on a live production container in this session; bundle splitting keeps the initial citizen homepage under `165 kB` gzipped JS+CSS.
