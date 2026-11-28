import { Card, SectionHeader } from '@/components/ui/Feedback'

const palette = [
  ['Primary', 'primary', '#163B35'],
  ['Background', 'background', '#F8F7F2'],
  ['Accent', 'accent', '#E8A44A'],
  ['Surface', 'surface', '#FFFFFF'],
  ['Success', 'success', '#23865F'],
  ['Text', 'foreground', '#182522'],
  ['Warning', 'warning', '#B7791F'],
  ['Error', 'error', '#B42318'],
  ['Muted', 'muted', '#667570'],
  ['Border', 'border', '#E0E5E0'],
] as const

export function FoundationExamples() {
  return (
    <section id="overview" aria-labelledby="foundation-heading">
      <SectionHeader id="foundation-heading" title="Foundations" />
      <Card className="gallery-stack">
        <h3 className="gallery-card-title">Colour palette</h3>
        <ul className="gallery-palette">
          {palette.map(([name, token, hex]) => (
            <li key={token}>
              <span
                className="gallery-swatch"
                style={{ background: 'var(--' + token + ')' }}
              />
              <strong>{name}</strong>
              <small>{hex}</small>
            </li>
          ))}
        </ul>
      </Card>
      <div className="gallery-grid mt-4">
        <Card className="gallery-stack">
          <h3 className="gallery-card-title">Typography</h3>
          <div className="type-specimen">
            <small>Inter · English</small>
            <p>Your voice matters.</p>
          </div>
          <div className="type-specimen">
            <small>Noto Sans Kannada · ಕನ್ನಡ</small>
            <p lang="kn-IN">ನಿಮ್ಮ ಧ್ವನಿ ಮುಖ್ಯ.</p>
          </div>
          <div className="type-specimen">
            <small>Noto Sans Devanagari · हिन्दी</small>
            <p lang="hi-IN">आपकी आवाज़ मायने रखती है।</p>
          </div>
        </Card>
        <Card className="gallery-stack">
          <h3 className="gallery-card-title">Spacing</h3>
          <div className="spacing-examples">
            {[4, 8, 12, 16, 24, 32].map((size) => (
              <div key={size}>
                <span aria-hidden="true" style={{ width: size * 3 }} />
                <small>{size} px</small>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </section>
  )
}
