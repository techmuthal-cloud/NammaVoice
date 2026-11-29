import { ImagePlus, Trash2 } from '@/components/ui/Icon'
import { useEffect, useId, useRef, useState } from 'react'
import { useLanguage } from '@/i18n/language'
import type { Message } from '@/i18n/messages'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Feedback'
import { acceptedPhotoTypes, validatePhoto } from './validation'

function PhotoPreview({
  file,
  alt,
  onError,
}: {
  file: File
  alt: string
  onError: () => void
}) {
  const image = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const element = image.current
    if (!element) return
    const url = URL.createObjectURL(file)
    element.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  return <img ref={image} alt={alt} onError={onError} />
}

export function EvidenceUploader({
  file,
  onChange,
  disabled,
}: {
  file: File | null
  onChange: (file: File | null) => void
  disabled?: boolean
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const selection = useRef(0)
  const chooser = useRef<HTMLButtonElement>(null)
  const [error, setError] = useState<Message>()
  const { message, t, locale } = useLanguage()
  const hint = message('photoInstructions')
  const feedback = error && message(error)
  useEffect(
    () => () => {
      selection.current += 1
    },
    [disabled],
  )

  return (
    <Card className="evidence">
      <div className="panel-heading">
        <ImagePlus size={19} aria-hidden="true" />
        <h3 lang={locale}>{t('evidence')}</h3>
      </div>
      <p id={id + '-hint'} lang={hint.lang}>
        {hint.text}
      </p>
      <input
        ref={input}
        type="file"
        accept={acceptedPhotoTypes}
        hidden
        disabled={disabled}
        onChange={async (event) => {
          const selected = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (!selected) return
          const attempt = ++selection.current
          const invalid = await validatePhoto(selected)
          if (attempt !== selection.current) return
          setError(invalid)
          if (!invalid) onChange(selected)
        }}
      />
      <Button
        ref={chooser}
        lang={locale}
        variant="outline"
        disabled={disabled}
        aria-describedby={[id + '-hint', feedback && id + '-error']
          .filter(Boolean)
          .join(' ')}
        onClick={() => input.current?.click()}
      >
        {t('choosePhoto')}
      </Button>
      {feedback && (
        <p
          role="alert"
          className="ui-field-error"
          id={id + '-error'}
          lang={feedback.lang}
        >
          {feedback.text}
        </p>
      )}
      {file && (
        <div className="evidence-preview">
          <PhotoPreview
            key={file.name + file.lastModified}
            file={file}
            alt={t('photoPreview')}
            onError={() => {
              setError('invalidImage')
              onChange(null)
            }}
          />
          <p>{file.name}</p>
          <Button
            variant="ghost"
            lang={locale}
            disabled={disabled}
            onClick={() => {
              selection.current += 1
              setError(undefined)
              onChange(null)
              chooser.current?.focus()
            }}
          >
            <Trash2 size={16} aria-hidden="true" />
            {t('removePhoto')}
          </Button>
        </div>
      )}
    </Card>
  )
}
