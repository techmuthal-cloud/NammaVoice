import { useState } from 'react'
import { Info } from '@/components/ui/Icon'
import { Button, IconButton } from '@/components/ui/Button'
import {
  Input,
  Textarea,
  Select,
  Checkbox,
  RadioGroup,
} from '@/components/ui/Fields'
import {
  Alert,
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Progress,
  SectionHeader,
  Skeleton,
  Spinner,
  Toast,
} from '@/components/ui/Feedback'
import { Dialog, Sheet, Tooltip } from '@/components/ui/Overlays'

const variants = [
  'primary',
  'secondary',
  'outline',
  'ghost',
  'destructive',
] as const

export function ControlExamples() {
  const [overlay, setOverlay] = useState<'dialog' | 'sheet' | null>(null)
  const [toast, setToast] = useState('')
  const [contact, setContact] = useState('none')

  return (
    <section id="profile" aria-labelledby="controls-heading">
      <SectionHeader id="controls-heading" title="Controls and feedback" />
      <div className="gallery-grid">
        <Card className="gallery-stack">
          <h3 className="gallery-card-title">Buttons</h3>
          <div className="flex flex-wrap items-center gap-2">
            {variants.map((variant) => (
              <Button
                key={variant}
                variant={variant}
                onClick={() => setToast(variant + ' button activated.')}
              >
                {variant[0]?.toUpperCase()}
                {variant.slice(1)}
              </Button>
            ))}
            <Button disabled variant="secondary">
              Disabled
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => setOverlay('dialog')}>
              Open dialog
            </Button>
            <Tooltip label="About this example">
              {(id) => (
                <IconButton
                  label="About preview controls"
                  aria-describedby={id}
                  variant="ghost"
                  onClick={() =>
                    setToast('These controls are interactive examples.')
                  }
                >
                  <Info size={19} aria-hidden="true" />
                </IconButton>
              )}
            </Tooltip>
            <Button variant="outline" onClick={() => setOverlay('sheet')}>
              Open sheet
            </Button>
          </div>
          {toast && <Toast message={toast} onDismiss={() => setToast('')} />}
          <Dialog
            open={overlay === 'dialog'}
            onOpenChange={() => setOverlay(null)}
            title="Review this example"
          >
            <p>Try Tab to move between actions and Escape to close.</p>
            <Button onClick={() => setOverlay(null)}>Done</Button>
          </Dialog>
          <Sheet
            open={overlay === 'sheet'}
            onOpenChange={() => setOverlay(null)}
            title="Preview options"
          >
            <Checkbox label="Include demo notes" />
            <Button onClick={() => setOverlay(null)}>Done</Button>
          </Sheet>
        </Card>
        <Card className="gallery-stack">
          <h3 className="gallery-card-title">Form controls</h3>
          <Input
            label="Reference"
            defaultValue="DEMO-024"
            hint="Use the reference printed on the example complaint."
          />
          <Textarea
            label="Issue description"
            error="Enter a short description of the issue."
          />
          <Select label="Category">
            <option>Roads</option>
            <option>Streetlights</option>
            <option>Drainage</option>
          </Select>
          <Checkbox label="Include a landmark" />
          <RadioGroup
            label="Updates"
            value={contact}
            onChange={setContact}
            options={[
              { value: 'none', label: 'No updates' },
              { value: 'app', label: 'In app' },
            ]}
          />
        </Card>
        <Card className="gallery-stack">
          <h3 className="gallery-card-title">Alerts and indicators</h3>
          <div>
            <Badge>Draft</Badge>
          </div>
          <Alert tone="success" title="Changes saved" />
          <Alert tone="warning" title="Location needs confirmation" />
          <Alert tone="error" title="Photo could not be added" />
          <Progress label="Report preview progress" value={65} />
        </Card>
        <Card className="gallery-stack">
          <h3 className="gallery-card-title">Loading, empty and error</h3>
          <Spinner label="Loading report preview" />
          <Skeleton className="w-3/4" />
          <EmptyState title="No saved reports">
            <p>Your submitted reports will appear here.</p>
          </EmptyState>
          <ErrorState
            title="Unable to load preview"
            onRetry={() => setToast('Preview retry requested.')}
          />
          {toast === 'Preview retry requested.' && <p role="status">{toast}</p>}
        </Card>
      </div>
    </section>
  )
}
