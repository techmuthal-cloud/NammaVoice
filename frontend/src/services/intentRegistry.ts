import type { Locale } from '@/i18n/messages'

export type VoiceActionIntent =
  | { type: 'use_current_location' }
  | { type: 'search_landmark'; query: string }
  | { type: 'confirm_location' }
  | { type: 'enter_address_manually' }
  | { type: 'which_department' }
  | { type: 'open_portal' }
  | { type: 'change_location' }
  | { type: 'read_summary' }
  | { type: 'confirm_complaint' }
  | { type: 'show_complaints' }
  | { type: 'check_status' }
  | { type: 'change_language'; locale: Locale }
  | { type: 'stop_speaking' }
  | { type: 'cancel_report' }
  | { type: 'switch_to_text' }
  | { type: 'complaint_input'; text: string }

const confirmationPatterns: RegExp[] = [
  /\b(?:register my complaint|submit my complaint|submit complaint|confirm my complaint)\b/i,
  /ನನ್ನ ದೂರು ದಾಖಲಿಸಿ/u,
  /ದೂರು ದಾಖಲಿಸಿ/u,
  /ದೂರು ಸಲ್ಲಿಸಿ/u,
  /ದೂರು ದೃಢೀಕರಿಸಿ/u,
  /मेरी शिकायत दर्ज करें/u,
  /शिकायत दर्ज करें/u,
]

export function splitComplaintAndConfirmation(rawText: string): {
  complaintText: string
  hasConfirmation: boolean
} {
  let remaining = rawText.trim()
  let hasConfirmation = false

  for (const pattern of confirmationPatterns) {
    if (pattern.test(remaining)) {
      hasConfirmation = true
      remaining = remaining.replace(
        new RegExp(
          pattern.source,
          pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`,
        ),
        ' ',
      )
    }
  }

  const cleaned = remaining
    .replace(/^[.,;:\s-]+|[.,;:\s-]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return {
    complaintText: cleaned,
    hasConfirmation,
  }
}

/**
 * Controlled intent registry mapping explicit voice/text commands to safe
 * application actions. Never permits arbitrary navigation, URLs, or DB execution.
 */
export function resolveVoiceIntent(rawText: string): VoiceActionIntent {
  const text = rawText.trim()
  const lower = text.toLowerCase()

  if (
    /\b(stop speaking|be quiet|stop talking|ಮಾತು ನಿಲ್ಲಿಸಿ|चुप रहो)\b/i.test(
      lower,
    )
  ) {
    return { type: 'stop_speaking' }
  }
  if (
    /\b(speak in kannada|switch to kannada|ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ)\b/i.test(lower)
  ) {
    return { type: 'change_language', locale: 'kn-IN' }
  }
  if (/\b(speak in hindi|switch to hindi|हिन्दी में बोलें)\b/i.test(lower)) {
    return { type: 'change_language', locale: 'hi-IN' }
  }
  if (/\b(speak in english|switch to english)\b/i.test(lower)) {
    return { type: 'change_language', locale: 'en-IN' }
  }
  if (
    /\b(use my current location|use current location|detect gps|ನನ್ನ ಪ್ರಸ್ತುತ ಸ್ಥಳ)\b/i.test(
      lower,
    )
  ) {
    return { type: 'use_current_location' }
  }
  if (
    /\b(confirm this location|confirm location|ಸ್ಥಳ ದೃಢೀಕರಿಸಿ)\b/i.test(lower)
  ) {
    return { type: 'confirm_location' }
  }
  if (
    /\b(enter the address manually|enter address manually|manual location)\b/i.test(
      lower,
    )
  ) {
    return { type: 'enter_address_manually' }
  }
  if (
    /\b(which department handles this issue|which department|which authority)\b/i.test(
      lower,
    )
  ) {
    return { type: 'which_department' }
  }
  if (
    /\b(open the official complaint portal|open official portal|open portal)\b/i.test(
      lower,
    )
  ) {
    return { type: 'open_portal' }
  }
  const searchMatch = text.match(
    /^(?:search for a landmark|search landmark|search)\s+(.+)$/i,
  )
  if (searchMatch?.[1]) {
    return { type: 'search_landmark', query: searchMatch[1].trim() }
  }
  if (
    /\b(change the location|edit location|change location|ಸ್ಥಳ ಬದಲಿಸಿ)\b/i.test(
      lower,
    )
  ) {
    return { type: 'change_location' }
  }
  if (/\b(read my complaint|read summary|ಸಾರಾಂಶ ಓದಿ)\b/i.test(lower)) {
    return { type: 'read_summary' }
  }
  const { complaintText, hasConfirmation } = splitComplaintAndConfirmation(text)
  if (hasConfirmation && !complaintText) {
    return { type: 'confirm_complaint' }
  }
  if (
    /\b(what happened to my complaint|check complaint status|ನನ್ನ ದೂರಿನ ಸ್ಥಿತಿ)\b/i.test(
      lower,
    )
  ) {
    return { type: 'check_status' }
  }
  if (
    /\b(show my complaints|open complaints|ನನ್ನ ದೂರುಗಳನ್ನು ತೋರಿಸಿ)\b/i.test(
      lower,
    )
  ) {
    return { type: 'show_complaints' }
  }
  if (/\b(cancel this report|cancel report|ದೂರು ರದ್ದುಮಾಡಿ)\b/i.test(lower)) {
    return { type: 'cancel_report' }
  }
  if (/\b(switch to text|type instead|ಟೈಪ್ ಮಾಡಿ)\b/i.test(lower)) {
    return { type: 'switch_to_text' }
  }

  return { type: 'complaint_input', text }
}
