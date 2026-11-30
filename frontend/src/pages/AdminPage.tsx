import type {
  AdminAnalytics,
  ComplaintCategory,
  EvidenceMetadata,
  OperatorProfile,
} from '@nammavoice/shared-types'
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
import {
  FileText,
  MapPin,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from '@/components/ui/Icon'
import { useLanguage } from '@/i18n/language'
import type { Message } from '@/i18n/messages'
import { apiFetch } from '@/services/api/apiClient'
import { complaintCategories } from '@/types/complaint'

const adminAllowedStatuses: ComplaintStatus[] = [
  'underReview',
  'assigned',
  'tracking',
  'acknowledged',
  'inProgress',
  'resolved',
  'closed',
  'rejected',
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
  assignedDepartment?: string | null
  serviceDeadlineAt?: string | null
  escalatedAt?: string | null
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

interface AuditEntry {
  id: string
  actorType: string
  actorId: string | null
  actorRole: string | null
  action: string
  targetId: string | null
  createdAt: string
}

export function AdminPage() {
  const { locale, t } = useLanguage()
  const [operator, setOperator] = useState<OperatorProfile | null>(null)
  const [csrfToken, setCsrfToken] = useState<string | null>(null)
  const [demoToken, setDemoToken] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [authMode, setAuthMode] = useState<'login' | 'token'>('token')

  const [complaints, setComplaints] = useState<AdminComplaintItem[]>([])
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null)
  const [mapItems, setMapItems] = useState<AdminMapItem[]>([])
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([])
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusNotes, setStatusNotes] = useState<Record<string, string>>({})
  const [assignDepts, setAssignDepts] = useState<
    Record<string, ComplaintCategory>
  >({})
  const [evidenceUrls, setEvidenceUrls] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250)
    return () => clearTimeout(timer)
  }, [search])

  // Check if a DB-backed operator HttpOnly session cookie is already active
  useEffect(() => {
    let active = true
    void apiFetch<{ operator: OperatorProfile; csrfToken: string | null }>(
      '/api/v1/admin/auth/me',
      {},
      false,
    )
      .then((res) => {
        if (!active) return
        setOperator(res.operator)
        setCsrfToken(res.csrfToken)
        setError(null)
      })
      .catch(() => {
        // Not signed in via operator cookie yet — operator enters credentials or local token
      })
    return () => {
      active = false
    }
  }, [])

  const buildAuthHeaders = useCallback(
    (includeJson = false): Record<string, string> => {
      const headers: Record<string, string> = {}
      if (includeJson) headers['Content-Type'] = 'application/json'
      if (csrfToken) headers['x-csrf-token'] = csrfToken
      if (demoToken.trim()) headers['x-demo-admin-token'] = demoToken.trim()
      return headers
    },
    [csrfToken, demoToken],
  )

  const hasAuth = Boolean(operator || demoToken.trim())

  const fetchAdminSnapshot = useCallback(async () => {
    if (!hasAuth) {
      return {
        complaints: [],
        analytics: null,
        mapItems: [],
        auditLogs: [],
      }
    }
    const headers = buildAuthHeaders(false)
    const params = new URLSearchParams()
    if (statusFilter !== 'all') params.set('status', statusFilter)
    if (categoryFilter !== 'all') params.set('category', categoryFilter)
    if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim())

    const [listRes, analyticsRes, mapRes, auditRes] = await Promise.all([
      apiFetch<{ complaints: AdminComplaintItem[] }>(
        `/api/v1/admin/complaints?${params.toString()}`,
        { headers },
        false,
      ),
      apiFetch<{ analytics: AdminAnalytics }>(
        '/api/v1/admin/analytics',
        { headers },
        false,
      ),
      apiFetch<{ markers: AdminMapItem[] }>(
        '/api/v1/admin/map',
        { headers },
        false,
      ).catch(() => ({ markers: [] as AdminMapItem[] })),
      apiFetch<{ auditLogs: AuditEntry[] }>(
        '/api/v1/admin/audit-logs',
        { headers },
        false,
      ).catch(() => ({ auditLogs: [] as AuditEntry[] })),
    ])
    return {
      complaints: listRes.complaints,
      analytics: analyticsRes.analytics,
      mapItems: mapRes.markers ?? [],
      auditLogs: auditRes.auditLogs ?? [],
    }
  }, [buildAuthHeaders, categoryFilter, debouncedSearch, hasAuth, statusFilter])

  const refreshNow = useCallback(async () => {
    if (!hasAuth) return
    setLoading(true)
    try {
      const data = await fetchAdminSnapshot()
      setComplaints(data.complaints)
      setAnalytics(data.analytics)
      setMapItems(data.mapItems)
      setAuditLogs(data.auditLogs)
      setLastSyncedAt(new Date().toLocaleTimeString())
      setError(null)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load admin dashboard.',
      )
    } finally {
      setLoading(false)
    }
  }, [fetchAdminSnapshot, hasAuth])

  useEffect(() => {
    if (!hasAuth) return
    let active = true
    void fetchAdminSnapshot()
      .then((data) => {
        if (!active) return
        setComplaints(data.complaints)
        setAnalytics(data.analytics)
        setMapItems(data.mapItems)
        setAuditLogs(data.auditLogs)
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
  }, [fetchAdminSnapshot, hasAuth])

  useEffect(() => {
    if (!hasAuth) return
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      void refreshNow()
    }, 30000)
    return () => clearInterval(timer)
  }, [hasAuth, refreshNow])

  const handleOperatorLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      const res = await apiFetch<{
        operator: OperatorProfile
        csrfToken: string
      }>(
        '/api/v1/admin/auth/login',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        },
        false,
      )
      setOperator(res.operator)
      setCsrfToken(res.csrfToken)
      setPassword('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.')
    }
  }

  const handleLogout = async () => {
    try {
      await apiFetch(
        '/api/v1/admin/auth/logout',
        { method: 'POST', headers: buildAuthHeaders(false) },
        false,
      )
    } catch {
      // ignore logout error
    }
    setOperator(null)
    setCsrfToken(null)
    setDemoToken('')
    setComplaints([])
    setAnalytics(null)
    setMapItems([])
    setAuditLogs([])
    setLastSyncedAt(null)
  }

  const handleStatusChange = async (id: string, status: ComplaintStatus) => {
    setError(null)
    setUpdatingId(id)
    try {
      const detail = statusNotes[id]?.trim() || undefined
      await apiFetch(
        `/api/v1/admin/complaints/${encodeURIComponent(id)}/status`,
        {
          method: 'PATCH',
          headers: buildAuthHeaders(true),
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

  const handleAssign = async (id: string, defaultCat: ComplaintCategory) => {
    setError(null)
    setUpdatingId(id)
    try {
      const department = assignDepts[id] ?? defaultCat
      await apiFetch(
        `/api/v1/admin/complaints/${encodeURIComponent(id)}/assign`,
        {
          method: 'PATCH',
          headers: buildAuthHeaders(true),
          body: JSON.stringify({
            department,
            serviceDeadlineHours: 72,
          }),
        },
        false,
      )
      await refreshNow()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not assign.')
    } finally {
      setUpdatingId(null)
    }
  }

  const handleEscalate = async (id: string) => {
    setError(null)
    setUpdatingId(id)
    try {
      const reason =
        statusNotes[id]?.trim() || 'Escalated for priority operator review'
      await apiFetch(
        `/api/v1/admin/complaints/${encodeURIComponent(id)}/escalate`,
        {
          method: 'POST',
          headers: buildAuthHeaders(true),
          body: JSON.stringify({ reason }),
        },
        false,
      )
      setStatusNotes((prev) => ({ ...prev, [id]: '' }))
      await refreshNow()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not escalate.')
    } finally {
      setUpdatingId(null)
    }
  }

  const handleLoadEvidence = async (
    complaintId: string,
    evidenceId: string,
  ) => {
    try {
      const res = await fetch(
        `/api/v1/admin/complaints/${encodeURIComponent(complaintId)}/evidence/${encodeURIComponent(evidenceId)}`,
        { headers: buildAuthHeaders(false), credentials: 'include' },
      )
      if (!res.ok) return
      const blob = await res.blob()
      const objectUrl = URL.createObjectURL(blob)
      setEvidenceUrls((prev) => ({ ...prev, [complaintId]: objectUrl }))
    } catch {
      // Ignore transient preview errors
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
            Protected civic operations command center (demo operator accounts —
            not official government logins).
          </p>
        </PageHeader>
        <div className="flex flex-wrap items-center gap-2">
          {lastSyncedAt && hasAuth && !error && (
            <Badge tone="success">Synced · {lastSyncedAt}</Badge>
          )}
          <Button
            variant="outline"
            onClick={() => void refreshNow()}
            disabled={!hasAuth || loading}
          >
            <RotateCcw size={16} aria-hidden="true" />
            <span>{loading ? 'Syncing…' : 'Refresh queue'}</span>
          </Button>
          {hasAuth && (
            <Button variant="ghost" onClick={() => void handleLogout()}>
              Sign out
            </Button>
          )}
        </div>
      </div>

      <Card className="space-y-4 p-5">
        {operator ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="flex items-center gap-2 text-primary font-medium">
              <ShieldCheck size={18} aria-hidden="true" />
              <span>
                {operator.displayName} · Role: {operator.role} (Demo operator)
              </span>
            </div>
            {operator.departmentId && (
              <Badge tone="neutral">
                Scope: {t(`cat_${operator.departmentId}` as Message)}
              </Badge>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm text-muted">
                <ShieldAlert size={18} aria-hidden="true" />
                <span>
                  Server authorization required (HTTP 401/403 when
                  unauthenticated)
                </span>
              </div>
              <div className="flex gap-2">
                <Button
                  variant={authMode === 'login' ? 'primary' : 'outline'}
                  onClick={() => setAuthMode('login')}
                >
                  Operator sign-in
                </Button>
                <Button
                  variant={authMode === 'token' ? 'primary' : 'outline'}
                  onClick={() => setAuthMode('token')}
                >
                  Local server token
                </Button>
              </div>
            </div>

            {authMode === 'login' ? (
              <form
                onSubmit={(e) => void handleOperatorLogin(e)}
                className="grid gap-3 sm:grid-cols-3 sm:items-end"
              >
                <Input
                  label="Operator username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                />
                <Input
                  label="Password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                />
                <Button
                  type="submit"
                  disabled={!username.trim() || password.length < 8}
                >
                  Sign in
                </Button>
              </form>
            ) : (
              <Input
                label="Operator access token"
                type="password"
                value={demoToken}
                onChange={(e) => setDemoToken(e.target.value)}
                placeholder="Enter server DEMO_ADMIN_TOKEN"
              />
            )}
          </div>
        )}
      </Card>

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
                {hasAuth
                  ? 'Submit a complaint in the citizen flow to triage it here.'
                  : 'Sign in with a provisioned demo operator account or server DEMO_ADMIN_TOKEN to inspect citizen records.'}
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
                      {item.escalatedAt && (
                        <Badge tone="error">Escalated</Badge>
                      )}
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

                  {item.serviceDeadlineAt && (
                    <p className="text-xs text-muted">
                      Proposed target:{' '}
                      {new Date(item.serviceDeadlineAt).toLocaleString()}
                      {item.assignedDepartment
                        ? ` · Queue: ${t(`cat_${item.assignedDepartment}` as Message)}`
                        : ''}
                    </p>
                  )}

                  {item.evidence && (
                    <div className="space-y-2 rounded-lg border border-border p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-medium text-primary">
                          <FileText size={14} aria-hidden="true" />
                          {item.evidence.name}
                        </span>
                        {!evidenceUrls[item.id] && (
                          <Button
                            variant="outline"
                            onClick={() =>
                              void handleLoadEvidence(
                                item.id,
                                item.evidence!.id,
                              )
                            }
                          >
                            View evidence photo
                          </Button>
                        )}
                      </div>
                      {evidenceUrls[item.id] && (
                        <img
                          src={evidenceUrls[item.id]}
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
                      placeholder="Add response or rejection explanation"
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

                  <div className="flex flex-wrap items-end justify-between gap-3 border-t border-border pt-3">
                    <div className="flex flex-wrap items-end gap-2">
                      <Select
                        label={`Assign queue for ${item.reference}`}
                        value={
                          assignDepts[item.id] ??
                          (item.category as ComplaintCategory)
                        }
                        onChange={(e) =>
                          setAssignDepts((prev) => ({
                            ...prev,
                            [item.id]: e.target.value as ComplaintCategory,
                          }))
                        }
                      >
                        {complaintCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {t(`cat_${cat}` as Message)}
                          </option>
                        ))}
                      </Select>
                      <Button
                        variant="outline"
                        disabled={updatingId === item.id}
                        onClick={() =>
                          void handleAssign(
                            item.id,
                            item.category as ComplaintCategory,
                          )
                        }
                      >
                        Assign (72h target)
                      </Button>
                    </div>
                    <Button
                      variant="ghost"
                      disabled={updatingId === item.id}
                      onClick={() => void handleEscalate(item.id)}
                    >
                      Escalate
                    </Button>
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

          {auditLogs.length > 0 && (
            <Card className="space-y-3 p-5">
              <h2 className="text-base font-semibold text-primary">
                Recent audit log
              </h2>
              <ul className="space-y-2 text-xs text-muted">
                {auditLogs.slice(0, 8).map((entry) => (
                  <li key={entry.id} className="border-b border-border pb-2">
                    <strong className="text-foreground">{entry.action}</strong>{' '}
                    · {entry.actorRole ?? entry.actorType} ·{' '}
                    {new Date(entry.createdAt).toLocaleTimeString()}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
