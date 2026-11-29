import { FileText } from '@/components/ui/Icon'
import { useLanguage } from '@/i18n/language'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Fields'
import { Card } from '@/components/ui/Feedback'

export function TranscriptPanel({
  text,
  interim,
  onChange,
  onRetry,
  lang,
}: {
  text: string
  interim?: string
  onChange?: (text: string) => void
  onRetry?: () => void
  lang?: string
}) {
  const { t, locale } = useLanguage()
  return (
    <Card className="transcript-panel">
      <div className="panel-heading">
        <FileText size={18} aria-hidden="true" />
        <strong lang={locale}>{t('transcript')}</strong>
      </div>
      {onChange ? (
        <Textarea
          label={t('transcript')}
          labelLang={locale}
          value={text}
          onChange={(event) => onChange(event.target.value)}
          placeholder={t('transcriptEmpty')}
          lang={text ? lang : locale}
        />
      ) : (
        <p className="whitespace-pre-wrap" lang={text ? lang : locale}>
          {text || t('transcriptEmpty')}
        </p>
      )}
      <p aria-live="polite" className="interim-transcript">
        {interim && (
          <>
            <span lang={locale}>{t('interim')}: </span>
            <span lang={lang}>{interim}</span>
          </>
        )}
      </p>
      {onRetry && (
        <Button variant="ghost" onClick={onRetry} lang={locale}>
          {t('transcriptRetry')}
        </Button>
      )}
    </Card>
  )
}
