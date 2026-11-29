import { ClipboardList, Keyboard } from '@/components/ui/Icon'
import { useEffect } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ComplaintCard } from '@/components/complaints/ComplaintCard'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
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
  const loading = useComplaintsStore((s) => s.loading)
  const error = useComplaintsStore((s) => s.error)
  const loadComplaints = useComplaintsStore((s) => s.loadComplaints)

  useEffect(() => {
    void loadComplaints()
  }, [loadComplaints])

  if (!hasCompletedOnboarding) {
    return <Navigate to="/welcome" replace />
  }

  const recent = complaints.slice(0, 2)

  return (
    <div lang={locale} className="space-y-10 py-2">
      <div className="civic-grid items-center">
        <section className="civic-col-7 space-y-6">
          <div className="civic-hero-rule space-y-3">
            <h1 className="text-3xl font-bold leading-snug text-primary sm:text-5xl">
              {t('homeGreeting')}
            </h1>
            <p className="max-w-xl text-base text-muted">{t('homeSubtitle')}</p>
          </div>

          <div className="civic-step-grid">
            <div className="space-y-1">
              <span className="inline-block rounded bg-accent/25 px-1.5 py-0.5 text-xs font-bold tracking-wider text-primary">
                01
              </span>
              <p className="text-sm font-semibold text-primary">
                {t('reportTitle')}
              </p>
            </div>
            <div className="space-y-1">
              <span className="inline-block rounded bg-accent/25 px-1.5 py-0.5 text-xs font-bold tracking-wider text-primary">
                02
              </span>
              <p className="text-sm font-semibold text-primary">
                {t('locationTitle')}
              </p>
            </div>
            <div className="space-y-1">
              <span className="inline-block rounded bg-accent/25 px-1.5 py-0.5 text-xs font-bold tracking-wider text-primary">
                03
              </span>
              <p className="text-sm font-semibold text-primary">
                {t('complaintsTitle')}
              </p>
            </div>
          </div>
        </section>

        <section
          aria-label={t('report')}
          className="civic-col-5 civic-panel flex flex-col items-center gap-6 text-center"
        >
          <VoiceButton
            state="idle"
            onStart={() => navigate('/report?autostart=1')}
            onStop={() => navigate('/report')}
          />

          <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:justify-center">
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

          <p className="text-sm text-muted">English · ಕನ್ನಡ · हिन्दी</p>
        </section>
      </div>

      <section
        className="space-y-4 border-t border-border pt-6"
        aria-label={t('recentTitle')}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-primary">
            {t('recentTitle')}
          </h2>
          {recent.length > 0 && (
            <Link
              to="/complaints"
              className="text-sm font-semibold text-primary underline underline-offset-4"
            >
              {t('viewAll')}
            </Link>
          )}
        </div>

        {loading && complaints.length === 0 ? (
          <div className="civic-grid">
            <Skeleton className="civic-col-4 h-24 w-full" />
            <Skeleton className="civic-col-4 h-24 w-full" />
          </div>
        ) : error && complaints.length === 0 ? (
          <ErrorState
            title={t('loadComplaintsError')}
            onRetry={() => void loadComplaints()}
          >
            <p>{error}</p>
          </ErrorState>
        ) : recent.length === 0 ? (
          <EmptyState title={t('noComplaintsTitle')}>
            <p>{t('noComplaintsDetail')}</p>
          </EmptyState>
        ) : (
          <div className="civic-grid">
            {recent.map((item) => (
              <Link
                key={item.id}
                to={`/complaints/${item.id}`}
                className="civic-col-4 block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2"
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
        )}
      </section>
    </div>
  )
}
