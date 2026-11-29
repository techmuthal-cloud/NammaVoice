import { ArrowRight, Check } from '@/components/ui/Icon'
import { useNavigate } from 'react-router-dom'
import { NammaVoiceLogo } from '@/components/brand/NammaVoiceLogo'
import { Button } from '@/components/ui/Button'
import { useLanguage } from '@/i18n/language'
import { languageNames, locales, type Locale } from '@/i18n/messages'
import { useSettingsStore } from '@/store/useSettingsStore'

const welcomeCopy: Record<
  Locale,
  {
    heading: string
    subtitle: string
    continueLabel: string
    noLoginNote: string
    pillars: Array<{ num: string; title: string; detail: string }>
  }
> = {
  'en-IN': {
    heading: 'Choose your preferred language',
    subtitle:
      'Speak or type civic issues in your own words. No account or OTP is required.',
    continueLabel: 'Continue',
    noLoginNote: 'Your preferences and drafts stay private on this device.',
    pillars: [
      {
        num: '01',
        title: 'Voice-first reporting',
        detail: 'Speak naturally in English, Kannada, Hindi, or mixed speech.',
      },
      {
        num: '02',
        title: 'Verified location',
        detail: 'Pin on the map, use GPS, or enter a landmark manually.',
      },
      {
        num: '03',
        title: 'Transparent tracking',
        detail: 'Receive an internal reference ID and verified portal links.',
      },
    ],
  },
  'kn-IN': {
    heading: 'ನಿಮ್ಮ ಆದ್ಯತೆಯ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
    subtitle:
      'ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ನಾಗರಿಕ ಸಮಸ್ಯೆಗಳನ್ನು ಮಾತನಾಡಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ. ಖಾತೆ ಅಥವಾ OTP ಅಗತ್ಯವಿಲ್ಲ.',
    continueLabel: 'ಮುಂದುವರಿಸಿ',
    noLoginNote: 'ನಿಮ್ಮ ಆದ್ಯತೆಗಳು ಮತ್ತು ಡ್ರಾಫ್ಟ್‌ಗಳು ಈ ಸಾಧನದಲ್ಲಿಯೇ ಉಳಿಯುತ್ತವೆ.',
    pillars: [
      {
        num: '01',
        title: 'ಧ್ವನಿ-ಆಧಾರಿತ ದೂರು',
        detail: 'ಕನ್ನಡ, ಇಂಗ್ಲಿಷ್ ಅಥವಾ ಹಿಂದಿಯಲ್ಲಿ ಸಹಜವಾಗಿ ಮಾತನಾಡಿ.',
      },
      {
        num: '02',
        title: 'ಸ್ಥಳ ದೃಢೀಕರಣ',
        detail: 'ನಕ್ಷೆಯಲ್ಲಿ ಗುರುತಿಸಿ, GPS ಬಳಸಿ ಅಥವಾ ಲ್ಯಾಂಡ್‌ಮಾರ್ಕ್ ನಮೂದಿಸಿ.',
      },
      {
        num: '03',
        title: 'ಪಾರದರ್ಶಕ ಟ್ರ್ಯಾಕಿಂಗ್',
        detail: 'ಆಂತರಿಕ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ ಮತ್ತು ಅಧಿಕೃತ ಪೋರ್ಟಲ್ ಲಿಂಕ್ ಪಡೆಯಿರಿ.',
      },
    ],
  },
  'hi-IN': {
    heading: 'अपनी पसंदीदा भाषा चुनें',
    subtitle:
      'अपनी भाषा में नागरिक समस्याएं बोलें या लिखें। किसी खाते या OTP की आवश्यकता नहीं है।',
    continueLabel: 'आगे बढ़ें',
    noLoginNote: 'आपकी प्राथमिकताएं और ड्राफ्ट इसी डिवाइस पर रहते हैं।',
    pillars: [
      {
        num: '01',
        title: 'आवाज़ से रिपोर्टिंग',
        detail: 'हिन्दी, कन्नड़ या अंग्रेज़ी में सहजता से बोलें।',
      },
      {
        num: '02',
        title: 'स्थान की पुष्टि',
        detail: 'मानचित्र पर चुनें, GPS उपयोग करें या लैंडमार्क लिखें।',
      },
      {
        num: '03',
        title: 'पारदर्शी ट्रैकिंग',
        detail: 'आंतरिक संदर्भ आईडी और सत्यापित पोर्टल लिंक प्राप्त करें।',
      },
    ],
  },
}

export function WelcomePage() {
  const { locale, setLocale } = useLanguage()
  const completeOnboarding = useSettingsStore((s) => s.completeOnboarding)
  const navigate = useNavigate()
  const copy = welcomeCopy[locale]

  const handleContinue = () => {
    completeOnboarding()
    navigate('/')
  }

  return (
    <main
      id="main-content"
      lang={locale}
      className="mx-auto grid min-h-dvh max-w-5xl items-center px-5 py-10 sm:px-8"
    >
      <div className="civic-grid w-full items-center">
        <section className="civic-col-7 space-y-6">
          <NammaVoiceLogo />
          <div className="civic-hero-rule space-y-2">
            <h1 className="text-3xl font-bold leading-snug text-primary sm:text-4xl">
              {copy.heading}
            </h1>
            <p className="max-w-xl text-base text-muted">{copy.subtitle}</p>
          </div>
          <div className="civic-step-grid">
            {copy.pillars.map((item) => (
              <div key={item.num} className="space-y-1">
                <span className="inline-block rounded bg-accent/25 px-1.5 py-0.5 text-xs font-bold tracking-wider text-primary">
                  {item.num}
                </span>
                <h2 className="text-sm font-semibold text-primary">
                  {item.title}
                </h2>
                <p className="text-sm text-muted">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="civic-col-5 civic-panel space-y-5">
          <div
            role="radiogroup"
            aria-label={copy.heading}
            className="grid gap-3"
          >
            {locales.map((code) => {
              const selected = locale === code
              return (
                <button
                  key={code}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  lang={code}
                  onClick={() => setLocale(code)}
                  className={`flex min-h-12 items-center justify-between rounded-xl border px-4 py-3 text-left text-base font-medium transition-colors ${
                    selected
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-surface text-foreground hover:bg-muted/10'
                  }`}
                >
                  <span>{languageNames[code]}</span>
                  {selected && <Check size={18} aria-hidden="true" />}
                </button>
              )
            })}
          </div>

          <p className="text-sm text-muted">{copy.noLoginNote}</p>

          <Button
            className="w-full"
            onClick={handleContinue}
            aria-label={copy.continueLabel}
          >
            <span>{copy.continueLabel}</span>
            <ArrowRight size={18} aria-hidden="true" />
          </Button>
        </section>
      </div>
    </main>
  )
}
