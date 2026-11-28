# Verified Authority Directory (Phase 6)

NammaVoice prioritizes **Bengaluru** and **Mysuru** (Karnataka) for verified assisted portal handoffs while defaulting all unverified or unknown jurisdictions to **Internal tracking**.

## Verified Authorities (`verified_portal` — Assisted Submission Only)

| City      | State     | Category       | Authority                            | Department               | Official Portal URL                 | Verification Date |
| --------- | --------- | -------------- | ------------------------------------ | ------------------------ | ----------------------------------- | ----------------- |
| Bengaluru | Karnataka | `roads`        | BBMP Sahaaya (Roads)                 | Road Infrastructure      | https://bbmp.gov.in                 | 2026-11-28        |
| Bengaluru | Karnataka | `garbage`      | BBMP Solid Waste Management          | Sanitation               | https://bbmp.gov.in                 | 2026-11-28        |
| Bengaluru | Karnataka | `streetlights` | BBMP Electrical Department           | Streetlights             | https://bbmp.gov.in                 | 2026-11-28        |
| Bengaluru | Karnataka | `water`        | BWSSB Grievance Cell                 | Water Supply & Sewerage  | https://bwssb.karnataka.gov.in      | 2026-11-28        |
| Bengaluru | Karnataka | `drainage`     | BWSSB Underground Drainage           | Sewerage & Drainage      | https://bwssb.karnataka.gov.in      | 2026-11-28        |
| Bengaluru | Karnataka | `electricity`  | BESCOM Consumer Grievances           | Electricity Supply       | https://bescom.karnataka.gov.in     | 2026-11-28        |
| Mysuru    | Karnataka | `roads`        | Mysuru City Corporation (Roads)      | Public Works & Roads     | https://mysurucity.mrc.gov.in       | 2026-11-28        |
| Mysuru    | Karnataka | `garbage`      | Mysuru City Corporation (Sanitation) | Solid Waste Management   | https://mysurucity.mrc.gov.in       | 2026-11-28        |
| Mysuru    | Karnataka | `water`        | Mysuru City Corporation (Water)      | Water Supply             | https://mysurucity.mrc.gov.in       | 2026-11-28        |
| Mysuru    | Karnataka | `electricity`  | CESC Mysuru                          | Electricity Distribution | https://cescmysore.karnataka.gov.in | 2026-11-28        |

## Limitations

- **Root municipal domains**: Several URLs (`https://bbmp.gov.in`, `https://mysurucity.mrc.gov.in`) are official municipal homepages rather than deep-linked grievance forms; citizens must navigate to the grievance section on the portal.
- **Assisted submission only**: Opening an official portal prepares a copyable/downloadable complaint summary; it does **not** automatically submit forms or bypass CAPTCHAs.
- **Direct government API integration**: Disabled unless authorized official API credentials are configured.
- **Unsupported jurisdictions**: Any city/state outside verified mappings or with `jurisdictionStatus = 'unknown'` routes to internal NammaVoice tracking (`submissionMode = 'internal'`).
