import type { AdminAnalytics } from '@nammavoice/shared-types'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { StatusBadge } from '@/components/complaints/StatusBadge'
import {
  statusTones,
  type ComplaintStatus,
} from '@/components/complaints/status'
import { Alert, Card, EmptyState, PageHeader } from '@/components/ui/Feedback'
import { Input, Select } from '@/components/ui/Fields'
import { useLanguage } from '@/i18n/language'
import { apiFetch } from '@/services/api/apiClient'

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
  status: ComplaintStatus
  submissionMode: string
  urgency: string
  location: string
  createdAt: string
}

export function AdminPage() {
  const { locale } = useLanguage()
  const [adminToken, setAdminToken] = useState('')
  const [complaints, setComplaints] = useState<AdminComplaintItem[]>([])
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [error, setError] = useState<string | null>(null)

  const fetchAdminSnapshot = useCallback(async () => {
    if (!adminToken.trim()) {
      return { complaints: [], analytics: null }
    }
    const params = new URLSearchParams()
    if (statusFilter !== 'all') params.set('status', statusFilter)
    if (search.trim()) params.set('search', search.trim())

    const [listRes, analyticsRes] = await Promise.all([
      apiFetch<{ complaints: AdminComplaintItem[] }>(
        `/api/v1/admin/complaints?${params.toString()}`,
        { headers: { 'x-demo-admin-token': adminToken.trim() } },
        false,
      ),
      apiFetch<{ analytics: AdminAnalytics }>(
        '/api/v1/admin/analytics',
        { headers: { 'x-demo-admin-token': adminToken.trim() } },
        false,
      ),
    ])
    return {
      complaints: listRes.complaints,
      analytics: analyticsRes.analytics,
    }
  }, [adminToken, search, statusFilter])

  useEffect(() => {
    let active = true
    void fetchAdminSnapshot()
      .then((data) => {
        if (!active) return
        setComplaints(data.complaints)
        setAnalytics(data.analytics)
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

  const handleStatusChange = async (id: string, status: ComplaintStatus) => {
    setError(null)
    try {
      await apiFetch(
        `/api/v1/admin/complaints/${encodeURIComponent(id)}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'x-demo-admin-token': adminToken.trim(),
          },
          body: JSON.stringify({ status }),
        },
        false,
      )
      const data = await fetchAdminSnapshot()
      setComplaints(data.complaints)
      setAnalytics(data.analytics)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status.')
    }
  }

  return (
    <div lang={locale} className="mx-auto max-w-4xl space-y-6">
      <PageHeader title="Demonstration Admin Dashboard">
        <p>
          Database-backed demonstration view using PostgreSQL records (not
          authorized for production).
        </p>
      </PageHeader>

      <Alert tone="warning" title="Demonstration environment only">
        Demonstration admin is disabled by default. Enter a local operator token
        (configured via server environment) to inspect demo records.
      </Alert>

      <Card className="p-4">
        <Input
          label="Demonstration admin token"
          type="password"
          value={adminToken}
          onChange={(e) => setAdminToken(e.target.value)}
          placeholder="Enter local DEMO_ADMIN_TOKEN"
        />
      </Card>

      {error && (
        <Alert tone="error" title="Admin API notice">
          {error}
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-muted">Total complaints</p>
          <p className="mt-1 text-2xl font-bold text-primary">
            {analytics?.totalComplaints ?? 0}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted">Open complaints</p>
          <p className="mt-1 text-2xl font-bold text-primary">
            {analytics?.openComplaints ?? 0}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted">Resolved complaints</p>
          <p className="mt-1 text-2xl font-bold text-success">
            {analytics?.resolvedComplaints ?? 0}
          </p>
        </Card>
      </div>

      {analytics && Object.keys(analytics.byCategory).length > 0 && (
        <Card className="space-y-2 p-4">
          <h2 className="text-sm font-semibold text-primary">
            Category distribution
          </h2>
          <div className="flex flex-wrap gap-3 text-sm">
            {Object.entries(analytics.byCategory).map(([cat, count]) => (
              <span
                key={cat}
                className="rounded-lg border border-border px-3 py-1"
              >
                {cat}: <strong>{count}</strong>
              </span>
            ))}
          </div>
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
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
              {st}
            </option>
          ))}
        </Select>
      </div>

      {complaints.length === 0 ? (
        <EmptyState title="No matching complaints">
          <p>Create a complaint in the citizen flow to manage it here.</p>
        </EmptyState>
      ) : (
        <div className="space-y-3">
          {complaints.map((item) => (
            <Card key={item.id} className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Link
                    to={`/complaints/${item.id}`}
                    className="font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    {item.reference} · {item.title}
                  </Link>
                  <p className="text-xs text-muted">
                    {item.category} · {item.location}
                  </p>
                </div>
                <StatusBadge status={item.status} />
              </div>

              <div className="max-w-xs">
                <Select
                  label={`Update status for ${item.reference}`}
                  value={item.status}
                  onChange={(e) =>
                    void handleStatusChange(
                      item.id,
                      e.target.value as ComplaintStatus,
                    )
                  }
                >
                  {adminAllowedStatuses.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </Select>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
