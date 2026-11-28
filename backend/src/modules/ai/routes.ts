import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { localeSchema } from '@nammavoice/validation'
import type { AppConfig } from '../../config/env.js'
import { AppError } from '../../utils/errors.js'
import { extractWithOptionalAi } from './extractor.js'

const extractRequestSchema = z.object({
  text: z.string().trim().min(1).max(2000),
  locale: localeSchema.default('en-IN'),
})

export function registerAiRoutes(app: FastifyInstance, config: AppConfig) {
  app.post(
    '/api/v1/ai/extract',
    {
      config: {
        rateLimit: {
          max: config.nodeEnv === 'test' ? 200 : 30,
          timeWindow: '1 minute',
        },
      },
    },
    async (request) => {
      const parsed = extractRequestSchema.safeParse(request.body)
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Invalid extraction request.',
          parsed.error.flatten(),
        )
      }
      const extracted = await extractWithOptionalAi(
        parsed.data.text,
        parsed.data.locale,
        config,
      )
      return { extracted }
    },
  )
}
