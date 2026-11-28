import { ArrowRight, Check } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { NammaVoiceLogo } from '@/components/brand/NammaVoiceLogo'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Feedback'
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
  }
> = {
  'en-IN': {
    heading: 'Choose your preferred language',
    subtitle:
      'Speak or type civic issues in your language. No account or OTP is needed.',
    continueLabel: 'Continue',
    noLoginNote: 'Your preferences and drafts stay on this device.',
  },
  'kn-IN': {
    heading: 'ನಿಮ್ಮ ಆದ್ಯತೆಯ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
    subtitle:
      'ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ನಾಗರಿಕ ಸಮಸ್ಯೆಗಳನ್ನು ಮಾತನಾಡಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ. ಖಾತೆ ಅಥವಾ OTP ಅಗತ್ಯವಿಲ್ಲ.',
    continueLabel: 'ಮುಂದುವರಿಸಿ',
    noLoginNote: 'ನಿಮ್ಮ ಆದ್ಯತೆಗಳು ಮತ್ತು ಡ್ರಾಫ್ಟ್‌ಗಳು ಈ ಸಾಧನದಲ್ಲಿಯೇ ಉಳಿಯುತ್ತವೆ.',
  },
  'hi-IN': {
    heading: 'अपनी पसंदीदा भाषा चुनें',
    subtitle:
      'अपनी भाषा में नागरिक समस्याएं बोलें या लिखें। किसी खाते या OTP की आवश्यकता नहीं है।',
    continueLabel: 'आगे बढ़ें',
    noLoginNote: 'आपकी प्राथमिकताएं और ड्राफ्ट इसी डिवाइस पर रहते हैं।',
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
      className="grid min-h-dvh place-items-center px-4 py-10"
    >
      <div className="w-full max-w-lg space-y-6">
        <NammaVoiceLogo />
        <Card className="space-y-5 p-6">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-primary">{copy.heading}</h1>
            <p className="text-sm text-muted">{copy.subtitle}</p>
          </div>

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

          <p className="text-xs text-muted">{copy.noLoginNote}</p>

          <Button
            className="w-full"
            onClick={handleContinue}
            aria-label={copy.continueLabel}
          >
            <span>{copy.continueLabel}</span>
            <ArrowRight size={18} aria-hidden="true" />
          </Button>
        </Card>
      </div>
    </main>
  )
}
