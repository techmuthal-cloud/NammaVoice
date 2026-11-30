import type { AdminAnalytics, EvidenceMetadata } from '@nammavoice/shared-types'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { StatusBadge } from '@/components/complaints/StatusBadge'
import {
  statusTones,
  type ComplaintStatus,
} from '@/components/complaints/status'
import {
  InteractiveMap,
  type MapMarkerItem,
} from '@/components/location/InteractiveMap'
import { Button } from '@/components/ui/Button'
import {
  Alert,
  Badge,
  Card,
  EmptyState,
  PageHeader,
  Skeleton,
} from '@/components/ui/Feedback'
import { Input, Select } from '@/components/ui/Fields'
import { FileText, MapPin, RotateCcw } from '@/components/ui/Icon'
import { useLanguage } from '@/i18n/language'
import type { Message } from '@/i18n/messages'
import { apiFetch } from '@/services/api/apiClient'
import { complaintCategories } from '@/types/complaint'

const adminAllowedStatuses: ComplaintStatus[] = [
  'tracking',
  'acknowledged',
  'inProgress',
  'resolved',
]

interface AdminComplaintItem {
  id: string
  reference: string
  category: string
  title: string
  description?: string
  reportedDuration?: string
  status: ComplaintStatus
  submissionMode: string
  urgency: string
  location: string
  evidence?: EvidenceMetadata | null
  latestResponse?: string | null
  createdAt: string
}

interface AdminMapItem {
  id: string
  reference_id: string
  category_id: string
  status: ComplaintStatus
  latitude: number | null
  longitude: number | null
  city: string | null
}

export function AdminPage() {
  const { locale, t } = useLanguage()
  const [complaints, setComplaints] = useState<AdminComplaintItem[]>([])
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null)
  const [mapItems, setMapItems] = useState<AdminMapItem[]>([])
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusNotes, setStatusNotes] = useState<Record<string, string>>({})
  const [expandedEvidence, setExpandedEvidence] = useState<
    Record<string, boolean>
  >({})
  const [loading, setLoading] = useState(false)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250)
    return () => clearTimeout(timer)
  }, [search])

  const fetchAdminSnapshot = useCallback(async () => {
    const params = new URLSearchParams()
    if (statusFilter !== 'all') params.set('status', statusFilter)
    if (categoryFilter !== 'all') params.set('category', categoryFilter)
    if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim())

    const [listRes, analyticsRes, mapRes] = await Promise.all([
      apiFetch<{ complaints: AdminComplaintItem[] }>(
        `/api/v1/admin/complaints?${params.toString()}`,
        {},
        false,
      ),
      apiFetch<{ analytics: AdminAnalytics }>(
        '/api/v1/admin/analytics',
        {},
        false,
      ),
      apiFetch<{ markers: AdminMapItem[] }>(
        '/api/v1/admin/map',
        {},
        false,
      ).catch(() => ({ markers: [] as AdminMapItem[] })),
    ])
    return {
      complaints: listRes.complaints,
      analytics: analyticsRes.analytics,
      mapItems: mapRes.markers ?? [],
    }
  }, [categoryFilter, debouncedSearch, statusFilter])

  const refreshNow = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchAdminSnapshot()
      setComplaints(data.complaints)
      setAnalytics(data.analytics)
      setMapItems(data.mapItems)
      setLastSyncedAt(new Date().toLocaleTimeString())
      setError(null)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load admin dashboard.',
      )
    } finally {
      setLoading(false)
    }
  }, [fetchAdminSnapshot])

  useEffect(() => {
    let active = true
    void fetchAdminSnapshot()
      .then((data) => {
        if (!active) return
        setComplaints(data.complaints)
        setAnalytics(data.analytics)
        setMapItems(data.mapItems)
        setLastSyncedAt(new Date().toLocaleTimeString())
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(
          err instanceof Error
            ? err.message
            : 'Could not load admin dashboard.',
        )
      })
    return () => {
      active = false
    }
  }, [fetchAdminSnapshot])

  useEffect(() => {
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      void refreshNow()
    }, 30000)
    return () => clearInterval(timer)
  }, [refreshNow])

  const handleStatusChange = async (id: string, status: ComplaintStatus) => {
    setError(null)
    setUpdatingId(id)
    try {
      const detail = statusNotes[id]?.trim() || undefined
      await apiFetch(
        `/api/v1/admin/complaints/${encodeURIComponent(id)}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status, detail }),
        },
        false,
      )
      setStatusNotes((prev) => ({ ...prev, [id]: '' }))
      await refreshNow()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status.')
    } finally {
      setUpdatingId(null)
    }
  }

  const markers: MapMarkerItem[] = useMemo(() => {
    return mapItems
      .filter((m) => m.latitude !== null && m.longitude !== null)
      .map((m) => ({
        id: m.id,
        latitude: m.latitude!,
        longitude: m.longitude!,
        label: `${m.reference_id} · ${m.city ?? t(`cat_${m.category_id}` as Message)}`,
        status: m.status,
      }))
  }, [mapItems, t])

  const mapCenter: [number, number] =
    markers[0] !== undefined
      ? [markers[0].longitude, markers[0].latitude]
      : [77.5946, 12.9716]

  const total = analytics?.totalComplaints ?? 0
  const resolved = analytics?.resolvedComplaints ?? 0
  const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0

  return (
    <div lang={locale} className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader title="Operations Admin Dashboard">
          <p>
            Live civic operations command center backed directly by PostgreSQL
            records. All citizen complaints and status updates sync
            automatically.
          </p>
        </PageHeader>
        <div className="flex flex-wrap items-center gap-2">
          {lastSyncedAt && (
            <Badge tone="success">Auto-sync · {lastSyncedAt}</Badge>
          )}
          <Button
            variant="outline"
            onClick={() => void refreshNow()}
            disabled={loading}
          >
            <RotateCcw size={16} aria-hidden="true" />
            <span>{loading ? 'Syncing…' : 'Refresh queue'}</span>
          </Button>
        </div>
      </div>

      {error && (
        <Alert tone="error" title="Admin API notice">
          {error}
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Total complaints',
            value: total,
            accent: 'border-primary',
            valueClass: 'text-primary',
          },
          {
            label: 'Open complaints',
            value: analytics?.openComplaints ?? 0,
            accent: 'border-accent',
            valueClass: 'text-primary',
          },
          {
            label: 'Resolved complaints',
            value: resolved,
            accent: 'border-success',
            valueClass: 'text-success',
          },
          {
            label: 'Resolution rate',
            value: `${resolutionRate}%`,
            accent: 'border-primary',
            valueClass: 'text-primary',
          },
        ].map((kpi) => (
          <Card key={kpi.label} className={`border-l-4 ${kpi.accent} p-5`}>
            <p className="text-xs font-semibold text-muted">{kpi.label}</p>
            <p className={`mt-2 text-3xl font-bold ${kpi.valueClass}`}>
              {kpi.value}
            </p>
          </Card>
        ))}
      </div>

      <div className="civic-grid items-start">
        <div className="civic-col-8 space-y-5">
          <div className="civic-panel space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                label="Search complaints"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Reference, title, or landmark"
              />
              <Select
                label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All statuses</option>
                {(Object.keys(statusTones) as ComplaintStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {t(`status_${st}` as Message)}
                  </option>
                ))}
              </Select>
              <Select
                label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="all">All categories</option>
                {complaintCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {t(`cat_${cat}` as Message)}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {loading && complaints.length === 0 ? (
            <div className="space-y-3">
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
          ) : complaints.length === 0 ? (
            <EmptyState title="No matching complaints">
              <p>
                Create a complaint in the citizen flow and it will appear here
                automatically.
              </p>
            </EmptyState>
          ) : (
            <div className="space-y-3">
              {complaints.map((item) => (
                <Card key={item.id} className="space-y-4 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h3 className="text-base font-semibold text-primary">
                        {item.reference} · {item.title}
                      </h3>
                      <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
                        <span>{t(`cat_${item.category}` as Message)}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={12} aria-hidden="true" />
                          {item.location}
                        </span>
                        {item.reportedDuration && (
                          <>
                            <span>·</span>
                            <span>{item.reportedDuration}</span>
                          </>
                        )}
                        <span>·</span>
                        <span>
                          {new Date(item.createdAt).toLocaleDateString()}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        tone={
                          item.urgency === 'emergency'
                            ? 'error'
                            : item.urgency === 'high'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {t(`urg_${item.urgency}` as Message)}
                      </Badge>
                      <StatusBadge status={item.status} />
                    </div>
                  </div>

                  {item.description && (
                    <p className="text-sm text-foreground">
                      {item.description}
                    </p>
                  )}

                  {item.evidence && (
                    <div className="space-y-2 rounded-lg border border-border p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-medium text-primary">
                          <FileText size={14} aria-hidden="true" />
                          {item.evidence.name}
                        </span>
                        <Button
                          variant="outline"
                          onClick={() =>
                            setExpandedEvidence((prev) => ({
                              ...prev,
                              [item.id]: !prev[item.id],
                            }))
                          }
                        >
                          {expandedEvidence[item.id]
                            ? 'Hide photo'
                            : 'View evidence photo'}
                        </Button>
                      </div>
                      {expandedEvidence[item.id] && (
                        <img
                          src={`/api/v1/admin/complaints/${encodeURIComponent(item.id)}/evidence/${encodeURIComponent(item.evidence.id)}`}
                          alt={`Evidence for ${item.reference}`}
                          className="max-h-48 rounded-md border border-border object-contain"
                        />
                      )}
                    </div>
                  )}

                  {item.latestResponse && (
                    <p className="rounded-lg bg-background p-3 text-xs text-muted">
                      <strong>Latest note:</strong> {item.latestResponse}
                    </p>
                  )}

                  <div className="grid gap-3 border-t border-border pt-3 sm:grid-cols-2">
                    <Input
                      label={`Operator response for ${item.reference}`}
                      value={statusNotes[item.id] ?? ''}
                      onChange={(e) =>
                        setStatusNotes((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      placeholder="Add response for citizen timeline"
                    />
                    <Select
                      label={`Update status for ${item.reference}`}
                      value={item.status}
                      disabled={updatingId === item.id}
                      onChange={(e) =>
                        void handleStatusChange(
                          item.id,
                          e.target.value as ComplaintStatus,
                        )
                      }
                    >
                      {adminAllowedStatuses.map((st) => (
                        <option key={st} value={st}>
                          {t(`status_${st}` as Message)}
                        </option>
                      ))}
                    </Select>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        <div className="civic-col-4 space-y-5">
          <Card className="space-y-4 p-5">
            <h2 className="text-base font-semibold text-primary">
              Category distribution
            </h2>
            {analytics && Object.keys(analytics.byCategory).length > 0 ? (
              <div className="space-y-3">
                {Object.entries(analytics.byCategory).map(([cat, count]) => {
                  const pct = total > 0 ? Math.round((count / total) * 100) : 0
                  return (
                    <div key={cat} className="space-y-1 text-sm">
                      <div className="flex items-center justify-between">
                        <span>{t(`cat_${cat}` as Message)}</span>
                        <strong className="text-primary">{count}</strong>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-background">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="text-sm text-muted">
                No categorized complaints recorded yet.
              </p>
            )}
          </Card>

          <Card className="space-y-3 p-5">
            <h2 className="text-base font-semibold text-primary">
              Live incident map
            </h2>
            <InteractiveMap
              center={mapCenter}
              zoom={11}
              markers={markers}
              fallbackTitle={t('mapFallbackTitle')}
              fallbackDetail={t('mapFallbackDetail')}
            />
          </Card>
        </div>
      </div>
    </div>
  )
}
