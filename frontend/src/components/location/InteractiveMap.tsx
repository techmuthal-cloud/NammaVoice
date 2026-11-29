import { MapPin } from '@/components/ui/Icon'
import { useEffect, useRef, useState } from 'react'
import { Alert } from '@/components/ui/Feedback'
import { useLanguage } from '@/i18n/language'

function readCssToken(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback
  const val = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim()
  return val || fallback
}

export interface MapMarkerItem {
  id: string
  latitude: number
  longitude: number
  label: string
  status?: string
}

interface InteractiveMapProps {
  center: [number, number] // [longitude, latitude]
  zoom?: number
  marker?: [number, number] | null
  draggableMarker?: boolean
  onMarkerChange?: (lat: number, lng: number) => void
  markers?: MapMarkerItem[]
  onSelectMarker?: (id: string) => void
  fallbackTitle: string
  fallbackDetail: string
}

export function InteractiveMap({
  center,
  zoom = 13,
  marker,
  draggableMarker = false,
  onMarkerChange,
  markers,
  onSelectMarker,
  fallbackTitle,
  fallbackDetail,
}: InteractiveMapProps) {
  const { locale } = useLanguage()
  const containerRef = useRef<HTMLDivElement>(null)
  const [mapFailed, setMapFailed] = useState(false)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let disposed = false
    let mapInstance: import('maplibre-gl').Map | null = null

    async function initMap() {
      try {
        const maplibregl = await import('maplibre-gl')
        await import('maplibre-gl/dist/maplibre-gl.css')
        if (disposed || !container) return

        const map = new maplibregl.Map({
          container,
          style: {
            version: 8,
            sources: {
              osm: {
                type: 'raster',
                tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
                tileSize: 256,
                attribution: '© OpenStreetMap contributors',
              },
            },
            layers: [
              {
                id: 'osm-tiles',
                type: 'raster',
                source: 'osm',
              },
            ],
          },
          center,
          zoom,
        })

        map.addControl(
          new maplibregl.NavigationControl({ showCompass: false }),
          'top-right',
        )

        if (marker) {
          const pin = new maplibregl.Marker({
            color: readCssToken('--primary', 'currentColor'),
            draggable: draggableMarker,
          })
            .setLngLat(marker)
            .addTo(map)

          if (draggableMarker && onMarkerChange) {
            pin.on('dragend', () => {
              const lngLat = pin.getLngLat()
              onMarkerChange(lngLat.lat, lngLat.lng)
            })
            map.on('click', (e: { lngLat: { lat: number; lng: number } }) => {
              pin.setLngLat(e.lngLat)
              onMarkerChange(e.lngLat.lat, e.lngLat.lng)
            })
          }
        }

        if (markers && markers.length > 0) {
          const resolvedColor = readCssToken('--success', 'green')
          const progressColor = readCssToken('--accent', 'orange')
          const openColor = readCssToken('--error', 'red')
          for (const item of markers) {
            const color =
              item.status === 'resolved'
                ? resolvedColor
                : item.status === 'inProgress'
                  ? progressColor
                  : openColor
            const m = new maplibregl.Marker({ color })
              .setLngLat([item.longitude, item.latitude])
              .addTo(map)
            m.getElement().addEventListener('click', () => {
              onSelectMarker?.(item.id)
            })
          }
        }

        map.on('error', () => {
          // Tile network failure is non-fatal; only WebGL failure triggers fallback
        })

        mapInstance = map
      } catch {
        if (!disposed) {
          setMapFailed(true)
        }
      }
    }

    void initMap()

    return () => {
      disposed = true
      mapInstance?.remove()
    }
    // Re-initialize when center or marker list changes meaningfully
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center[0], center[1], markers?.length])

  if (mapFailed) {
    return (
      <div
        lang={locale}
        className="rounded-xl border border-border bg-surface p-4"
      >
        <Alert tone="warning" title={fallbackTitle}>
          {fallbackDetail}
        </Alert>
        {marker && (
          <p className="mt-3 flex items-center gap-2 text-xs text-muted">
            <MapPin size={14} aria-hidden="true" />
            <span>
              {marker[1].toFixed(5)}, {marker[0].toFixed(5)}
            </span>
          </p>
        )}
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      aria-label="Interactive complaint map"
      className="h-64 w-full overflow-hidden rounded-xl border border-border bg-muted/10 sm:h-72"
    />
  )
}
