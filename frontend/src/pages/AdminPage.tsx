import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { StatusBadge } from '@/components/complaints/StatusBadge'
import {
  statusTones,
  type ComplaintStatus,
} from '@/components/complaints/status'
import { Alert, Card, EmptyState, PageHeader } from '@/components/ui/Feedback'
import { Input, Select } from '@/components/ui/Fields'
import { useLanguage } from '@/i18n/language'
import { useComplaintsStore } from '@/store/useComplaintsStore'

const adminAllowedStatuses: ComplaintStatus[] = [
  'tracking',
  'acknowledged',
  'inProgress',
  'resolved',
]

export function AdminPage() {
  const { locale } = useLanguage()
  const { complaints, loadComplaints, updateComplaintStatus } =
    useComplaintsStore()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  useEffect(() => {
    void loadComplaints()
  }, [loadComplaints])

  const stats = useMemo(() => {
    const total = complaints.length
    const resolved = complaints.filter((c) => c.status === 'resolved').length
    const open = total - resolved
    const byCategory = complaints.reduce<Record<string, number>>((acc, c) => {
      acc[c.category] = (acc[c.category] ?? 0) + 1
      return acc
    }, {})
    return { total, open, resolved, byCategory }
  }, [complaints])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return complaints.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false
      if (!query) return true
      return (
        item.reference.toLowerCase().includes(query) ||
        item.title.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query) ||
        item.location.landmark.toLowerCase().includes(query) ||
        item.location.address.toLowerCase().includes(query)
      )
    })
  }, [complaints, search, statusFilter])

  return (
    <div lang={locale} className="mx-auto max-w-4xl space-y-6">
      <PageHeader title="Demonstration Admin Dashboard">
        <p>
          Local-only demonstration view using complaints created on this device.
        </p>
      </PageHeader>

      <Alert tone="warning" title="Demonstration environment only">
        This dashboard has no production authorization. Status updates are
        stored locally and do not represent official government actions.
      </Alert>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-muted">Total complaints</p>
          <p className="mt-1 text-2xl font-bold text-primary">{stats.total}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted">Open complaints</p>
          <p className="mt-1 text-2xl font-bold text-primary">{stats.open}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted">Resolved complaints</p>
          <p className="mt-1 text-2xl font-bold text-success">
            {stats.resolved}
          </p>
        </Card>
      </div>

      {Object.keys(stats.byCategory).length > 0 && (
        <Card className="space-y-2 p-4">
          <h2 className="text-sm font-semibold text-primary">
            Category distribution
          </h2>
          <div className="flex flex-wrap gap-3 text-sm">
            {Object.entries(stats.byCategory).map(([cat, count]) => (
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
          placeholder="Reference, title, category, or landmark"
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

      {filtered.length === 0 ? (
        <EmptyState title="No matching complaints">
          <p>Create a complaint in the citizen flow to manage it here.</p>
        </EmptyState>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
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
                    {item.category} ·{' '}
                    {item.location.landmark || item.location.address}
                  </p>
                </div>
                <StatusBadge status={item.status} />
              </div>

              <div className="max-w-xs">
                <Select
                  label={`Update status for ${item.reference}`}
                  value={item.status}
                  onChange={(e) =>
                    void updateComplaintStatus(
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
