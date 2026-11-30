import { CheckCircle2, ClipboardList, House } from '@/components/ui/Icon'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Alert, Badge, Card, ErrorState } from '@/components/ui/Feedback'
import { useLanguage } from '@/i18n/language'
import type { Message } from '@/i18n/messages'
import { complaintRepository } from '@/services/complaintRepository'
import type { ComplaintRecord } from '@/types/complaint'

export function SuccessPage() {
  const { id } = useParams<{ id: string }>()
  const { locale, t } = useLanguage()
  const navigate = useNavigate()
  const [record, setRecord] = useState<ComplaintRecord | null>(null)
  const [loaded, setLoaded] = useState(!id)
  const recoveryCode =
    id && typeof window !== 'undefined'
      ? window.sessionStorage.getItem(`nv_recovery_${id}`)
      : null

  useEffect(() => {
    if (!id) return
    let active = true
    void complaintRepository.getById(id).then((found) => {
      if (active) {
        setRecord(found)
        setLoaded(true)
      }
    })
    return () => {
      active = false
    }
  }, [id])

  if (loaded && !record) {
    return (
      <ErrorState
        title="Complaint record not found"
        onRetry={() => navigate('/complaints')}
      >
        <p>
          We could not find that internal complaint reference on this device.
        </p>
      </ErrorState>
    )
  }

  if (!record) return null

  return (
    <div lang={locale} className="mx-auto max-w-xl space-y-6 py-4">
      <Card className="space-y-4 p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success/15 text-success">
          <CheckCircle2 size={28} aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold text-primary">{t('successTitle')}</h1>
        <p className="text-sm text-muted">
          Reference ID:{' '}
          <strong className="text-foreground">{record.reference}</strong>
        </p>
        <div className="flex justify-center">
          <Badge tone="neutral">{t('internal')}</Badge>
        </div>
      </Card>

      <Alert tone="neutral" title="What this means">
        This prototype stores your complaint in the NammaVoice database for
        transparent tracking. It has not been sent to an external government
        portal.
      </Alert>

      {recoveryCode && (
        <Alert tone="warning" title="Private recovery credential (save now)">
          <p className="mb-1">
            Use both your Reference ID and this private recovery code to restore
            access from another browser. A reference ID alone never exposes your
            report.
          </p>
          <code className="block rounded bg-surface px-2 py-1 font-mono text-sm font-semibold text-primary">
            {recoveryCode}
          </code>
        </Alert>
      )}

      <Card className="space-y-2 p-5 text-sm">
        <p>
          <strong>Title:</strong> {record.title}
        </p>
        <p>
          <strong>Category:</strong> {t(`cat_${record.category}` as Message)}
        </p>
        <p>
          <strong>Location:</strong>{' '}
          {record.location.landmark || record.location.address}
        </p>
      </Card>

      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={() => navigate(`/complaints/${record.id}`)}>
          <ClipboardList size={16} aria-hidden="true" />
          <span>{t('viewComplaintBtn')}</span>
        </Button>
        <Button variant="outline" onClick={() => navigate('/')}>
          <House size={16} aria-hidden="true" />
          <span>{t('returnHomeBtn')}</span>
        </Button>
      </div>
    </div>
  )
}
