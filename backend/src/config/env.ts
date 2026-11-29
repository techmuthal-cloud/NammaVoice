import crypto from 'node:crypto'
import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z
    .string()
    .default('postgresql://nammavoice:nammavoice@postgres:5432/nammavoice'),
  SESSION_SECRET: z.string().min(16).optional(),
  CORS_ORIGIN: z
    .string()
    .default('http://localhost:3000,http://localhost:3001'),
  UPLOAD_DIR: z.string().default('./data/evidence'),
  ENABLE_DEMO_ADMIN: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  DEMO_ADMIN_TOKEN: z.string().min(16).optional(),
  GEMINI_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  AI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(15000).default(6000),
})

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production'
  port: number
  host: string
  databaseUrl: string
  sessionSecret: string
  corsOrigin: string
  uploadDir: string
  enableDemoAdmin: boolean
  demoAdminToken?: string
  geminiApiKey?: string
  openaiApiKey?: string
  aiTimeoutMs: number
}

export function loadConfig(
  raw: Record<string, string | undefined> = process.env,
): AppConfig {
  const parsed = envSchema.parse(raw)
  const fallbackSecret = crypto
    .createHash('sha256')
    .update('nammavoice-local-ephemeral-session-key')
    .digest('hex')

  const demoAdminToken = parsed.DEMO_ADMIN_TOKEN?.trim() || undefined
  const enableDemoAdmin = parsed.ENABLE_DEMO_ADMIN && Boolean(demoAdminToken)

  return {
    nodeEnv: parsed.NODE_ENV,
    port: parsed.PORT,
    host: parsed.HOST,
    databaseUrl: parsed.DATABASE_URL,
    sessionSecret: parsed.SESSION_SECRET ?? fallbackSecret,
    corsOrigin: parsed.CORS_ORIGIN,
    uploadDir: parsed.UPLOAD_DIR,
    enableDemoAdmin,
    demoAdminToken,
    geminiApiKey: parsed.GEMINI_API_KEY?.trim() || undefined,
    openaiApiKey: parsed.OPENAI_API_KEY?.trim() || undefined,
    aiTimeoutMs: parsed.AI_TIMEOUT_MS,
  }
}
