import { ShieldAlert } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Alert, Card, PageHeader } from '@/components/ui/Feedback'
import { Checkbox } from '@/components/ui/Fields'
import { LanguageSelector } from '@/components/ui/LanguageSelector'
import { useLanguage } from '@/i18n/language'
import { useSettingsStore } from '@/store/useSettingsStore'

export function ProfilePage() {
  const { locale } = useLanguage()
  const navigate = useNavigate()
  const { voicePlaybackEnabled, setVoicePlayback, resetOnboarding } =
    useSettingsStore()

  return (
    <div lang={locale} className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Profile & preferences">
        <p>Manage language, voice playback, and local privacy settings.</p>
      </PageHeader>

      <Card className="space-y-4 p-5">
        <h2 className="text-base font-semibold text-primary">
          Language & voice
        </h2>
        <LanguageSelector />
        <Checkbox
          label="Read assistant replies aloud using browser speech synthesis"
          checked={voicePlaybackEnabled}
          onChange={(e) => setVoicePlayback(e.target.checked)}
        />
        <Button
          variant="outline"
          onClick={() => {
            resetOnboarding()
            navigate('/welcome')
          }}
        >
          Open welcome language screen
        </Button>
      </Card>

      <Card className="space-y-3 p-5 text-sm">
        <h2 className="text-base font-semibold text-primary">
          Privacy & prototype scope
        </h2>
        <p>
          NammaVoice stores your language preference, complaint drafts, and
          submitted records locally in your browser (localStorage and
          IndexedDB).
        </p>
        <p>
          This hackathon prototype uses deterministic local classification and
          internal tracking. It does not automatically submit complaints to
          government portals or send data to external AI APIs.
        </p>
      </Card>

      <Alert tone="neutral" title="Demonstration admin view">
        Inspect locally created complaints and test status transitions in the
        unauthenticated demonstration dashboard.
      </Alert>

      <Button variant="secondary" onClick={() => navigate('/admin')}>
        <ShieldAlert size={16} aria-hidden="true" />
        <span>Open demonstration admin dashboard</span>
      </Button>
    </div>
  )
}
