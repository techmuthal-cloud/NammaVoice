import type { ApiErrorResponse } from '@nammavoice/shared-types'

export class ApiRequestError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

let sessionPromise: Promise<void> | null = null
let sessionReady = false

export async function ensureGuestSession(force = false): Promise<void> {
  if (sessionReady && !force) return
  if (!sessionPromise) {
    sessionPromise = fetch('/api/v1/session', {
      method: 'POST',
      credentials: 'include',
    })
      .then((res) => {
        if (!res.ok) {
          sessionReady = false
          throw new ApiRequestError(
            res.status,
            res.status === 429 ? 'RATE_LIMITED' : 'SESSION_ERROR',
            res.status >= 500
              ? 'Backend API is unavailable on port 4000. Start the backend server and retry.'
              : res.status === 429
                ? 'Too many requests. Please wait a moment and click Retry.'
                : 'Could not initialize guest session.',
          )
        }
        sessionReady = true
      })
      .finally(() => {
        sessionPromise = null
      })
  }
  return sessionPromise
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  retryOnAuth = true,
): Promise<T> {
  const res = await fetch(path, {
    ...init,
    credentials: 'include',
  })

  if (res.status === 401 && retryOnAuth) {
    sessionReady = false
    await ensureGuestSession(true)
    return apiFetch<T>(path, init, false)
  }

  if (!res.ok) {
    let code = 'API_ERROR'
    let message = `Request failed with status ${res.status}`
    try {
      const body = (await res.json()) as Partial<ApiErrorResponse>
      if (body.error?.code) code = body.error.code
      if (body.error?.message) message = body.error.message
    } catch {
      // keep fallback message
    }
    throw new ApiRequestError(res.status, code, message)
  }

  return (await res.json()) as T
}
