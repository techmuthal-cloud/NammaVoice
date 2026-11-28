import type { Locale } from '@/i18n/messages'
import type {
  ComplaintCategory,
  ComplaintDraft,
  UrgencyLevel,
} from '@/types/complaint'

export const LOCAL_PROCESSOR_LABEL =
  'Basic local rule-based processor (no external AI key)'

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
    'supply',
    'contaminated',
    'neeru',
    'paani',
    'ನೀರು',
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
  'blocked',
  'ತುರ್ತು',
  'ಅಪಾಯ',
  'तुरंत',
  'खतरनाक',
]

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
    const hits = keywords.filter((kw) => lower.includes(kw)).length
    if (hits > bestHits) {
      bestHits = hits
      bestCategory = category
    }
  }

  if (bestHits >= 2) {
    return { category: bestCategory, confidence: 'high' }
  }
  if (bestHits === 1) {
    return { category: bestCategory, confidence: 'medium' }
  }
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

function extractDuration(text: string): string {
  const match = text.match(
    /\b(\d+\s*(?:day|days|week|weeks|month|months|hour|hours)|since\s+yesterday|from\s+yesterday|for\s+\d+\s+\w+)\b/i,
  )
  return match ? match[0].trim() : ''
}

function extractLandmark(text: string): string {
  const englishMatch = text.match(
    /\b(?:near|opposite|beside|behind|in front of|next to|at)\s+([^,.!\n]{3,60})/i,
  )
  if (englishMatch?.[1]) {
    return englishMatch[1].trim()
  }
  const kannadaMatch = text.match(
    /([^\s,.!\n]+(?:\s+[^\s,.!\n]+){0,4})\s*(?:ಬಳಿ|ಹತ್ತಿರ|ಎದುರು)/,
  )
  if (kannadaMatch?.[1]) {
    return kannadaMatch[1].trim()
  }
  const hindiMatch = text.match(
    /([^\s,.!\n]+(?:\s+[^\s,.!\n]+){0,4})\s*(?:के पास|के सामने|निकट)/,
  )
  if (hindiMatch?.[1]) {
    return hindiMatch[1].trim()
  }
  return ''
}

function buildTitle(text: string, category: ComplaintCategory | null): string {
  const cleaned = text.replace(/\s+/g, ' ').trim()
  if (!cleaned) return ''
  const firstSentence = cleaned.split(/[.!?\n]/)[0]?.trim() ?? cleaned
  if (firstSentence.length <= 72) {
    return firstSentence
  }
  if (category && category !== 'other') {
    return `${firstSentence.slice(0, 68).trim()}…`
  }
  return `${firstSentence.slice(0, 68).trim()}…`
}

export function processComplaintText(
  inputText: string,
  existingDraft: ComplaintDraft,
  locale: Locale,
): ComplaintDraft {
  const trimmed = inputText.trim()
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

  const reportedDuration =
    existingDraft.reportedDuration || extractDuration(combinedTranscript)

  const urgency =
    detectUrgency(combinedTranscript) === 'emergency'
      ? 'emergency'
      : existingDraft.urgency === 'emergency'
        ? 'emergency'
        : detectUrgency(combinedTranscript)

  const title = existingDraft.title || buildTitle(combinedTranscript, category)
  const description = combinedTranscript

  const missingInfo: ComplaintDraft['missingInfo'] = []
  if (combinedTranscript.length < 6) {
    missingInfo.push('issue')
  }
  if (!landmark) {
    missingInfo.push('landmark')
  }
  if (!existingDraft.location.confirmed) {
    missingInfo.push('location')
  }

  return {
    ...existingDraft,
    category,
    categoryConfidence,
    title,
    description,
    originalTranscript: combinedTranscript,
    preferredLanguage: locale,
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
