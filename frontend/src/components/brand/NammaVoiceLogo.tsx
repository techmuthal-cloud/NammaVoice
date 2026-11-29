import { AudioLines, MessageSquare } from '@/components/ui/Icon'

export function NammaVoiceLogo({
  variant = 'full',
}: {
  variant?: 'full' | 'compact'
}) {
  return (
    <div className="brand-lockup" data-variant={variant} lang="en-IN">
      <span className="brand-mark" aria-hidden="true">
        <MessageSquare size={30} />
        <AudioLines size={15} />
      </span>
      <span>
        <strong>NammaVoice</strong>
        {variant === 'full' && <small>Your Voice, Your Rights.</small>}
      </span>
    </div>
  )
}
