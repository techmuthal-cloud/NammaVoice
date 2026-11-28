import { ArrowLeft, ExternalLink, MapPin } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { StatusBadge } from '@/components/complaints/StatusBadge'
import { Button } from '@/components/ui/Button'
import { Alert, Card, EmptyState, PageHeader } from '@/components/ui/Feedback'
import { useLanguage } from '@/i18n/language'
import { useComplaintsStore } from '@/store/useComplaintsStore'

export function MapPage() {
  const { locale } = useLanguage()
  const navigate = useNavigate()
  const { complaints, loadComplaints } = useComplaintsStore()

  useEffect(() => {
    void loadComplaints()
  }, [loadComplaints])

  return (
    <div lang={locale} className="mx-auto max-w-3xl space-y-6">
      <Button variant="ghost" onClick={() => navigate('/complaints')}>
        <ArrowLeft size={16} aria-hidden="true" />
        <span>Back to complaints</span>
      </Button>

      <PageHeader title="Complaint locations">
        <p>Offline-safe location summary for locally stored complaints.</p>
      </PageHeader>

      <Alert tone="neutral" title="Keyless location view">
        This prototype lists complaint addresses, landmarks, and GPS coordinates
        without requiring external map API keys.
      </Alert>

      {complaints.length === 0 ? (
        <EmptyState
          title="No complaint locations yet"
          action={
            <Button onClick={() => navigate('/report')}>Report an issue</Button>
          }
        >
          <p>
            Create a complaint with a GPS or manual location to see it here.
          </p>
        </EmptyState>
      ) : (
        <div className="grid gap-3">
          {complaints.map((item) => {
            const hasCoords =
              item.location.latitude !== undefined &&
              item.location.longitude !== undefined
            return (
              <Card key={item.id} className="space-y-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    to={`/complaints/${item.id}`}
                    className="font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    {item.reference} · {item.title}
                  </Link>
                  <StatusBadge status={item.status} />
                </div>
                <p className="flex items-center gap-2 text-sm">
                  <MapPin size={16} aria-hidden="true" />
                  <span>
                    {item.location.landmark ||
                      item.location.address ||
                      'Manual location'}
                  </span>
                </p>
                {item.location.address && item.location.landmark && (
                  <p className="text-xs text-muted">{item.location.address}</p>
                )}
                {hasCoords && (
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                    <span>
                      GPS: {item.location.latitude?.toFixed(5)},{' '}
                      {item.location.longitude?.toFixed(5)}
                    </span>
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${item.location.latitude}&mlon=${item.location.longitude}#map=16/${item.location.latitude}/${item.location.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-primary underline"
                    >
                      <span>Open in OpenStreetMap</span>
                      <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
