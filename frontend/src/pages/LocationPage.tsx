import type {
  JurisdictionStatus,
  LocationSearchResult,
} from '@nammavoice/shared-types'
import { ArrowLeft, ArrowRight, Crosshair, Search } from '@/components/ui/Icon'
import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { EvidenceUploader } from '@/components/evidence/EvidenceUploader'
import { InteractiveMap } from '@/components/location/InteractiveMap'
import { Button } from '@/components/ui/Button'
import {
  Alert,
  Badge,
  Card,
  PageHeader,
  Spinner,
} from '@/components/ui/Feedback'
import { Input } from '@/components/ui/Fields'
import { useLanguage } from '@/i18n/language'
import type { Message } from '@/i18n/messages'
import { apiFetch } from '@/services/api/apiClient'
import {
  deleteEvidenceFile,
  loadEvidenceFile,
  saveEvidenceFile,
} from '@/services/evidenceStorage'
import { useDraftStore } from '@/store/useDraftStore'

const DEFAULT_CENTER: [number, number] = [77.5946, 12.9716] // Bengaluru

export function LocationPage() {
  const { locale, t } = useLanguage()
  const navigate = useNavigate()
  const { draft, updateLocation, confirmLocation, setEvidence } =
    useDraftStore()

  const [searchQuery, setSearchQuery] = useState('')
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchResults, setSearchResults] = useState<LocationSearchResult[]>([])
  const [searchError, setSearchError] = useState<string | null>(null)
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

  const resolveReverseAndJurisdiction = async (
    latitude: number,
    longitude: number,
  ) => {
    try {
      const res = await apiFetch<{
        location: {
          address?: string
          landmark?: string
          city: string
          district: string
          state: string
          postalCode?: string
          jurisdictionStatus: JurisdictionStatus
        }
      }>(
        '/api/v1/locations/reverse',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ latitude, longitude }),
        },
        false,
      )
      const currentAddress = draft.location.address.trim()
      const shouldFillAddress =
        !currentAddress || currentAddress.startsWith('GPS ')
      updateLocation({
        address:
          shouldFillAddress && res.location.address
            ? res.location.address
            : draft.location.address,
        landmark:
          !draft.location.landmark.trim() && res.location.landmark
            ? res.location.landmark
            : draft.location.landmark,
        city: res.location.city || undefined,
        district: res.location.district || undefined,
        state: res.location.state || undefined,
        postalCode: res.location.postalCode || undefined,
        jurisdictionStatus: res.location.jurisdictionStatus,
      })
    } catch {
      // Offline / API error preserves manual location entry
    }
  }

  const handleSearch = async () => {
    const q = searchQuery.trim()
    if (q.length < 2) return
    setSearchError(null)
    setSearchLoading(true)
    try {
      const res = await apiFetch<{ results: LocationSearchResult[] }>(
        `/api/v1/locations/search?q=${encodeURIComponent(q)}`,
        {},
        false,
      )
      setSearchResults(res.results)
      if (res.results.length === 0) {
        setSearchError(t('unavailable'))
      }
    } catch {
      setSearchError(t('mapFallbackDetail'))
    } finally {
      setSearchLoading(false)
    }
  }

  const applySearchResult = (item: LocationSearchResult) => {
    updateLocation({
      mode: 'map',
      latitude: item.latitude,
      longitude: item.longitude,
      address: item.address,
      landmark: item.landmark,
      city: item.city,
      district: item.district,
      state: item.state,
      postalCode: item.postalCode,
      jurisdictionStatus: 'confirmed',
    })
    setSearchResults([])
  }

  const handleUseCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGpsError(t('mapFallbackDetail'))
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
          jurisdictionStatus: 'candidate',
        })
        void resolveReverseAndJurisdiction(latitude, longitude).finally(() => {
          setGpsLoading(false)
        })
      },
      () => {
        setGpsLoading(false)
        setGpsError(t('mapFallbackDetail'))
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const handleMarkerChange = (lat: number, lng: number) => {
    updateLocation({
      mode: 'map',
      latitude: lat,
      longitude: lng,
      jurisdictionStatus: 'candidate',
    })
    void resolveReverseAndJurisdiction(lat, lng)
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
      setEvidenceStorageError(t('invalidImage'))
    }
  }

  const mapCenter: [number, number] =
    draft.location.longitude !== undefined &&
    draft.location.latitude !== undefined
      ? [draft.location.longitude, draft.location.latitude]
      : DEFAULT_CENTER

  const jurisdictionStatus: JurisdictionStatus =
    draft.location.city && draft.location.state
      ? draft.location.jurisdictionStatus === 'unknown'
        ? 'candidate'
        : (draft.location.jurisdictionStatus ?? 'candidate')
      : 'unknown'

  const canConfirm =
    draft.location.address.trim().length > 0 ||
    draft.location.landmark.trim().length > 0 ||
    (draft.location.latitude !== undefined &&
      draft.location.longitude !== undefined)

  const handleConfirm = () => {
    if (draft.location.city && draft.location.state) {
      updateLocation({ jurisdictionStatus: 'confirmed' })
    }
    confirmLocation()
    navigate('/report/review')
  }

  return (
    <div lang={locale} className="space-y-6">
      <PageHeader title={t('locationTitle')}>
        <p>{t('locationSubtitle')}</p>
      </PageHeader>

      <div className="civic-grid items-start">
        <div className="civic-col-7 space-y-5">
          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  label={t('searchLocationPlaceholder')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      void handleSearch()
                    }
                  }}
                  placeholder={t('searchLocationPlaceholder')}
                />
              </div>
              <Button
                variant="secondary"
                onClick={() => void handleSearch()}
                disabled={searchLoading || searchQuery.trim().length < 2}
              >
                {searchLoading ? (
                  <Spinner label={t('processing')} />
                ) : (
                  <Search size={16} aria-hidden="true" />
                )}
                <span>{t('searchBtn')}</span>
              </Button>
            </div>

            {searchError && (
              <Alert tone="warning" title={t('location')}>
                {searchError}
              </Alert>
            )}

            {searchResults.length > 0 && (
              <ul
                aria-label={t('searchBtn')}
                className="divide-y divide-border rounded-xl border border-border bg-surface"
              >
                {searchResults.map((item) => (
                  <li key={item.label}>
                    <button
                      type="button"
                      onClick={() => applySearchResult(item)}
                      className="w-full px-4 py-3 text-left text-sm hover:bg-muted/10"
                    >
                      <strong className="block text-primary">
                        {item.label}
                      </strong>
                      <span className="text-xs text-muted">
                        {item.landmark}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <InteractiveMap
              center={mapCenter}
              marker={
                draft.location.longitude !== undefined &&
                draft.location.latitude !== undefined
                  ? [draft.location.longitude, draft.location.latitude]
                  : mapCenter
              }
              draggableMarker
              onMarkerChange={handleMarkerChange}
              fallbackTitle={t('mapFallbackTitle')}
              fallbackDetail={t('mapFallbackDetail')}
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button
                variant="outline"
                onClick={handleUseCurrentLocation}
                disabled={gpsLoading}
              >
                {gpsLoading ? (
                  <Spinner label={t('processing')} />
                ) : (
                  <Crosshair size={18} aria-hidden="true" />
                )}
                <span>{t('useCurrentLocation')}</span>
              </Button>
              {draft.location.accuracy !== undefined && (
                <span className="text-xs text-muted">
                  ±{draft.location.accuracy} m
                </span>
              )}
            </div>

            {gpsError && (
              <Alert tone="warning" title={t('manual')}>
                {gpsError}
              </Alert>
            )}
          </Card>
        </div>

        <div className="civic-col-5 space-y-5">
          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-primary">
                {t('selectedLocationLabel')}
              </h2>
              <Badge
                tone={
                  jurisdictionStatus === 'confirmed' ? 'success' : 'neutral'
                }
              >
                {t('jurisdictionLabel')}:{' '}
                {t(`jurisdiction_${jurisdictionStatus}` as Message)}
              </Badge>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label={t('cityLabel')}
                value={draft.location.city ?? ''}
                onChange={(e) =>
                  updateLocation({
                    city: e.target.value,
                    jurisdictionStatus:
                      e.target.value && draft.location.state
                        ? 'candidate'
                        : 'unknown',
                  })
                }
                placeholder="Bengaluru / Mysuru"
              />
              <Input
                label={t('stateLabel')}
                value={draft.location.state ?? ''}
                onChange={(e) =>
                  updateLocation({
                    state: e.target.value,
                    jurisdictionStatus:
                      draft.location.city && e.target.value
                        ? 'candidate'
                        : 'unknown',
                  })
                }
                placeholder="Karnataka"
              />
            </div>

            <Input
              label={t('addressLabel')}
              value={draft.location.address}
              onChange={(e) =>
                updateLocation({
                  mode: draft.location.mode === 'gps' ? 'gps' : 'manual',
                  address: e.target.value,
                })
              }
              placeholder="4th Cross, Indiranagar, Bengaluru"
            />

            <Input
              label={t('landmarkLabel')}
              value={draft.location.landmark}
              onChange={(e) =>
                updateLocation({
                  mode: draft.location.mode === 'gps' ? 'gps' : 'manual',
                  landmark: e.target.value,
                })
              }
              placeholder="Government Primary School"
            />
          </Card>

          {evidenceStorageError && (
            <Alert tone="warning" title={t('evidence')}>
              {evidenceStorageError}
            </Alert>
          )}

          <EvidenceUploader file={evidenceFile} onChange={handlePhotoChange} />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="ghost" onClick={() => navigate('/report')}>
              <ArrowLeft size={16} aria-hidden="true" />
              <span>{t('backToReport')}</span>
            </Button>
            <Button onClick={handleConfirm} disabled={!canConfirm}>
              <span>{t('confirmLocationBtn')}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
