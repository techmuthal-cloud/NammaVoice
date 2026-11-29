import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { X } from '@/components/ui/Icon'
import { useLanguage } from '@/i18n/language'
import { IconButton } from './Button'

type ModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: ReactNode
}

function Modal({
  open,
  onOpenChange,
  title,
  children,
  sheet = false,
}: ModalProps & { sheet?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const { t } = useLanguage()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={sheet ? 'ui-dialog ui-sheet' : 'ui-dialog'}
      onCancel={(event) => {
        event.preventDefault()
        onOpenChange(false)
      }}
    >
      <header>
        <h2 id={titleId}>{title}</h2>
        <IconButton
          variant="ghost"
          label={t('close')}
          onClick={() => onOpenChange(false)}
        >
          <X size={20} aria-hidden="true" />
        </IconButton>
      </header>
      <div className="ui-dialog-content">{children}</div>
    </dialog>
  )
}

export function Dialog(props: ModalProps) {
  return <Modal {...props} />
}

export function Sheet(props: ModalProps) {
  return <Modal {...props} sheet />
}

export function Tooltip({
  label,
  children,
}: {
  label: string
  children: (descriptionId: string) => ReactNode
}) {
  const id = useId()
  const [dismissed, setDismissed] = useState(false)
  return (
    <span
      className="ui-tooltip"
      data-dismissed={dismissed || undefined}
      onMouseEnter={() => setDismissed(false)}
      onFocus={() => setDismissed(false)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setDismissed(true)
      }}
    >
      {children(id)}
      <span role="tooltip" id={id}>
        {label}
      </span>
    </span>
  )
}
