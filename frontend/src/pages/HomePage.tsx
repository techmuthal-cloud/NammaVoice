import { ClipboardList, Keyboard, Mic } from 'lucide-react'
import { useEffect } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ComplaintCard } from '@/components/complaints/ComplaintCard'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Feedback'
import { VoiceButton } from '@/components/voice/VoiceButton'
import { useLanguage } from '@/i18n/language'
import type { Locale } from '@/i18n/messages'
import { useComplaintsStore } from '@/store/useComplaintsStore'
import { useSettingsStore } from '@/store/useSettingsStore'

const homeCopy: Record<
  Locale,
  {
    greeting: string
    tapToSpeak: string
    typeInstead: string
    trackShortcut: string
    recentTitle: string
    viewAll: string
  }
> = {
  'en-IN': {
    greeting: 'Report a public issue in your own words.',
    tapToSpeak: 'Tap the microphone to speak your complaint',
    typeInstead: 'Type instead',
    trackShortcut: 'Track complaints',
    recentTitle: 'Recent complaints',
    viewAll: 'View all',
  },
  'kn-IN': {
    greeting: 'ನಿಮ್ಮದೇ ಮಾತುಗಳಲ್ಲಿ ಸಾರ್ವಜನಿಕ ಸಮಸ್ಯೆಯನ್ನು ತಿಳಿಸಿ.',
    tapToSpeak: 'ನಿಮ್ಮ ದೂರನ್ನು ಹೇಳಲು ಮೈಕ್ರೊಫೋನ್ ಒತ್ತಿರಿ',
    typeInstead: 'ಬದಲಿಗೆ ಟೈಪ್ ಮಾಡಿ',
    trackShortcut: 'ದೂರುಗಳನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ',
    recentTitle: 'ಇತ್ತೀಚಿನ ದೂರುಗಳು',
    viewAll: 'ಎಲ್ಲವನ್ನೂ ನೋಡಿ',
  },
  'hi-IN': {
    greeting: 'अपनी भाषा में सार्वजनिक समस्या की रिपोर्ट करें।',
    tapToSpeak: 'अपनी शिकायत बोलने के लिए माइक्रोफ़ोन दबाएं',
    typeInstead: 'इसके बजाय लिखें',
    trackShortcut: 'शिकायतें ट्रैक करें',
    recentTitle: 'हाल की शिकायतें',
    viewAll: 'सभी देखें',
  },
}

export function HomePage() {
  const hasCompletedOnboarding = useSettingsStore(
    (s) => s.hasCompletedOnboarding,
  )
  const { locale } = useLanguage()
  const navigate = useNavigate()
  const complaints = useComplaintsStore((s) => s.complaints)
  const loadComplaints = useComplaintsStore((s) => s.loadComplaints)

  useEffect(() => {
    void loadComplaints()
  }, [loadComplaints])

  if (!hasCompletedOnboarding) {
    return <Navigate to="/welcome" replace />
  }

  const copy = homeCopy[locale]
  const recent = complaints.slice(0, 2)

  return (
    <div lang={locale} className="mx-auto max-w-2xl space-y-8 py-4">
      <section className="space-y-2 text-center">
        <h1 className="text-2xl font-bold text-primary sm:text-3xl">
          {copy.greeting}
        </h1>
        <p className="text-sm text-muted">{copy.tapToSpeak}</p>
      </section>

      <Card className="flex flex-col items-center gap-6 p-8 text-center">
        <VoiceButton
          state="idle"
          onStart={() => navigate('/report?autostart=1')}
          onStop={() => navigate('/report')}
        />

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button
            variant="secondary"
            onClick={() => navigate('/report?mode=text')}
          >
            <Keyboard size={18} aria-hidden="true" />
            <span>{copy.typeInstead}</span>
          </Button>
          <Button variant="outline" onClick={() => navigate('/complaints')}>
            <ClipboardList size={18} aria-hidden="true" />
            <span>{copy.trackShortcut}</span>
          </Button>
        </div>
      </Card>

      {recent.length > 0 && (
        <section className="space-y-3" aria-label={copy.recentTitle}>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-primary">
              {copy.recentTitle}
            </h2>
            <Link
              to="/complaints"
              className="text-sm font-medium text-primary underline underline-offset-4"
            >
              {copy.viewAll}
            </Link>
          </div>
          <div className="grid gap-3">
            {recent.map((item) => (
              <Link
                key={item.id}
                to={`/complaints/${item.id}`}
                className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <ComplaintCard
                  complaint={{
                    reference: item.reference,
                    category: item.category,
                    title: item.title,
                    location:
                      item.location.landmark ||
                      item.location.address ||
                      'Location recorded',
                    createdAt: item.createdAt,
                    status: item.status,
                    submissionMode: item.submissionMode,
                  }}
                />
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="flex justify-center">
        <Button variant="ghost" onClick={() => navigate('/report')}>
          <Mic size={16} aria-hidden="true" />
          <span>{copy.tapToSpeak}</span>
        </Button>
      </div>
    </div>
  )
}
