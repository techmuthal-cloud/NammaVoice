import type { FastifyInstance } from 'fastify'
import type { AppConfig } from '../../config/env.js'
import type { Database } from '../../database/client.js'
import { createOrRestoreGuestSession } from '../../middleware/session.js'

export function registerSessionRoutes(
  app: FastifyInstance,
  db: Database,
  config: AppConfig,
) {
  app.post('/api/v1/session', async (request, reply) => {
    const session = await createOrRestoreGuestSession(
      request,
      reply,
      db,
      config,
    )
    return reply.status(200).send({
      sessionId: session.sessionId,
      expiresAt: session.expiresAt,
      identityType: 'anonymous_guest_session',
    })
  })
}
