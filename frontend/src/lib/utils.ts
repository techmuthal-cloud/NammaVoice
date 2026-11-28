import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

// Class composition entry point used by shadcn/ui components.
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
