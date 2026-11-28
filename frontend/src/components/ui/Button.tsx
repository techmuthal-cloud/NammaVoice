import type { ComponentPropsWithRef } from 'react'
import { cn } from '@/lib/utils'

type ButtonProps = ComponentPropsWithRef<'button'> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive'
}

export function Button({
  variant = 'primary',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={cn('ui-button', className)}
      data-variant={variant}
    />
  )
}

export function IconButton({
  label,
  className,
  ...props
}: Omit<ButtonProps, 'aria-label'> & { label: string }) {
  return (
    <Button
      {...props}
      aria-label={label}
      className={cn('ui-icon-button', className)}
    />
  )
}
