import { MapPin, Mic } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ComplaintCard } from '@/components/complaints/ComplaintCard'
import {
  statusTones,
  type ComplaintStatus,
} from '@/components/complaints/status'
import { Button } from '@/components/ui/Button'
import { EmptyState, PageHeader, Skeleton } from '@/components/ui/Feedback'
import { Select } from '@/components/ui/Fields'
import { useLanguage } from '@/i18n/language'
import { useComplaintsStore } from '@/store/useComplaintsStore'
import { complaintCategories } from '@/types/complaint'

export function ComplaintsPage() {
  const { locale } = useLanguage()
  const navigate = useNavigate()
  const { complaints, loading, loadComplaints } = useComplaintsStore()
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')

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
        <PageHeader title="My Complaints">
          <p>Locally stored NammaVoice complaint records on this device.</p>
        </PageHeader>
        <Button variant="outline" onClick={() => navigate('/map')}>
          <MapPin size={16} aria-hidden="true" />
          <span>Complaint map</span>
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="all">All categories</option>
          {complaintCategories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </Select>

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

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No complaints found"
          action={
            <Button onClick={() => navigate('/report')}>
              <Mic size={16} aria-hidden="true" />
              <span>Report an issue</span>
            </Button>
          }
        >
          <p>You have not created any matching complaint records yet.</p>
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
                  category: item.category,
                  title: item.title,
                  location:
                    item.location.landmark ||
                    item.location.address ||
                    'Location recorded',
                  createdAt: item.createdAt,
                  status: item.status,
                  submissionMode: item.submissionMode,
                }}
              />
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
