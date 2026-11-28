# Deployment

Local development uses Node 22 and pnpm with `pnpm install` and `pnpm --filter ./frontend dev`. Run the root typecheck, lint, formatting and build scripts before review. Compose builds the static frontend, serves it on port 3000 and uses no credential variables. Keep optional server settings in .env.example and outside the frontend bundle.

In Phase 8, configure GitHub Actions for frozen install, lint, typecheck, tests, build and a keyless Compose smoke check. Publish the repository only after approval. Optional live hosting must preserve a working keyless demo path and protect optional integration secrets.

## Builds behind a TLS-inspecting proxy

If the npm registry requires a trusted proxy CA, supply the CA as a Compose build secret named `npm_registry_ca` in a local override. Set its `file` to the proxy's trusted PEM certificate. The build uses it only while downloading packages, and the runtime image needs no certificate override.
