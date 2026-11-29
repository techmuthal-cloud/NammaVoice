import { ArrowLeft, MapPin } from '@/components/ui/Icon'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { StatusBadge } from '@/components/complaints/StatusBadge'
import type { ComplaintStatus } from '@/components/complaints/status'
import {
  InteractiveMap,
  type MapMarkerItem,
} from '@/components/location/InteractiveMap'
import { Button } from '@/components/ui/Button'
import { Card, EmptyState, PageHeader } from '@/components/ui/Feedback'
import { useLanguage } from '@/i18n/language'
import type { Message } from '@/i18n/messages'
import { apiFetch, ensureGuestSession } from '@/services/api/apiClient'

interface MapComplaintItem {
  id: string
  reference: string
  category: string
  title: string
  status: ComplaintStatus
  createdAt: string
  location: {
    mode: string
    latitude?: number
    longitude?: number
    address: string
    landmark: string
    city?: string
    state?: string
  }
}

export function MapPage() {
  const { locale, t } = useLanguage()
  const navigate = useNavigate()
  const [items, setItems] = useState<MapComplaintItem[]>([])
  const [filter, setFilter] = useState<'all' | 'open' | 'resolved'>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void ensureGuestSession()
      .then(() =>
        apiFetch<{ items: MapComplaintItem[] }>('/api/v1/complaints/map'),
      )
      .then((res) => {
        if (active) setItems(res.items)
      })
      .catch(() => {
        // Empty fallback if session has no items or offline
      })
    return () => {
      active = false
    }
  }, [])

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (filter === 'resolved') return item.status === 'resolved'
      if (filter === 'open') return item.status !== 'resolved'
      return true
    })
  }, [items, filter])

  const markers: MapMarkerItem[] = useMemo(() => {
    return filtered
      .filter(
        (i) =>
          i.location.latitude !== undefined &&
          i.location.longitude !== undefined,
      )
      .map((i) => ({
        id: i.id,
        latitude: i.location.latitude!,
        longitude: i.location.longitude!,
        label: i.title,
        status: i.status,
      }))
  }, [filtered])

  const selected =
    filtered.find((i) => i.id === selectedId) ?? filtered[0] ?? null

  const center: [number, number] =
    markers[0] !== undefined
      ? [markers[0].longitude, markers[0].latitude]
      : [77.5946, 12.9716]

  return (
    <div lang={locale} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => navigate('/complaints')}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{t('complaints')}</span>
        </Button>

        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label={t('mapTitle')}
        >
          {(['all', 'open', 'resolved'] as const).map((key) => {
            const active = filter === key
            const labelKey: Message =
              key === 'all'
                ? 'filterAll'
                : key === 'open'
                  ? 'filterOpen'
                  : 'filterResolved'
            return (
              <Button
                key={key}
                variant={active ? 'primary' : 'outline'}
                onClick={() => setFilter(key)}
              >
                {t(labelKey)}
              </Button>
            )
          })}
        </div>
      </div>

      <PageHeader title={t('mapTitle')}>
        <p>{t('mapSubtitle')}</p>
      </PageHeader>

      {filtered.length === 0 ? (
        <EmptyState
          title={t('noComplaintsTitle')}
          action={
            <Button onClick={() => navigate('/report')}>
              {t('reportIssueCta')}
            </Button>
          }
        >
          <p>{t('noComplaintsDetail')}</p>
        </EmptyState>
      ) : (
        <div className="civic-grid items-start">
          <div className="civic-col-8">
            <InteractiveMap
              center={center}
              zoom={12}
              markers={markers}
              onSelectMarker={(id) => setSelectedId(id)}
              fallbackTitle={t('mapFallbackTitle')}
              fallbackDetail={t('mapFallbackDetail')}
            />
          </div>

          <div className="civic-col-4 space-y-4">
            {selected && (
              <Card className="space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-base text-primary">
                    {selected.title}
                  </strong>
                  <StatusBadge status={selected.status} />
                </div>
                <p className="text-sm text-muted">
                  {selected.location.city ? `${selected.location.city} · ` : ''}
                  {t(`cat_${selected.category}` as Message)}
                </p>
                <p className="flex items-center gap-2 text-sm">
                  <MapPin size={16} aria-hidden="true" />
                  <span>
                    {selected.location.landmark ||
                      selected.location.address ||
                      t('manual')}
                  </span>
                </p>
                <div>
                  <Link
                    to={`/complaints/${selected.id}`}
                    className="text-sm font-semibold text-primary underline underline-offset-4"
                  >
                    {t('viewDetailsBtn')}
                  </Link>
                </div>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
