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
  DATABASE_SSL: z.enum(['auto', 'true', 'false']).default('auto'),
  DATABASE_SSL_REJECT_UNAUTHORIZED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  SESSION_SECRET: z.string().min(16).optional(),
  CORS_ORIGIN: z
    .string()
    .default('http://localhost:3000,http://localhost:3001'),
  PUBLIC_ORIGIN: z.string().optional(),
  RENDER_EXTERNAL_URL: z.string().optional(),
  APP_URL: z.string().optional(),
  SITE_URL: z.string().optional(),
  TRUST_PROXY: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  COOKIE_SECURE: z.enum(['auto', 'true', 'false']).default('auto'),
  SERVE_FRONTEND: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  FRONTEND_DIST_DIR: z.string().optional(),
  EVIDENCE_STORAGE: z.enum(['database', 'filesystem']).default('database'),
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
  databaseSsl: 'auto' | 'true' | 'false'
  databaseSslRejectUnauthorized: boolean
  sessionSecret: string
  usesDefaultSessionSecret: boolean
  corsOrigin: string
  publicOrigin?: string
  renderExternalUrl?: string
  allowedOrigins: string[]
  trustProxy: boolean
  cookieSecure: 'auto' | 'true' | 'false'
  serveFrontend: boolean
  frontendDistDir?: string
  evidenceStorage: 'database' | 'filesystem'
  uploadDir: string
  enableDemoAdmin: boolean
  demoAdminToken?: string
  geminiApiKey?: string
  openaiApiKey?: string
  aiTimeoutMs: number
}

export function resolveAllowedOrigins(
  sources: Array<string | undefined>,
): string[] {
  const seen = new Set<string>()
  for (const rawSource of sources) {
    if (!rawSource) continue
    for (const part of rawSource.split(',')) {
      const trimmed = part.trim()
      if (!trimmed) continue
      try {
        seen.add(new URL(trimmed).origin)
      } catch {
        // ignore invalid origin strings cleanly
      }
    }
  }
  return Array.from(seen)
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
  const publicOrigin = parsed.PUBLIC_ORIGIN?.trim() || undefined
  const renderExternalUrl = parsed.RENDER_EXTERNAL_URL?.trim() || undefined

  return {
    nodeEnv: parsed.NODE_ENV,
    port: parsed.PORT,
    host: parsed.HOST,
    databaseUrl: parsed.DATABASE_URL,
    databaseSsl: parsed.DATABASE_SSL,
    databaseSslRejectUnauthorized: parsed.DATABASE_SSL_REJECT_UNAUTHORIZED,
    sessionSecret: parsed.SESSION_SECRET ?? fallbackSecret,
    usesDefaultSessionSecret: !parsed.SESSION_SECRET,
    corsOrigin: parsed.CORS_ORIGIN,
    publicOrigin,
    renderExternalUrl,
    allowedOrigins: resolveAllowedOrigins([
      parsed.CORS_ORIGIN,
      publicOrigin,
      renderExternalUrl,
      parsed.APP_URL,
      parsed.SITE_URL,
    ]),
    trustProxy: parsed.TRUST_PROXY,
    cookieSecure: parsed.COOKIE_SECURE,
    serveFrontend: parsed.SERVE_FRONTEND,
    frontendDistDir: parsed.FRONTEND_DIST_DIR?.trim() || undefined,
    evidenceStorage: parsed.EVIDENCE_STORAGE,
    uploadDir: parsed.UPLOAD_DIR,
    enableDemoAdmin,
    demoAdminToken,
    geminiApiKey: parsed.GEMINI_API_KEY?.trim() || undefined,
    openaiApiKey: parsed.OPENAI_API_KEY?.trim() || undefined,
    aiTimeoutMs: parsed.AI_TIMEOUT_MS,
  }
}
