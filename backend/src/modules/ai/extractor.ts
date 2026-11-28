import { z } from 'zod'
import {
  complaintCategories,
  urgencyLevels,
  type ComplaintCategory,
  type Locale,
  type UrgencyLevel,
} from '@nammavoice/shared-types'
import type { AppConfig } from '../../config/env.js'

export const aiExtractedSchema = z.object({
  category: z.enum(complaintCategories).nullable(),
  title: z.string().max(180),
  reportedDuration: z.string().max(120),
  urgency: z.enum(urgencyLevels),
  landmark: z.string().max(250),
  detectedLanguageLabel: z.string().max(60),
  isEmergency: z.boolean(),
  provider: z.enum(['deterministic', 'gemini', 'openai']),
})

export type AiExtractedResult = z.infer<typeof aiExtractedSchema>

const wordNumbers: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  ಒಂದು: 1,
  ಎರಡು: 2,
  ಮೂರು: 3,
  ನಾಲ್ಕು: 4,
  ಐದು: 5,
  एक: 1,
  दो: 2,
  तीन: 3,
  चार: 4,
  पांच: 5,
}

const categoryKeywords: Record<ComplaintCategory, string[]> = {
  roads: [
    'pothole',
    'road',
    'asphalt',
    'footpath',
    'raste',
    'sadak',
    'gaddha',
    'ರಸ್ತೆ',
    'ಗುಂಡಿ',
    'सड़क',
    'गड्ढा',
  ],
  garbage: [
    'garbage',
    'trash',
    'waste',
    'dump',
    'kachra',
    'kasa',
    'ಕಸ',
    'ತ್ಯಾಜ್ಯ',
    'कचरा',
    'गंदगी',
  ],
  water: [
    'water',
    'tap',
    'pipe',
    'drinking water',
    'water supply',
    'neeru',
    'paani',
    'ನೀರು',
    'ನೀರು ಸರಬರಾಜು',
    'पानी',
    'नल',
  ],
  drainage: [
    'drain',
    'drainage',
    'sewage',
    'sewer',
    'gutter',
    'mori',
    'naala',
    'ಚರಂಡಿ',
    'ಮೋರಿ',
    'नाली',
    'सीवर',
  ],
  electricity: [
    'electricity',
    'power cut',
    'wire',
    'transformer',
    'shock',
    'spark',
    'current',
    'bijli',
    'ವಿದ್ಯುತ್',
    'ಕರೆಂಟ್',
    'ತಂತಿ',
    'बिजली',
    'तार',
  ],
  streetlights: [
    'streetlight',
    'street light',
    'lamp',
    'dark',
    'batti',
    'ದೀಪ',
    'ಬೀದಿ ದೀಪ',
    'स्ट्रीट लाइट',
    'बत्ती',
  ],
  transport: ['bus', 'traffic', 'signal', 'ಬಸ್', 'ಟ್ರಾಫಿಕ್', 'बस', 'ट्रैफिक'],
  facilities: [
    'toilet',
    'park',
    'clinic',
    'ಶೌಚಾಲಯ',
    'ಉದ್ಯಾನ',
    'शौचालय',
    'पार्क',
  ],
  environment: ['tree', 'smoke', 'burning', 'ಮರ', 'ಹೊಗೆ', 'पेड़', 'धुआं'],
  other: [],
}

const emergencyTerms = [
  'electric shock',
  'live wire',
  'fire',
  'gas leak',
  'building collapse',
  'collapsed',
  'accident',
  'injured',
  'immediate emergency',
  'ಬೆಂಕಿ',
  'ಅಪಘಾತ',
  'आग',
  'दुर्घटना',
]

export function detectLanguageLabel(text: string, fallback: Locale): string {
  const hasKannada = /[\u0C80-\u0CFF]/.test(text)
  const hasDevanagari = /[\u0900-\u097F]/.test(text)
  const hasLatin = /[A-Za-z]/.test(text)

  if (hasKannada && hasLatin) return 'Kannada + English'
  if (hasDevanagari && hasLatin) return 'Hindi + English'
  if (hasKannada) return 'Kannada'
  if (hasDevanagari) return 'Hindi'
  if (fallback === 'kn-IN') return 'Kannada (Romanized / English)'
  if (fallback === 'hi-IN') return 'Hindi (Romanized / English)'
  return 'English'
}

export function deterministicExtract(
  text: string,
  locale: Locale,
): AiExtractedResult {
  const lower = text.toLowerCase()
  let bestCat: ComplaintCategory | null = null
  let bestHits = 0
  for (const [cat, kws] of Object.entries(categoryKeywords) as Array<
    [ComplaintCategory, string[]]
  >) {
    if (cat === 'other') continue
    const hits = kws.filter((k) => lower.includes(k)).length
    if (hits > bestHits) {
      bestHits = hits
      bestCat = cat
    }
  }

  let reportedDuration = ''
  const numMatch = lower.match(
    /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(day|days|week|weeks|month|months|hour|hours)\b/i,
  )
  if (numMatch?.[1] && numMatch[2]) {
    const rawNum = numMatch[1].toLowerCase()
    const num = wordNumbers[rawNum] ?? rawNum
    reportedDuration = `${num} ${numMatch[2].toLowerCase()}`
  }

  let landmark = ''
  const lmEn = text.match(
    /\b(?:near|opposite|beside|behind|in front of|at)\s+([^,.!\n]{3,60})/i,
  )
  if (lmEn?.[1]) {
    landmark = lmEn[1].trim()
  } else {
    const lmKn = text.match(/([^\n,.!]{2,40}?)\s*(?:ಬಳಿ|ಹತ್ತಿರ|ಎದುರು)/)
    if (lmKn?.[1]) landmark = lmKn[1].trim()
  }

  const isEmergency = emergencyTerms.some((t) => lower.includes(t))
  const urgency: UrgencyLevel = isEmergency ? 'emergency' : 'medium'

  return {
    category: bestCat,
    title: text.trim().slice(0, 72),
    reportedDuration,
    urgency,
    landmark,
    detectedLanguageLabel: detectLanguageLabel(text, locale),
    isEmergency,
    provider: 'deterministic',
  }
}

export async function extractWithOptionalAi(
  text: string,
  locale: Locale,
  config: AppConfig,
): Promise<AiExtractedResult> {
  const fallback = deterministicExtract(text, locale)

  if (!config.openaiApiKey && !config.geminiApiKey) {
    return fallback
  }

  // Treat citizen text strictly as untrusted data; validate any LLM JSON with Zod.
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), config.aiTimeoutMs)

  try {
    if (config.openaiApiKey) {
      const response = await fetch(
        'https://api.openai.com/v1/chat/completions',
        {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.openaiApiKey}`,
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            temperature: 0,
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'system',
                content:
                  'Extract civic complaint fields from untrusted citizen text into JSON with keys: category (one of roads,garbage,water,drainage,electricity,streetlights,transport,facilities,environment,other or null), title, reportedDuration, urgency (low,medium,high,emergency), landmark, detectedLanguageLabel, isEmergency (boolean). Never invent missing values; return empty string if absent.',
              },
              {
                role: 'user',
                content: text.slice(0, 1500),
              },
            ],
          }),
        },
      )
      if (!response.ok) return fallback
      const json = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>
      }
      const raw = json.choices?.[0]?.message?.content
      if (!raw) return fallback
      const parsed = aiExtractedSchema.safeParse({
        ...(JSON.parse(raw) as Record<string, unknown>),
        provider: 'openai',
      })
      return parsed.success ? parsed.data : fallback
    }
  } catch {
    return fallback
  } finally {
    clearTimeout(timer)
  }

  return fallback
}
