# Citizen Identity & Privacy Policy

## Core Privacy Commitments

1. **No Mandatory PII**: Citizens do not need a phone number, email address, Aadhaar, or OTP to report civic problems, upload evidence, or track complaint progress.
2. **Anonymous Guest Sessions**: Each browser session receives an HttpOnly cookie (`nv_session`) stored as an HMAC-SHA256 hash in `guest_sessions`.
3. **Consent Notices**:
   - **Voice (`ReportPage.tsx`)**: Discloses that browser Web Speech recognition may transmit audio to browser vendor speech services and never stores raw audio recordings on NammaVoice servers.
   - **Location (`LocationPage.tsx`)**: GPS is triggered only by explicit user action; manual landmark/address entry is always supported.
   - **Evidence (`EvidenceUploader.tsx`)**: Photos stay local in IndexedDB until explicit final confirmation; downloads are authorized by session ownership or operator RBAC.
4. **High-Entropy Complaint Recovery (`POST /api/v1/complaints/recover`)**:
   - Creating a complaint returns a one-time private recovery credential (`NVRC-...`) whose SHA-256 hash is persisted in `complaints.recovery_hash`.
   - Public complaint Reference IDs (`NV-YYYY-...`) alone never grant access to private complaint details or locations. Both Reference ID and matching recovery code are required.
5. **Citizen Deletion Right (`DELETE /api/v1/complaints/:id`)**:
   - Citizens can delete their own complaint record from PostgreSQL and remove associated evidence files from disk via **Complaint Details -> Delete my record**.
