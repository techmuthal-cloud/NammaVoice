import { AlertCircle, Inbox, Info, LoaderCircle, X } from '@/components/ui/Icon'
import type { ComponentProps, ReactNode } from 'react'
import { useLanguage } from '@/i18n/language'
import { cn } from '@/lib/utils'
import { Button, IconButton } from './Button'

export type Tone = 'neutral' | 'success' | 'warning' | 'error'

export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div {...props} className={cn('ui-card', className)} />
}

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: Tone
  children: ReactNode
}) {
  return (
    <span className="ui-badge" data-tone={tone}>
      {children}
    </span>
  )
}

export function Alert({
  title,
  tone = 'neutral',
  children,
}: {
  title: string
  tone?: Tone
  children?: ReactNode
}) {
  const Icon = tone === 'error' || tone === 'warning' ? AlertCircle : Info
  return (
    <div
      className="ui-alert"
      data-tone={tone}
      role={tone === 'error' ? 'alert' : undefined}
    >
      <Icon aria-hidden="true" size={20} />
      <div>
        <strong>{title}</strong>
        {children && <div>{children}</div>}
      </div>
    </div>
  )
}

export function Toast({
  message,
  onDismiss,
}: {
  message: string
  onDismiss: () => void
}) {
  const { t } = useLanguage()
  return (
    <div className="ui-toast">
      <div role="status">{message}</div>
      <IconButton variant="ghost" onClick={onDismiss} label={t('dismiss')}>
        <X size={18} aria-hidden="true" />
      </IconButton>
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('ui-skeleton', className)} />
}

export function Spinner({ label }: { label: string }) {
  return (
    <span className="ui-spinner" role="status">
      <LoaderCircle aria-hidden="true" size={18} />
      {label}
    </span>
  )
}

export function Progress({
  label,
  value,
  max = 100,
}: {
  label: string
  value?: number
  max?: number
}) {
  return (
    <label className="ui-progress">
      <span>{label}</span>
      <progress value={value} max={max} />
    </label>
  )
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="ui-state">
      <Inbox size={24} aria-hidden="true" />
      <strong>{title}</strong>
      {children}
      {action}
    </div>
  )
}

export function ErrorState({
  title,
  children,
  onRetry,
}: {
  title: string
  children?: ReactNode
  onRetry?: () => void
}) {
  const { t } = useLanguage()
  return (
    <div className="ui-state">
      <AlertCircle size={24} aria-hidden="true" />
      <strong>{title}</strong>
      {children}
      {onRetry && (
        <Button variant="outline" onClick={onRetry}>
          {t('retry')}
        </Button>
      )}
    </div>
  )
}

export function PageHeader({
  title,
  children,
}: {
  title: string
  children?: ReactNode
}) {
  return (
    <header>
      <h1 className="ui-page-title">{title}</h1>
      {children}
    </header>
  )
}

export function SectionHeader({
  title,
  id,
  children,
}: {
  title: string
  id?: string
  children?: ReactNode
}) {
  return (
    <header className="ui-section-header">
      <h2 className="ui-section-title" id={id}>
        {title}
      </h2>
      {children}
    </header>
  )
}
