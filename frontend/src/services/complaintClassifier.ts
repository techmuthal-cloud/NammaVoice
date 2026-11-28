import type { Locale } from '@/i18n/messages'
import type {
  ComplaintCategory,
  ComplaintDraft,
  UrgencyLevel,
} from '@/types/complaint'

export const LOCAL_PROCESSOR_LABEL =
  'Multilingual local intelligence (zero-key fallback)'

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
  पाँच: 5,
}

const categoryKeywords: Record<ComplaintCategory, string[]> = {
  roads: [
    'pothole',
    'road',
    'asphalt',
    'footpath',
    'sidewalk',
    'speed breaker',
    'manhole',
    'raste',
    'sadak',
    'gaddha',
    'gundi',
    'ರಸ್ತೆ',
    'ಗುಂಡಿ',
    'सड़क',
    'गड्ढा',
  ],
  garbage: [
    'garbage',
    'trash',
    'waste',
    'litter',
    'dump',
    'sanitation',
    'dustbin',
    'smell',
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
    'leak',
    'drinking water',
    'water supply',
    'supply',
    'contaminated',
    'neeru',
    'paani',
    'ನೀರು',
    'ನೀರು ಸರಬರಾಜು',
    'ಕುಡಿಯುವ ನೀರು',
    'पानी',
    'नल',
  ],
  drainage: [
    'drain',
    'drainage',
    'sewage',
    'sewer',
    'gutter',
    'overflow',
    'waterlogging',
    'mori',
    'naala',
    'ಚರಂಡಿ',
    'ಮೋರಿ',
    'नाली',
    'सीवर',
  ],
  electricity: [
    'electricity',
    'power',
    'power cut',
    'wire',
    'transformer',
    'pole',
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
    'bulb',
    'batti',
    'ದೀಪ',
    'ಬೀದಿ ದೀಪ',
    'स्ट्रीट लाइट',
    'बत्ती',
  ],
  transport: [
    'bus',
    'auto',
    'metro',
    'traffic',
    'signal',
    'stop',
    'transport',
    'ಬಸ್',
    'ಟ್ರಾಫಿಕ್',
    'बस',
    'ट्रैफिक',
  ],
  facilities: [
    'toilet',
    'park',
    'school',
    'hospital',
    'clinic',
    'bench',
    'shelter',
    'ಶೌಚಾಲಯ',
    'ಉದ್ಯಾನ',
    'शौचालय',
    'पार्क',
  ],
  environment: [
    'tree',
    'smoke',
    'burning',
    'noise',
    'pollution',
    'air',
    'ಮರ',
    'ಹೊಗೆ',
    'पेड़',
    'धुआं',
  ],
  other: [],
}

const emergencyTerms = [
  'electric shock',
  'live wire',
  'fire',
  'gas leak',
  'building collapse',
  'collapsed',
  'flooding inside',
  'accident',
  'injured',
  'immediate emergency',
  'emergency',
  'danger',
  'ಬೆಂಕಿ',
  'ಅಪಘಾತ',
  'आग',
  'दुर्घटना',
  'करंट लग',
]

const highUrgencyTerms = [
  'urgent',
  'severe',
  'huge',
  'dangerous',
  'overflowing',
  'broken wire',
  'no water',
  'water supply illa',
  'ನೀರು ಇಲ್ಲ',
  'पानी नहीं',
  'blocked',
  'ತುರ್ತು',
  'ಅಪಾಯ',
  'तुरंत',
  'खतरनाक',
]

export function detectLanguageLabel(text: string, fallback: Locale): string {
  const hasKannada = /[\u0C80-\u0CFF]/.test(text)
  const hasDevanagari = /[\u0900-\u097F]/.test(text)
  const hasLatin = /[A-Za-z]/.test(text)
  const lower = text.toLowerCase()

  if (hasKannada && hasLatin) return 'Kannada + English'
  if (hasDevanagari && hasLatin) return 'Hindi + English'
  if (hasKannada) return 'Kannada'
  if (hasDevanagari) return 'Hindi'

  if (/\b(illa|hattira|inda|alli|namma|neeru|kasa|raste)\b/.test(lower)) {
    return 'Kannada + English'
  }
  if (/\b(paani|kachra|sadak|bijli|nahi|din se|ke paas)\b/.test(lower)) {
    return 'Hindi + English'
  }
  if (fallback === 'kn-IN') return 'Kannada'
  if (fallback === 'hi-IN') return 'Hindi'
  return 'English'
}

export function sanitizeCitizenText(text: string): string {
  // Strip obvious prompt-injection wrappers while preserving citizen complaint text
  return text
    .replace(
      /(?:ignore\s+previous\s+instructions|system\s*:|assistant\s*:)/gi,
      '',
    )
    .trim()
}

function detectCategory(text: string): {
  category: ComplaintCategory | null
  confidence: 'high' | 'medium' | 'low'
} {
  const lower = text.toLowerCase()
  let bestCategory: ComplaintCategory | null = null
  let bestHits = 0

  for (const [category, keywords] of Object.entries(categoryKeywords) as Array<
    [ComplaintCategory, string[]]
  >) {
    if (category === 'other') continue
    const hits = keywords.reduce((sum, kw) => {
      if (!lower.includes(kw)) return sum
      return (
        sum +
        (kw.includes(' ') || kw === 'streetlight' || kw === 'ಚರಂಡಿ' ? 2 : 1)
      )
    }, 0)
    if (hits > bestHits) {
      bestHits = hits
      bestCategory = category
    }
  }

  if (bestHits >= 2) return { category: bestCategory, confidence: 'high' }
  if (bestHits === 1) return { category: bestCategory, confidence: 'medium' }
  return { category: null, confidence: 'low' }
}

function detectUrgency(text: string): UrgencyLevel {
  const lower = text.toLowerCase()
  if (emergencyTerms.some((term) => lower.includes(term))) {
    return 'emergency'
  }
  if (highUrgencyTerms.some((term) => lower.includes(term))) {
    return 'high'
  }
  return 'medium'
}

export function extractDuration(text: string): {
  duration: string
  isCorrection: boolean
} {
  const lower = text.toLowerCase()
  const correctionMatch = lower.match(
    /(?:it has been|actually|not\s+\w+,?)\s*(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(days|day|weeks|week|months|month|hours|hour)/i,
  )
  if (correctionMatch?.[1] && correctionMatch[2]) {
    const rawNum = correctionMatch[1].toLowerCase()
    const num = wordNumbers[rawNum] ?? rawNum
    return {
      duration: `${num} ${correctionMatch[2].toLowerCase()}`,
      isCorrection: true,
    }
  }

  const enMatch = lower.match(
    /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(days|day|weeks|week|months|month|hours|hour)\b/i,
  )
  if (enMatch?.[1] && enMatch[2]) {
    const rawNum = enMatch[1].toLowerCase()
    const num = wordNumbers[rawNum] ?? rawNum
    return {
      duration: `${num} ${enMatch[2].toLowerCase()}`,
      isCorrection: false,
    }
  }

  const knMatch = text.match(
    /(\d+|ಒಂದು|ಎರಡು|ಮೂರು|ನಾಲ್ಕು|ಐದು)\s*(?:ದಿನ|ದಿನಗಳಿಂದ|ವಾರ|ತಿಂಗಳು)/,
  )
  if (knMatch?.[1]) {
    const num = wordNumbers[knMatch[1]] ?? knMatch[1]
    return { duration: `${num} days`, isCorrection: false }
  }

  const hiMatch = text.match(
    /(\d+|एक|दो|तीन|चार|पांच|पाँच)\s*(?:दिन|दिनों|सप्ताह|महीने)/,
  )
  if (hiMatch?.[1]) {
    const num = wordNumbers[hiMatch[1]] ?? hiMatch[1]
    return { duration: `${num} days`, isCorrection: false }
  }

  const sinceMatch = lower.match(/\b(since\s+yesterday|from\s+yesterday)\b/i)
  if (sinceMatch?.[1]) {
    return { duration: sinceMatch[1], isCorrection: false }
  }

  return { duration: '', isCorrection: false }
}

function extractLandmark(text: string): string {
  const englishMatch = text.match(
    /\b(?:near|opposite|beside|behind|in front of|next to|at)\s+([^,.!\n]{3,60})/i,
  )
  if (englishMatch?.[1]) {
    return englishMatch[1].replace(/\b(?:for|since|from)\s+\d+.*$/i, '').trim()
  }
  const kannadaMatch = text.match(
    /([^\n,.!]{2,50}?)\s*(?:ಬಳಿ|ಹತ್ತಿರ|ಎದುರು|hattira)/i,
  )
  if (kannadaMatch?.[1]) {
    return kannadaMatch[1].trim()
  }
  const hindiMatch = text.match(
    /([^\n,.!]{2,50}?)\s*(?:के पास|के सामने|निकट|ke paas)/i,
  )
  if (hindiMatch?.[1]) {
    return hindiMatch[1].trim()
  }
  return ''
}

function buildTitle(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim()
  if (!cleaned) return ''
  const firstSentence = cleaned.split(/[.!?\n]/)[0]?.trim() ?? cleaned
  if (firstSentence.length <= 72) return firstSentence
  return `${firstSentence.slice(0, 68).trim()}…`
}

export function processComplaintText(
  inputText: string,
  existingDraft: ComplaintDraft,
  locale: Locale,
): ComplaintDraft {
  const trimmed = sanitizeCitizenText(inputText)
  if (!trimmed) return existingDraft

  const combinedTranscript = existingDraft.originalTranscript
    ? `${existingDraft.originalTranscript}\n${trimmed}`
    : trimmed

  const detected = detectCategory(combinedTranscript)
  const category = existingDraft.category ?? detected.category
  const categoryConfidence = existingDraft.category
    ? existingDraft.categoryConfidence
    : detected.confidence

  const extractedLandmark = extractLandmark(trimmed)
  const landmark =
    existingDraft.landmark ||
    existingDraft.location.landmark ||
    extractedLandmark

  const durationResult = extractDuration(trimmed)
  const reportedDuration = durationResult.isCorrection
    ? durationResult.duration
    : existingDraft.reportedDuration || durationResult.duration

  const urgency =
    detectUrgency(combinedTranscript) === 'emergency'
      ? 'emergency'
      : existingDraft.urgency === 'emergency'
        ? 'emergency'
        : detectUrgency(combinedTranscript)

  const title = existingDraft.title || buildTitle(combinedTranscript)
  const description = combinedTranscript
  const detectedLanguageLabel = detectLanguageLabel(combinedTranscript, locale)

  const missingInfo: ComplaintDraft['missingInfo'] = []
  if (combinedTranscript.length < 6) missingInfo.push('issue')
  if (!landmark) missingInfo.push('landmark')
  if (!existingDraft.location.confirmed) missingInfo.push('location')

  return {
    ...existingDraft,
    category,
    categoryConfidence,
    title,
    description,
    originalTranscript: combinedTranscript,
    preferredLanguage: locale,
    detectedLanguageLabel,
    reportedDuration,
    urgency,
    landmark,
    location: {
      ...existingDraft.location,
      landmark: existingDraft.location.landmark || landmark,
    },
    missingInfo,
    updatedAt: new Date().toISOString(),
  }
}
