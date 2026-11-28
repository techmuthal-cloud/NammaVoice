import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import App from '@/App'
import { LanguageProvider } from '@/i18n/LanguageProvider'
import '@fontsource-variable/inter'
import '@fontsource-variable/noto-sans-kannada'
import '@fontsource-variable/noto-sans-devanagari'
import './index.css'

const Showcase =
  import.meta.env.DEV && /^\/dev\/components\/?$/.test(location.pathname)
    ? lazy(() => import('@/pages/dev/ComponentShowcase'))
    : null

const root = document.getElementById('root')

if (!root) {
  throw new Error('NammaVoice requires a root element.')
}

createRoot(root).render(
  <StrictMode>
    <LanguageProvider>
      <Suspense fallback={null}>{Showcase ? <Showcase /> : <App />}</Suspense>
    </LanguageProvider>
  </StrictMode>,
)
