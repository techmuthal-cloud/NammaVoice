import type { CSSProperties } from 'react'

const levels = [
  12, 19, 13, 28, 38, 21, 33, 48, 30, 43, 55, 27, 42, 52, 29, 36, 22, 31, 15,
  23, 12,
]

export function VoiceWaveform({
  state,
  label,
}: {
  state: 'idle' | 'active' | 'processing'
  label?: string
}) {
  return (
    <div className="waveform-wrap">
      <div className="waveform" data-state={state} aria-hidden="true">
        {levels.map((height, index) => (
          <span
            key={index}
            style={
              {
                '--wave-height': height + 'px',
                '--wave-delay': index * -38 + 'ms',
              } as CSSProperties
            }
          />
        ))}
      </div>
      {label && <small>{label}</small>}
    </div>
  )
}
