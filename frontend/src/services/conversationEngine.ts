import type { Locale } from '@/i18n/messages'
import type { ComplaintCategory, ComplaintDraft } from '@/types/complaint'
import { extractDuration, processComplaintText } from './complaintClassifier'

export type ConversationStep =
  | 'ask_issue'
  | 'ask_clarification'
  | 'ask_landmark'
  | 'ready_for_location'
  | 'confirming_location'
  | 'reviewing'
  | 'awaiting_confirmation'
  | 'emergency_notice'
  | 'cancelled'

const categoryNames: Record<Locale, Record<ComplaintCategory, string>> = {
  'en-IN': {
    roads: 'roads and potholes',
    garbage: 'garbage and sanitation',
    water: 'water supply',
    drainage: 'drainage',
    electricity: 'electricity',
    streetlights: 'streetlights',
    transport: 'public transport',
    facilities: 'public facilities',
    environment: 'environment',
    other: 'civic issue',
  },
  'kn-IN': {
    roads: 'ರಸ್ತೆ ಮತ್ತು ಗುಂಡಿ',
    garbage: 'ಕಸ ಮತ್ತು ನೈರ್ಮಲ್ಯ',
    water: 'ನೀರು ಸರಬರಾಜು',
    drainage: 'ಚರಂಡಿ',
    electricity: 'ವಿದ್ಯುತ್',
    streetlights: 'ಬೀದಿ ದೀಪ',
    transport: 'ಸಾರ್ವಜನಿಕ ಸಾರಿಗೆ',
    facilities: 'ಸಾರ್ವಜನಿಕ ಸೌಲಭ್ಯ',
    environment: 'ಪರಿಸರ',
    other: 'ನಾಗರಿಕ ಸಮಸ್ಯೆ',
  },
  'hi-IN': {
    roads: 'सड़क और गड्ढे',
    garbage: 'कचरा और स्वच्छता',
    water: 'पानी की आपूर्ति',
    drainage: 'नाली और सीवर',
    electricity: 'बिजली',
    streetlights: 'स्ट्रीट लाइट',
    transport: 'सार्वजनिक परिवहन',
    facilities: 'सार्वजनिक सुविधाएं',
    environment: 'पर्यावरण',
    other: 'नागरिक समस्या',
  },
}

export interface ConversationTurnResult {
  draft: ComplaintDraft
  nextStep: ConversationStep
  assistantReply: string
  isEmergency: boolean
}

export function advanceConversation(
  userInput: string,
  currentDraft: ComplaintDraft,
  currentStep: ConversationStep,
  locale: Locale,
): ConversationTurnResult {
  const trimmed = userInput.trim()
  if (trimmed.length < 3) {
    const prompt =
      locale === 'kn-IN'
        ? 'ದಯವಿಟ್ಟು ಸಮಸ್ಯೆಯ ಬಗ್ಗೆ ಇನ್ನಷ್ಟು ಸ್ಪಷ್ಟವಾಗಿ ತಿಳಿಸಿ.'
        : locale === 'hi-IN'
          ? 'कृपया समस्या के बारे में थोड़ा और स्पष्ट बताएं।'
          : 'Could you share a few more words about the problem so I do not guess?'
    return {
      draft: currentDraft,
      nextStep: 'ask_clarification',
      assistantReply: prompt,
      isEmergency: false,
    }
  }

  // Handle duration corrections cleanly without re-asking landmark
  const durationCorrection = extractDuration(trimmed)
  let updatedDraft = processComplaintText(trimmed, currentDraft, locale)

  if (currentStep === 'ask_landmark' && !updatedDraft.landmark) {
    updatedDraft = {
      ...updatedDraft,
      landmark: trimmed,
      location: {
        ...updatedDraft.location,
        landmark: trimmed,
      },
      missingInfo: updatedDraft.missingInfo.filter((m) => m !== 'landmark'),
    }
  }

  if (updatedDraft.urgency === 'emergency') {
    const emergencyReply =
      locale === 'kn-IN'
        ? 'ಇದು ತುರ್ತು ಅಪಾಯದಂತೆ ಕಾಣುತ್ತಿದೆ. ದಯವಿಟ್ಟು ತಕ್ಷಣ 112 (ತುರ್ತು), 108 (ಆಂಬ್ಯುಲೆನ್ಸ್) ಅಥವಾ 101 (ಅಗ್ನಿಶಾಮಕ) ಗೆ ಕರೆ ಮಾಡಿ. NammaVoice ತುರ್ತು ಪ್ರತಿಕ್ರಿಯೆ ಸೇವೆಯಲ್ಲ.'
        : locale === 'hi-IN'
          ? 'यह तत्काल खतरे जैसा लग रहा है। कृपया तुरंत 112 (आपातकाल), 108 (एम्बुलेंस) या 101 (अग्निशमन) पर कॉल करें। NammaVoice आपातकालीन सेवा नहीं है।'
          : 'This sounds like immediate danger. Please call 112 (Emergency), 108 (Ambulance), or 101 (Fire) right away. NammaVoice is a civic tracking prototype, not an emergency response service.'
    return {
      draft: updatedDraft,
      nextStep: 'emergency_notice',
      assistantReply: emergencyReply,
      isEmergency: true,
    }
  }

  if (durationCorrection.isCorrection && updatedDraft.landmark) {
    const ack =
      locale === 'kn-IN'
        ? `ಸರಿ, ಅವಧಿಯನ್ನು ${updatedDraft.reportedDuration} ಗೆ ನವೀಕರಿಸಲಾಗಿದೆ.`
        : locale === 'hi-IN'
          ? `ठीक है, अवधि को ${updatedDraft.reportedDuration} में अपडेट कर दिया गया है।`
          : `Updated the reported duration to ${updatedDraft.reportedDuration}.`
    return {
      draft: updatedDraft,
      nextStep: 'ready_for_location',
      assistantReply: ack,
      isEmergency: false,
    }
  }

  if (!updatedDraft.category && !updatedDraft.landmark) {
    const clarify =
      locale === 'kn-IN'
        ? 'ನಿಮ್ಮ ದೂರನ್ನು ದಾಖಲಿಸಿದ್ದೇನೆ. ಸಮಸ್ಯೆಯ ವರ್ಗವನ್ನು ಆಯ್ಕೆಮಾಡಿ ಮತ್ತು ಹತ್ತಿರದ landmark ತಿಳಿಸಿ.'
        : locale === 'hi-IN'
          ? 'मैंने आपकी बात नोट कर ली है। कृपया श्रेणी चुनें और पास का कोई लैंडमार्क बताएं।'
          : 'I noted your message. Please choose a category below and tell me a nearby landmark.'
    return {
      draft: updatedDraft,
      nextStep: 'ask_landmark',
      assistantReply: clarify,
      isEmergency: false,
    }
  }

  if (!updatedDraft.landmark) {
    const catLabel =
      updatedDraft.category !== null
        ? categoryNames[locale][updatedDraft.category]
        : categoryNames[locale].other
    const durationPrefix = updatedDraft.reportedDuration
      ? locale === 'kn-IN'
        ? `${updatedDraft.reportedDuration} ಗಳಿಂದ `
        : locale === 'hi-IN'
          ? `${updatedDraft.reportedDuration} से `
          : `for ${updatedDraft.reportedDuration} `
      : ''
    const askLandmark =
      locale === 'kn-IN'
        ? `ನಿಮ್ಮ ಪ್ರದೇಶದಲ್ಲಿ ${durationPrefix}${catLabel} ಸಮಸ್ಯೆ ಇದೆ ಎಂದು ಅರ್ಥವಾಯಿತು. ಹತ್ತಿರದ landmark ಯಾವುದು?`
        : locale === 'hi-IN'
          ? `मैं समझ गया कि आपके क्षेत्र में ${durationPrefix}${catLabel} की समस्या है। पास का landmark क्या है?`
          : `I understood you are reporting ${catLabel}${durationPrefix ? ` (${durationPrefix.trim()})` : ''}. What is a nearby landmark?`
    return {
      draft: updatedDraft,
      nextStep: 'ask_landmark',
      assistantReply: askLandmark,
      isEmergency: false,
    }
  }

  const readyReply =
    locale === 'kn-IN'
      ? `ಧನ್ಯವಾದಗಳು (${updatedDraft.landmark}). ಈಗ ಸ್ಥಳವನ್ನು ದೃಢೀಕರಿಸೋಣ.`
      : locale === 'hi-IN'
        ? `धन्यवाद (${updatedDraft.landmark})। आइए अब स्थान की पुष्टि करें।`
        : `Thank you (${updatedDraft.landmark}). Let us confirm the exact location next.`

  return {
    draft: updatedDraft,
    nextStep: 'ready_for_location',
    assistantReply: readyReply,
    isEmergency: false,
  }
}
