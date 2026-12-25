# Security scope

QubitHealth is a single-workspace research application, not a patient-data
system. Do not upload identifiable health information. Do not use this release
as a public anonymous compute service without a workspace key and infrastructure
review.

- Exact-origin browser CORS; HTTP security headers; bounded JSON and CSV uploads.
- All SQL statements with variable input use bound parameters.
- Schema-validated model/circuit requests and compute budgets.
- One training process at a time, ten-minute timeout, real progress.
- Optional shared workspace key checked with timing-safe comparison.
- No external AI inference, telemetry or paid API integrations.
- Dataset fetches are restricted to a source registry, not user-controlled URLs.
- Raw uploads, SQLite files, dataset caches, environment files and build outputs
  are excluded from Git.

Known deployment limits: the shared key is not per-user authentication; there is
no multi-tenant authorization, patient consent workflow, regulated audit trail
or automated identifier detection. Rate limits assume one trusted reverse proxy
(as with Render). SQLite requires a persistent disk, single writer instance,
backup/restore procedures and storage monitoring. Administrators should enforce
retention and remove local uploads when no longer needed.

Do not send credentials, raw patient data or exploitable security details in a
public issue. Contact the repository owner privately once an owner is assigned.
