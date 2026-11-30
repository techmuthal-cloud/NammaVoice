import { MapPin, Mic } from '@/components/ui/Icon'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ComplaintCard } from '@/components/complaints/ComplaintCard'
import {
  statusTones,
  type ComplaintStatus,
} from '@/components/complaints/status'
import { Button } from '@/components/ui/Button'
import {
  Alert,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
} from '@/components/ui/Feedback'
import { Input, Select } from '@/components/ui/Fields'
import { useLanguage } from '@/i18n/language'
import type { Message } from '@/i18n/messages'
import { complaintRepository } from '@/services/complaintRepository'
import { useComplaintsStore } from '@/store/useComplaintsStore'
import { complaintCategories } from '@/types/complaint'

export function ComplaintsPage() {
  const { locale, t } = useLanguage()
  const navigate = useNavigate()
  const { complaints, loading, error, loadComplaints } = useComplaintsStore()
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [recoverRef, setRecoverRef] = useState('')
  const [recoverCode, setRecoverCode] = useState('')
  const [recoverError, setRecoverError] = useState<string | null>(null)
  const [recovering, setRecovering] = useState(false)

  useEffect(() => {
    void loadComplaints()
  }, [loadComplaints])

  const filtered = useMemo(() => {
    return complaints.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false
      }
      if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false
      }
      return true
    })
  }, [complaints, categoryFilter, statusFilter])

  return (
    <div lang={locale} className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader title={t('complaintsTitle')}>
          <p>{t('complaintsSubtitle')}</p>
        </PageHeader>
        <Button variant="outline" onClick={() => navigate('/map')}>
          <MapPin size={16} aria-hidden="true" />
          <span>{t('complaintMapBtn')}</span>
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          label={t('filterCategoryLabel')}
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="all">{t('allCategories')}</option>
          {complaintCategories.map((cat) => (
            <option key={cat} value={cat}>
              {t(`cat_${cat}` as Message)}
            </option>
          ))}
        </Select>

        <Select
          label={t('filterStatusLabel')}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">{t('allStatuses')}</option>
          {(Object.keys(statusTones) as ComplaintStatus[]).map((st) => (
            <option key={st} value={st}>
              {t(`status_${st}` as Message)}
            </option>
          ))}
        </Select>
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : error ? (
        <ErrorState
          title={t('loadComplaintsError')}
          onRetry={() => void loadComplaints()}
        >
          <p>{error}</p>
        </ErrorState>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={t('noComplaintsTitle')}
          action={
            <Button onClick={() => navigate('/report')}>
              <Mic size={16} aria-hidden="true" />
              <span>{t('reportIssueCta')}</span>
            </Button>
          }
        >
          <p>{t('noComplaintsDetail')}</p>
        </EmptyState>
      ) : (
        <div className="grid gap-4">
          {filtered.map((item) => (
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
                    t('locationRecorded'),
                  createdAt: item.createdAt,
                  status: item.status,
                  submissionMode: item.submissionMode,
                }}
              />
            </Link>
          ))}
        </div>
      )}

      <Card className="space-y-3 p-5">
        <h2 className="text-base font-semibold text-primary">
          Recover a previous complaint
        </h2>
        <p className="text-xs text-muted">
          Enter both your Reference ID and private recovery credential. A
          reference ID alone cannot access private records.
        </p>
        {recoverError && (
          <Alert tone="error" title={t('error')}>
            {recoverError}
          </Alert>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Reference ID"
            value={recoverRef}
            onChange={(e) => setRecoverRef(e.target.value)}
            placeholder="NV-2026-XXXXXX"
          />
          <Input
            label="Recovery code"
            type="password"
            value={recoverCode}
            onChange={(e) => setRecoverCode(e.target.value)}
            placeholder="NVRC-..."
          />
        </div>
        <Button
          variant="outline"
          disabled={
            recovering ||
            recoverRef.trim().length < 6 ||
            recoverCode.trim().length < 10
          }
          onClick={() => {
            setRecovering(true)
            setRecoverError(null)
            void complaintRepository
              .recoverByCode(recoverRef.trim(), recoverCode.trim())
              .then((restored) => {
                setRecoverRef('')
                setRecoverCode('')
                void loadComplaints()
                navigate(`/complaints/${restored.id}`)
              })
              .catch((err) => {
                setRecoverError(
                  err instanceof Error
                    ? err.message
                    : 'Could not recover complaint.',
                )
              })
              .finally(() => setRecovering(false))
          }}
        >
          {recovering ? t('processing') : 'Restore access'}
        </Button>
      </Card>
    </div>
  )
}
