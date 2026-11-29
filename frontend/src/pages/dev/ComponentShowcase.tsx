import { AudioLines, ArrowUpRight } from '@/components/ui/Icon'
import { useEffect, useState } from 'react'
import { AppShell } from '@/components/layout/AppShell'
import { citizenNavigation } from '@/components/layout/citizen-navigation'
import { LanguageSelector } from '@/components/ui/LanguageSelector'
import { PageHeader } from '@/components/ui/Feedback'
import { useLanguage } from '@/i18n/language'
import { VoiceExamples } from './VoiceExamples'
import { ComplaintExamples } from './ComplaintExamples'
import { FoundationExamples } from './FoundationExamples'
import { ControlExamples } from './ControlExamples'
import './showcase.css'

export default function ComponentShowcase() {
  const { locale } = useLanguage()
  const [active, setActive] = useState(() => location.hash || '#overview')
  useEffect(() => {
    function update() {
      setActive(location.hash || '#overview')
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  const nav = citizenNavigation(
    locale,
    {
      home: '#overview',
      report: '#report',
      complaints: '#complaints',
      profile: '#profile',
    },
    active,
  )

  return (
    <AppShell
      navigation={nav}
      languageControl={<LanguageSelector />}
      sidebarContent={
        <p className="gallery-sidebar-caption" lang="en-IN">
          Component showcase
        </p>
      }
      desktopHeader={
        <>
          <a className="gallery-back" href="/" lang="en-IN">
            NammaVoice <ArrowUpRight size={16} aria-hidden="true" />
          </a>
          <LanguageSelector />
        </>
      }
    >
      <div className="gallery" lang="en-IN">
        <div className="gallery-hero">
          <div>
            <p className="gallery-kicker">NammaVoice design system</p>
            <PageHeader title="Component showcase">
              <p>
                Explore the building blocks for a voice-first civic experience.
              </p>
            </PageHeader>
            <a className="gallery-hero-link" href="#report">
              Try voice controls <ArrowUpRight size={17} aria-hidden="true" />
            </a>
          </div>
          <div className="gallery-hero-mark" aria-hidden="true">
            <AudioLines size={64} strokeWidth={1.25} />
          </div>
        </div>
        <div className="gallery-sections">
          <VoiceExamples />
          <ComplaintExamples />
          <FoundationExamples />
          <ControlExamples />
        </div>
      </div>
    </AppShell>
  )
}
