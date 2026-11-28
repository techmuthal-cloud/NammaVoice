import { ClipboardList, Keyboard } from 'lucide-react'
import { useEffect } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ComplaintCard } from '@/components/complaints/ComplaintCard'
import { Button } from '@/components/ui/Button'
import { VoiceButton } from '@/components/voice/VoiceButton'
import { useLanguage } from '@/i18n/language'
import type { Message } from '@/i18n/messages'
import { useComplaintsStore } from '@/store/useComplaintsStore'
import { useSettingsStore } from '@/store/useSettingsStore'

export function HomePage() {
  const hasCompletedOnboarding = useSettingsStore(
    (s) => s.hasCompletedOnboarding,
  )
  const { locale, t } = useLanguage()
  const navigate = useNavigate()
  const complaints = useComplaintsStore((s) => s.complaints)
  const loadComplaints = useComplaintsStore((s) => s.loadComplaints)

  useEffect(() => {
    void loadComplaints()
  }, [loadComplaints])

  if (!hasCompletedOnboarding) {
    return <Navigate to="/welcome" replace />
  }

  const recent = complaints.slice(0, 2)

  return (
    <div lang={locale} className="mx-auto max-w-2xl space-y-10 py-6">
      <section className="border-l-4 border-accent pl-5">
        <h1 className="text-3xl font-bold tracking-tight text-primary sm:text-4xl">
          {t('homeGreeting')}
        </h1>
        <p className="mt-2 text-base text-muted">{t('homeSubtitle')}</p>
      </section>

      <section
        aria-label={t('report')}
        className="flex flex-col items-center gap-6 rounded-2xl border border-border bg-surface px-6 py-10 text-center"
      >
        <VoiceButton
          state="idle"
          onStart={() => navigate('/report?autostart=1')}
          onStop={() => navigate('/report')}
        />

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Button
            variant="secondary"
            onClick={() => navigate('/report?mode=text')}
          >
            <Keyboard size={18} aria-hidden="true" />
            <span>{t('typeInstead')}</span>
          </Button>
          <Button variant="outline" onClick={() => navigate('/complaints')}>
            <ClipboardList size={18} aria-hidden="true" />
            <span>{t('trackShortcut')}</span>
          </Button>
        </div>
      </section>

      {recent.length > 0 && (
        <section className="space-y-3" aria-label={t('recentTitle')}>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-primary">
              {t('recentTitle')}
            </h2>
            <Link
              to="/complaints"
              className="text-sm font-medium text-primary underline underline-offset-4"
            >
              {t('viewAll')}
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
                    category: t(`cat_${item.category}` as Message),
                    title: item.title,
                    location:
                      item.location.landmark ||
                      item.location.address ||
                      t('location'),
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
    </div>
  )
}
