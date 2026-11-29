import { MapPin } from '@/components/ui/Icon'
import { useLanguage } from '@/i18n/language'
import { Button } from '@/components/ui/Button'
import { Badge, Card } from '@/components/ui/Feedback'

export function LocationPreview({
  address,
  landmark,
  status,
  onEdit,
}: {
  address?: string
  landmark?: string
  status: 'gps' | 'manual' | 'unavailable'
  onEdit?: () => void
}) {
  const { t, locale } = useLanguage()
  return (
    <Card className="location-preview">
      <div className="panel-heading">
        <MapPin size={19} aria-hidden="true" />
        <h3 lang={locale}>{t('location')}</h3>
      </div>
      <div>
        <Badge tone={status === 'gps' ? 'success' : 'neutral'}>
          <span lang={locale}>{t(status)}</span>
        </Badge>
      </div>
      {address && <p>{address}</p>}
      {landmark && (
        <p>
          <strong lang={locale}>{t('landmark')}</strong> · {landmark}
        </p>
      )}
      {onEdit && (
        <Button variant="outline" onClick={onEdit} lang={locale}>
          {t('editLocation')}
        </Button>
      )}
    </Card>
  )
}
