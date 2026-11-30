import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FastifyInstance } from 'fastify'
import type { AppConfig } from '../../config/env.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const MIME_TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

const ASSET_EXTENSION_RE =
  /\.(css|js|mjs|map|woff2?|png|jpe?g|webp|svg|ico|json|txt)$/i

export function resolveFrontendDistDir(config: AppConfig): string {
  return config.frontendDistDir
    ? path.resolve(config.frontendDistDir)
    : path.resolve(__dirname, '../../../frontend/dist')
}

/**
 * Serves the compiled Vite React bundle and client-side SPA routes from the
 * Fastify server when `SERVE_FRONTEND=true`, while keeping all `/api/*` misses
 * strictly JSON 404.
 */
export async function registerSpaStaticRoutes(
  app: FastifyInstance,
  config: AppConfig,
): Promise<void> {
  const distDir = resolveFrontendDistDir(config)
  const indexPath = path.join(distDir, 'index.html')

  try {
    const stat = await fs.stat(indexPath)
    if (!stat.isFile()) {
      throw new Error('index.html is not a regular file')
    }
  } catch (err) {
    app.log.warn(
      { err, distDir },
      'SERVE_FRONTEND=true but frontend dist/index.html was not found',
    )
  }

  app.setNotFoundHandler(async (request, reply) => {
    const pathnameOnly = (request.url.split('?')[0] ?? '/').trim()

    if (pathnameOnly === '/api' || pathnameOnly.startsWith('/api/')) {
      return reply.status(404).send({
        error: {
          code: 'NOT_FOUND',
          message: 'API endpoint not found.',
        },
      })
    }

    const method = request.method.toUpperCase()
    if (method !== 'GET' && method !== 'HEAD') {
      return reply.status(404).send({
        error: {
          code: 'NOT_FOUND',
          message: 'Resource not found.',
        },
      })
    }

    let decodedPath: string
    try {
      decodedPath = decodeURIComponent(pathnameOnly)
    } catch {
      return reply.status(400).send({
        error: {
          code: 'INVALID_PATH',
          message: 'Malformed request path.',
        },
      })
    }

    const relativePath = decodedPath.replace(/^\/+/, '')
    const candidatePath = path.resolve(distDir, relativePath || 'index.html')
    const safePrefix = distDir.endsWith(path.sep)
      ? distDir
      : `${distDir}${path.sep}`

    if (candidatePath !== distDir && !candidatePath.startsWith(safePrefix)) {
      return reply.status(403).send({
        error: {
          code: 'FORBIDDEN',
          message: 'Invalid asset path.',
        },
      })
    }

    try {
      const stat = await fs.stat(candidatePath)
      if (stat.isFile()) {
        const ext = path.extname(candidatePath).toLowerCase()
        const mime = MIME_TYPES[ext] ?? 'application/octet-stream'
        const isImmutableAsset =
          relativePath.startsWith('assets/') && ext !== '.html'
        reply.header(
          'Cache-Control',
          isImmutableAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
        )
        reply.type(mime)
        if (method === 'HEAD') {
          return reply.status(200).send()
        }
        return reply.status(200).send(await fs.readFile(candidatePath))
      }
    } catch {
      // fall through to asset 404 or SPA index.html
    }

    if (
      relativePath.startsWith('assets/') ||
      ASSET_EXTENSION_RE.test(relativePath)
    ) {
      return reply.status(404).send({
        error: {
          code: 'ASSET_NOT_FOUND',
          message: 'Static asset not found.',
        },
      })
    }

    try {
      const html = await fs.readFile(indexPath)
      reply.header('Cache-Control', 'no-cache')
      reply.type('text/html; charset=utf-8')
      if (method === 'HEAD') {
        return reply.status(200).send()
      }
      return reply.status(200).send(html)
    } catch {
      return reply.status(503).send({
        error: {
          code: 'FRONTEND_UNAVAILABLE',
          message: 'Compiled frontend assets are not available.',
        },
      })
    }
  })
}
