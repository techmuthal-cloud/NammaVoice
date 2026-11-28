import { useState } from 'react'
import {
  ComplaintCard,
  type ComplaintSummary,
} from '@/components/complaints/ComplaintCard'
import { StatusTimeline } from '@/components/complaints/StatusTimeline'
import { EvidenceUploader } from '@/components/evidence/EvidenceUploader'
import { LocationPreview } from '@/components/location/LocationPreview'
import { Card, SectionHeader } from '@/components/ui/Feedback'
import { Input } from '@/components/ui/Fields'
import { Dialog } from '@/components/ui/Overlays'
import { Button } from '@/components/ui/Button'

const demoComplaint: ComplaintSummary = {
  reference: 'DEMO-024',
  category: 'Roads',
  title: 'Pothole near the bus stop',
  location: 'Jayanagar, Bengaluru',
  createdAt: '2026-11-27T05:00:00Z',
  status: 'inProgress',
  submissionMode: 'internal',
}

export function ComplaintExamples() {
  const [photo, setPhoto] = useState<File | null>(null)
  const [address, setAddress] = useState('8th Main Road, Jayanagar, Bengaluru')
  const [draft, setDraft] = useState(address)
  const [editing, setEditing] = useState(false)

  return (
    <section id="complaints" aria-labelledby="complaints-heading">
      <SectionHeader id="complaints-heading" title="Complaint tracking">
        <p>Example records and timeline events for component review.</p>
      </SectionHeader>
      <div className="gallery-grid">
        <div className="gallery-stack">
          <ComplaintCard complaint={demoComplaint} demonstration />
          <ComplaintCard
            complaint={{
              ...demoComplaint,
              reference: 'DEMO-025',
              category: 'Streetlights',
              title: 'Streetlight out on 4th Cross',
              location: 'Basavanagudi, Bengaluru',
              status: 'resolved',
              submissionMode: 'official',
            }}
            demonstration
          />
        </div>
        <Card className="gallery-stack">
          <h3 className="gallery-card-title">Status timeline</h3>
          <StatusTimeline
            label="Example complaint status timeline"
            events={[
              {
                id: 'one',
                status: 'created',
                timestamp: demoComplaint.createdAt,
              },
              {
                id: 'two',
                status: 'confirmed',
                timestamp: '2026-11-27T05:15:00Z',
              },
              {
                id: 'three',
                status: 'tracking',
                timestamp: '2026-11-27T05:20:00Z',
              },
              {
                id: 'four',
                status: 'inProgress',
                timestamp: '2026-11-28T05:00:00Z',
              },
            ]}
          />
        </Card>
        <LocationPreview
          address={address}
          landmark="Near the BMTC bus stop"
          status="manual"
          onEdit={() => {
            setDraft(address)
            setEditing(true)
          }}
        />
        <EvidenceUploader file={photo} onChange={setPhoto} />
      </div>
      <Dialog
        open={editing}
        onOpenChange={setEditing}
        title="Edit example location"
      >
        <form
          className="gallery-stack"
          onSubmit={(event) => {
            event.preventDefault()
            if (!draft.trim()) return
            setAddress(draft.trim())
            setEditing(false)
          }}
        >
          <Input
            label="Address"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            required
          />
          <Button type="submit" disabled={!draft.trim()}>
            Save location
          </Button>
        </form>
      </Dialog>
    </section>
  )
}
