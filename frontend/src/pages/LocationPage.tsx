import { ArrowLeft, ArrowRight, Crosshair } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { EvidenceUploader } from '@/components/evidence/EvidenceUploader'
import { LocationPreview } from '@/components/location/LocationPreview'
import { Button } from '@/components/ui/Button'
import { Alert, Card, PageHeader, Spinner } from '@/components/ui/Feedback'
import { Input } from '@/components/ui/Fields'
import { useLanguage } from '@/i18n/language'
import {
  deleteEvidenceFile,
  loadEvidenceFile,
  saveEvidenceFile,
} from '@/services/evidenceStorage'
import { useDraftStore } from '@/store/useDraftStore'

export function LocationPage() {
  const { locale } = useLanguage()
  const navigate = useNavigate()
  const { draft, updateLocation, confirmLocation, setEvidence } =
    useDraftStore()

  const [gpsLoading, setGpsLoading] = useState(false)
  const [gpsError, setGpsError] = useState<string | null>(null)
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null)
  const [evidenceStorageError, setEvidenceStorageError] = useState<
    string | null
  >(null)

  useEffect(() => {
    let active = true
    if (draft.evidence?.id) {
      void loadEvidenceFile(draft.evidence.id).then((file) => {
        if (active && file) setEvidenceFile(file)
      })
    }
    return () => {
      active = false
    }
  }, [draft.evidence?.id])

  if (!draft.description.trim() && !draft.originalTranscript.trim()) {
    return <Navigate to="/report" replace />
  }

  const handleUseCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGpsError(
        'Geolocation is not supported in this browser. Enter address or landmark manually below.',
      )
      return
    }
    setGpsLoading(true)
    setGpsError(null)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords
        updateLocation({
          mode: 'gps',
          latitude,
          longitude,
          accuracy: Math.round(accuracy),
          address:
            draft.location.address ||
            `GPS ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
        })
        setGpsLoading(false)
      },
      (err) => {
        setGpsLoading(false)
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError(
            'Location permission was denied. Please enter your address or nearby landmark manually.',
          )
        } else {
          setGpsError(
            'Could not determine GPS location. Please enter your address or landmark manually.',
          )
        }
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const handlePhotoChange = async (file: File | null) => {
    setEvidenceStorageError(null)
    if (!file) {
      if (draft.evidence?.id) {
        await deleteEvidenceFile(draft.evidence.id)
      }
      setEvidenceFile(null)
      setEvidence(null)
      return
    }
    const id = `ev-${draft.id}`
    try {
      await saveEvidenceFile(id, file)
      setEvidenceFile(file)
      setEvidence({
        id,
        name: file.name,
        type: file.type,
        size: file.size,
        createdAt: new Date().toISOString(),
      })
    } catch {
      setEvidenceStorageError(
        'Could not save photo in local IndexedDB. You can still submit without photo evidence.',
      )
    }
  }

  const canConfirm =
    draft.location.address.trim().length > 0 ||
    draft.location.landmark.trim().length > 0 ||
    (draft.location.latitude !== undefined &&
      draft.location.longitude !== undefined)

  const handleConfirm = () => {
    confirmLocation()
    navigate('/report/review')
  }

  return (
    <div lang={locale} className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Confirm location & evidence">
        <p>
          Use GPS or enter a landmark and address manually. Map access is
          optional.
        </p>
      </PageHeader>

      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="secondary"
            onClick={handleUseCurrentLocation}
            disabled={gpsLoading}
          >
            {gpsLoading ? (
              <Spinner label="Detecting GPS location" />
            ) : (
              <Crosshair size={18} aria-hidden="true" />
            )}
            <span>Use current location</span>
          </Button>
          {draft.location.accuracy !== undefined && (
            <span className="text-xs text-muted">
              Accuracy: ±{draft.location.accuracy} m
            </span>
          )}
        </div>

        {gpsError && (
          <Alert tone="warning" title="Manual location fallback">
            {gpsError}
          </Alert>
        )}

        <Input
          label="Street, area, or address"
          value={draft.location.address}
          onChange={(e) =>
            updateLocation({
              mode: draft.location.mode === 'gps' ? 'gps' : 'manual',
              address: e.target.value,
            })
          }
          placeholder="Example: 4th Cross, Indiranagar, Bengaluru"
        />

        <Input
          label="Nearby landmark"
          value={draft.location.landmark}
          onChange={(e) =>
            updateLocation({
              mode: draft.location.mode === 'gps' ? 'gps' : 'manual',
              landmark: e.target.value,
            })
          }
          placeholder="Example: Near Government Primary School"
        />

        {draft.location.latitude !== undefined &&
          draft.location.longitude !== undefined && (
            <p className="text-xs text-muted">
              Coordinates: {draft.location.latitude.toFixed(5)},{' '}
              {draft.location.longitude.toFixed(5)}
            </p>
          )}
      </Card>

      <LocationPreview
        address={draft.location.address || undefined}
        landmark={draft.location.landmark || undefined}
        status={draft.location.mode}
      />

      {evidenceStorageError && (
        <Alert tone="warning" title="Photo storage notice">
          {evidenceStorageError}
        </Alert>
      )}

      <EvidenceUploader file={evidenceFile} onChange={handlePhotoChange} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => navigate('/report')}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to report</span>
        </Button>
        <Button onClick={handleConfirm} disabled={!canConfirm}>
          <span>Confirm location & review</span>
          <ArrowRight size={16} aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
