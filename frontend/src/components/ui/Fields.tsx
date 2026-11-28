import { useId, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

type FieldInfo = {
  label: string
  labelLang?: string
  hint?: string
  error?: string
}
type FieldProps<Tag extends 'input' | 'textarea' | 'select'> = Omit<
  ComponentProps<Tag>,
  'id' | 'aria-invalid' | 'aria-describedby'
> &
  FieldInfo

function Field({
  label,
  labelLang,
  hint,
  error,
  id,
  children,
}: FieldInfo & { id: string; children: ReactNode }) {
  return (
    <div className="ui-field">
      <label htmlFor={id} lang={labelLang}>
        {label}
      </label>
      {children}
      {hint && <small id={id + '-hint'}>{hint}</small>}
      {error && (
        <small id={id + '-error'} className="ui-field-error">
          {error}
        </small>
      )}
    </div>
  )
}

function fieldAttributes(id: string, hint?: string, error?: string) {
  return {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby':
      [hint && id + '-hint', error && id + '-error']
        .filter(Boolean)
        .join(' ') || undefined,
  }
}

export function Input({
  label,
  labelLang,
  hint,
  error,
  className,
  ...props
}: FieldProps<'input'>) {
  const id = useId()
  return (
    <Field {...{ id, label, labelLang, hint, error }}>
      <input
        {...props}
        {...fieldAttributes(id, hint, error)}
        className={cn('ui-control', className)}
      />
    </Field>
  )
}

export function Textarea({
  label,
  labelLang,
  hint,
  error,
  className,
  ...props
}: FieldProps<'textarea'>) {
  const id = useId()
  return (
    <Field {...{ id, label, labelLang, hint, error }}>
      <textarea
        rows={3}
        {...props}
        {...fieldAttributes(id, hint, error)}
        className={cn('ui-control', className)}
      />
    </Field>
  )
}

export function Select({
  label,
  labelLang,
  hint,
  error,
  className,
  ...props
}: FieldProps<'select'>) {
  const id = useId()
  return (
    <Field {...{ id, label, labelLang, hint, error }}>
      <select
        {...props}
        {...fieldAttributes(id, hint, error)}
        className={cn('ui-control', className)}
      />
    </Field>
  )
}

export function Checkbox({
  label,
  ...props
}: Omit<ComponentProps<'input'>, 'type'> & { label: string }) {
  return (
    <label className="ui-choice">
      <input {...props} type="checkbox" />
      {label}
    </label>
  )
}

export function RadioGroup<Value extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
  error,
}: {
  label: string
  options: readonly { value: Value; label: string }[]
  value: Value
  onChange: (value: Value) => void
  disabled?: boolean
  error?: string
}) {
  const id = useId()
  return (
    <fieldset
      disabled={disabled}
      aria-describedby={error ? id : undefined}
      aria-invalid={error ? true : undefined}
    >
      <legend className="ui-label">{label}</legend>
      <div className="flex flex-wrap gap-x-4">
        {options.map((option) => (
          <label key={option.value} className="ui-choice">
            <input
              type="radio"
              name={id}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
      {error && (
        <small id={id} className="ui-field-error">
          {error}
        </small>
      )}
    </fieldset>
  )
}
