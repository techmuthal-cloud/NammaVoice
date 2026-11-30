import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import multipart from '@fastify/multipart'
import rateLimit from '@fastify/rate-limit'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import Fastify, { type FastifyInstance } from 'fastify'
import type { AppConfig } from './config/env.js'
import type { Database } from './database/client.js'
import { registerAdminRoutes } from './modules/admin/routes.js'
import { registerAiRoutes } from './modules/ai/routes.js'
import { registerAuthRoutes } from './modules/auth/routes.js'
import { registerCategoryRoutes } from './modules/categories/routes.js'
import { registerComplaintRoutes } from './modules/complaints/routes.js'
import { registerLocationRoutes } from './modules/locations/routes.js'
import { registerRoutingRoutes } from './modules/routing/routes.js'
import { registerSessionRoutes } from './modules/sessions/routes.js'
import { registerSpaStaticRoutes } from './modules/static/spa.js'
import { AppError } from './utils/errors.js'

export async function buildApp(
  db: Database,
  config: AppConfig,
): Promise<FastifyInstance> {
  const app = Fastify({
    trustProxy: config.trustProxy,
    logger:
      config.nodeEnv === 'test'
        ? false
        : {
            redact: [
              'req.headers.cookie',
              'req.headers["x-demo-admin-token"]',
              'req.headers["x-csrf-token"]',
              'req.body.password',
              'req.body.recoveryCode',
            ],
          },
    bodyLimit: 1024 * 1024,
  })

  const allowedOriginSet = new Set(config.allowedOrigins)

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        fontSrc: ["'self'", 'data:'],
        imgSrc: [
          "'self'",
          'data:',
          'blob:',
          'https://tile.openstreetmap.org',
          'https://*.tile.openstreetmap.org',
        ],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        connectSrc: [
          "'self'",
          'https://tile.openstreetmap.org',
          'https://*.tile.openstreetmap.org',
        ],
        childSrc: ["'self'", 'blob:'],
        workerSrc: ["'self'", 'blob:'],
      },
    },
  })

  await app.register(cors, {
    origin(origin, cb) {
      if (!origin || allowedOriginSet.has(origin)) {
        return cb(null, true)
      }
      return cb(null, false)
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
  })

  // Validate Origin header on browser-initiated API mutations (handles proxies
  // such as Render TLS termination and prevents cross-site state changes).
  app.addHook('onRequest', async (request) => {
    const pathnameOnly = request.url.split('?')[0] ?? '/'
    if (!pathnameOnly.startsWith('/api/')) return

    const method = request.method.toUpperCase()
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return

    const originHeader = request.headers.origin
    if (!originHeader) return

    let normalizedOrigin: string
    try {
      normalizedOrigin = new URL(originHeader).origin
    } catch {
      throw new AppError(403, 'ORIGIN_FORBIDDEN', 'Invalid request origin.')
    }

    const hostHeader = request.headers.host
    const selfOrigin = hostHeader ? `${request.protocol}://${hostHeader}` : null

    if (
      !allowedOriginSet.has(normalizedOrigin) &&
      normalizedOrigin !== selfOrigin
    ) {
      throw new AppError(
        403,
        'ORIGIN_FORBIDDEN',
        'Cross-origin state-changing request rejected.',
      )
    }
  })

  await app.register(cookie)

  await app.register(multipart, {
    limits: {
      fileSize: 5 * 1024 * 1024 + 1024,
      files: 1,
    },
  })

  await app.register(rateLimit, {
    max: config.nodeEnv === 'production' ? 120 : 1000,
    timeWindow: '1 minute',
  })

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'NammaVoice API',
        version: '0.1.0',
        description:
          'Multilingual voice-first civic assistance REST API (hackathon prototype).',
      },
    },
  })

  await app.register(swaggerUi, {
    routePrefix: '/api/v1/docs',
  })

  app.get('/api/v1/health', async () => ({
    status: 'ok',
    service: 'nammavoice-backend',
  }))

  app.get('/api/v1/ready', async (_request, reply) => {
    try {
      await db.query('SELECT 1')
      return { status: 'ready', database: 'connected' }
    } catch {
      return reply.status(503).send({
        error: {
          code: 'DATABASE_UNAVAILABLE',
          message: 'Database connection is not ready.',
        },
      })
    }
  })

  registerSessionRoutes(app, db, config)
  registerCategoryRoutes(app, db)
  registerComplaintRoutes(app, db, config)
  registerLocationRoutes(app, db, config)
  registerRoutingRoutes(app, db)
  registerAuthRoutes(app, db, config)
  registerAdminRoutes(app, db, config)
  registerAiRoutes(app, config)

  if (config.serveFrontend) {
    await registerSpaStaticRoutes(app, config)
  }

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
        },
      })
    }

    const fastifyErr = error as {
      statusCode?: number
      code?: string
      message?: string
    }
    if (
      typeof fastifyErr.statusCode === 'number' &&
      fastifyErr.statusCode >= 400 &&
      fastifyErr.statusCode < 500
    ) {
      return reply.status(fastifyErr.statusCode).send({
        error: {
          code:
            fastifyErr.statusCode === 429
              ? 'RATE_LIMITED'
              : (fastifyErr.code ?? 'BAD_REQUEST'),
          message: fastifyErr.message || 'Request could not be processed.',
        },
      })
    }

    request.log.error({ err: error }, 'Unhandled backend error')
    return reply.status(500).send({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected server error occurred.',
      },
    })
  })

  return app
}
