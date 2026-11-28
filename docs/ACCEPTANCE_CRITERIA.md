# Acceptance criteria

| Phase | Completion evidence                                                                                                                                                         |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0     | All 20 brief files exist, lint/typecheck/build pass and keyless Vite and Compose render NammaVoice on port 3000                                                             |
| 1     | Buttons, inputs, status and navigation primitives support keyboard focus, 44 px touch targets and Kannada text without clipping                                             |
| 2     | Each documented screen renders at 320 px and desktop with accessible labels and defined empty, error and loading states                                                     |
| 3     | Draft edits survive navigation, review edits round-trip and profile preferences persist                                                                                     |
| 4     | Complaint, internal reference and history commit atomically, duplicate retries preserve the reference, and citizen ownership and admin authorization have tests             |
| 5     | Kannada and English recordings can be reviewed, typed fallback works with denied microphone, missing facts trigger clarification, and no-key classification passes fixtures |
| 6     | Denied GPS and a failed map still allow confirmed manual location. Official acknowledgement requires verified evidence                                                      |
| 7     | Unit/API/E2E suites cover status transitions, permission denial, upload rejection, keyboard use and accessible status announcements                                         |
| 8     | Fresh clone starts via Compose without .env, CI checks pass and the approved repository is public                                                                           |
| 9     | YouTube demo is at most 3 minutes and PDF pitch covers every submission condition                                                                                           |

## Phase 1 component acceptance

- Semantic colour pairings meet WCAG AA contrast for enabled text and control boundaries.
- At 360, 390, 768, 1024 and 1440 px, the gallery has no horizontal overflow. Kannada and Hindi load from bundled fonts with space for glyphs. Interactive navigation, buttons and selects have at least 44 px control height.
- Keyboard activation works, disabled buttons suppress callbacks, and modal Escape restores focus to the trigger.
- The locale persists between reloads. Shared labels fall back to marked English content when a translation is absent.
- Voice start, stop and retry change the preview state as documented. The waveform is visibly identified as simulated.
- Complaint cards identify the source of tracking. Timeline renders only supplied events. Photo selection rejects wrong types, oversized files and images the browser cannot decode.
- TypeScript, lint, formatting, Playwright and the production build pass. The keyless Docker image preserves the main screen and excludes the gallery.
