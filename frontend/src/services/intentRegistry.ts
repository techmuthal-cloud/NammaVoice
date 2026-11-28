import type { Locale } from '@/i18n/messages'

export type VoiceActionIntent =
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

/**
 * Controlled intent registry mapping explicit voice/text commands to safe
 * application actions. Never permits arbitrary navigation or DB execution.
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
    /\b(change the location|edit location|change location|ಸ್ಥಳ ಬದಲಿಸಿ)\b/i.test(
      lower,
    )
  ) {
    return { type: 'change_location' }
  }
  if (/\b(read my complaint|read summary|ಸಾರಾಂಶ ಓದಿ)\b/i.test(lower)) {
    return { type: 'read_summary' }
  }
  if (
    /\b(confirm my complaint|submit my complaint|ದೂರು ದೃಢೀಕರಿಸಿ)\b/i.test(lower)
  ) {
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
