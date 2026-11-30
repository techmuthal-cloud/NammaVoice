# NammaVoice — 3-Minute Demo Video Script

**Target Duration:** 2 minutes 45 seconds (under the 3-minute hackathon limit).

## 0:00 – 0:30 | Problem & Introduction

- **Visual**: Open NammaVoice Welcome screen (`http://localhost:3000/welcome`) showing the Swiss-editorial layout and three language options (`English`, `ಕನ್ನಡ`, `हिन्दी`).
- **Narration**: "In India, civic grievance portals are built around complex forms in English — leaving millions of non-English and voice-first citizens unable to report everyday issues like broken streetlights, potholes, or missing water supply. NammaVoice solves this with zero-login, continuous multilingual voice reporting in Kannada, Hindi, and English."

## 0:30 – 1:15 | Live Continuous Voice Reporting & Extraction

- **Visual**: Select `ಕನ್ನಡ` or `English`, click **Continue**, tap the microphone on `/report`, and speak continuously with a short pause: _"There is no water supply near Government School for four days."_ Click Stop.
- **Narration**: "With one tap, continuous speech recognition captures natural pauses, processes the complete utterance automatically when stopped, and extracts category (`Water Supply`), duration (`4 days`), urgency (`High`), landmark, and language — without asking the citizen to fill out a 15-field form. Even if someone says _"ನಾಲ್ಕು ದಿನ ಅಲ್ಲ, ಐದು ದಿನ"_ or edits a word inline, the draft updates cleanly."

## 1:15 – 1:50 | GPS Location, Photo Evidence & One-Time Recovery

- **Visual**: Proceed to `/report/location`, click **Use current location** (or search `"Whitefield"`), confirm map pin, attach a photo, and continue to `/report/review`. Point out verified authority handoff + disclaimer, click **Confirm & create complaint**, and show `/report/success/:id` with Reference ID (`NV-2026-...`) and private **Recovery Code** (`NVRC-...`).
- **Narration**: "Citizens confirm GPS or search locations via local Karnataka records and OpenStreetMap, attach validated photo evidence, see transparent portal handoff options without misleading claims of government auto-submission, and receive both a tracking Reference ID and a private recovery code stored strictly as a cryptographic hash."

## 1:50 – 2:30 | Admin Portal & Citizen Live Sync

- **Visual**: Open the separate **Admin Operations Portal** (`http://localhost:3001`), sign in as a provisioned demo operator (or local server token), locate the new citizen complaint, preview the attached photo, assign it to a queue (`72h target`), and change status to **In progress** with response `"Repair crew dispatched"`. Switch back to the Citizen tab (`/complaints/:id`) and click **Refresh** (or watch auto-sync).
- **Narration**: "Both portals share the same Fastify REST API and PostgreSQL 16 database, protected by `scrypt` authentication, CSRF protection, role-based access control, and immutable audit logs. As soon as the operator updates the status and adds a response, it synchronizes directly back to the citizen's timeline."

## 2:30 – 2:45 | Close

- **Visual**: Show `/map`, `docker compose up --build` terminal readiness (`postgres`, `backend`, `frontend`), and test pass summary.
- **Narration**: "NammaVoice runs with one keyless `docker compose up --build` command, passes automated security, accessibility, and full-stack CI checks, and is ready for community voice empowerment. Thank you."
