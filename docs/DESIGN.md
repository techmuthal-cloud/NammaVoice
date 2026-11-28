# Design

## Phase 1 design system

The source of truth is `frontend/src/styles/tokens.css`. Tailwind v4 maps the palette and local fonts into utilities. Use the semantic control tokens when styling reusable components.

| Role              | Token and value                                                                                                                                      |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Brand and actions | Primary `#163B35`, accent `#E8A44A`, primary foreground `#FFFFFF`, secondary `#E8EFEA`                                                               |
| Surfaces and text | Background `#F8F7F2`, surface `#FFFFFF`, text `#182522`, muted `#667570`, muted surface `#F0F2EE`, muted ink on tinted surfaces `#596962`            |
| Control and focus | Divider `#E0E5E0`, control border `#7C8A84`, focus ring `#287266`, disabled surface `#E8EBE7`                                                        |
| Feedback          | Success `#23865F`, warning `#B7791F`, error `#B42318`. Use the darker success `#175C42` and warning `#774710` inks on their light feedback surfaces. |
| Interaction       | Primary hover `#234D45`, pressed `#0E2E29`, destructive hover `#941D14`, pressed `#781711`                                                           |

White on primary is 12.27:1, primary on accent is 5.75:1, and muted on the page background is 4.51:1. Success, warning and error badge pairings are 7.01:1, 7.04:1 and 5.71:1 respectively. The control border on white is 3.60:1. Keep the lighter status colours for visual accents.

Use bundled Inter, Noto Sans Kannada and Noto Sans Devanagari variable fonts with system fallbacks. Mark translated text with its language. The type scale covers responsive display (32–56 px), page (28–40 px), section (22 px), body (16 px), labels and buttons (14 px), and captions (13 px). Kannada and Hindi body line heights are 1.75 and 1.7.

Spacing uses a 4 px base, 16 px component gaps, 32 px section gaps and 16–32 px responsive page padding. The page container caps at 80 rem. Controls and panels use 12 px and 18 px radii. Navigation has a 64 px desktop header minimum and a safe-area-aware mobile bar. Aim for at least 44 px touch targets and keep focus rings visible.

- Compose form controls with visible labels, associated errors, and native keyboard behavior. Use dialogs and sheets for focused tasks and return focus on dismissal.
- Voice controls expose six states and typed start/stop callbacks. The waveform in the showcase is simulated. Respect reduced motion in CSS and Motion.
- Keep transcript editing controlled by the caller. Label conversation roles in text and preserve the supplied language.
- Label internal tracking and verified government submission distinctly. Pass authoritative events into the timeline in chronological order.
- Present manual and GPS location status with visible text. Evidence accepts local JPEG, PNG or WebP images up to 5 MiB and validates browser decoding. Later uploads require independent server validation.
- Supply only available destinations to the shell. The showcase navigation targets the gallery sections.
- Shared labels use the versioned local language preference and English fallback. Showcase instructions and sample data have their own language and are intended for developer review.

Native dialog, select and form elements implement these primitives within the existing shadcn-ready structure. The gallery is served at `/dev/components` by the Vite development server and is excluded from production builds.

Motion is used for the listening pulse and honors reduced motion. TypeScript keeps strict project checks and skips dependency declaration checking to work around conflicting Motion and React CSS property declarations.

## Planned citizen and admin screens

| Screen               | Purpose and layout                                           | Interactions, states and acceptance                                                            |
| -------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| Welcome              | Language controls and continuation                           | Native-script labels, keyboard focus and confirmation in the chosen language                   |
| Citizen home         | Start report and access history                              | Primary action opens capture, history opens reports, empty history has a clear next action     |
| Voice conversation   | Capture controls, editable transcript and clarification area | Start/stop explicitly, announce recording and errors, enable typing on denial and retain edits |
| Location             | Address, landmark, GPS and optional map                      | Confirm manually on denied GPS or map failure, show accuracy when available                    |
| Review and evidence  | Editable complaint summary and optional photo input          | Preview/remove valid attachment, show upload errors and retain report fields                   |
| Confirmation         | Internal reference and tracking link                         | Show persisted reference only after success, retry safely on transient failure                 |
| History              | Status filters and chronological reports                     | Render loading, empty and error states and open the selected report                            |
| Details and tracking | Report summary and status timeline                           | Distinguish internal and official events, show pending handoff without claiming success        |
| Profile              | Language, voice and privacy preferences                      | Save valid edits, show failure and preserve last saved values                                  |
| Admin                | Filters, results, category summary and location view         | Announce filter results, handle empty/error states and limit status edits to authorized staff  |
