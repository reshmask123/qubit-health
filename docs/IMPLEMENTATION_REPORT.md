# Implementation & verification report

## Delivery status

A working local research application is implemented. This is a **research
release**, not a clinically validated or production-certified medical service.

| Area | Status |
|---|---|
| React/Vite/TypeScript/Tailwind interface | Implemented; responsive desktop, tablet and mobile |
| Landing, dashboard, datasets, workbench, circuit lab | Functional |
| Comparison, explanations, held-out demonstration, history, reports, methods | Functional |
| Express API, input validation, upload/compute limits, rate limits, CORS | Implemented and tested |
| SQLite datasets, experiment records, reruns and deletion | Implemented and tested |
| Logistic regression, RBF SVM, random forest, gradient boosting | Genuine algorithms; deterministic training and boosting loss-reduction tests |
| Quantum kernel SVM, variational classifier | Implemented using the local state-vector simulator |
| Joint hybrid encoder/circuit/output learning | Implemented; encoder and quantum parameter updates tested |
| Quantum gates, probabilities, expectations, depth, noise | Implemented; Bell-state and numerical derivative tests |
| Shared holdout and fold-local five-fold evaluation | Implemented; split disjointness and coverage tested |
| Explanations, trained feature journey, fixed-model noise sweeps | Exact linear log-odds SHAP for logistic; other explanations explicitly not SHAP |
| CSV / JSON / printable research reports | Implemented; real CSV download tested in Chromium |
| GitHub Actions | Hosted Linux quality gates passed for tested code commit `8108b47`; verified run linked below |
| Vercel / Render | Configurations prepared; not provisioned |
| GitHub remote and public URLs | Existing `reshmask123/qubit-health` reused, pushed normally to `main`, and public repository contents/commit verified. App not publicly deployed. |

## Verification

Checks have been run locally on Windows using portable Node 24.13.0:

- Strict TypeScript client/backend checks pass.
- **34 automated algorithm, preprocessing, database and HTTP/worker integration
  tests pass.**
- Five Chromium end-to-end tests pass: navigation/architecture/empty state,
  mobile/tablet overflow, gate editing/simulation/noise, real API error feedback,
  and actual WDBC seven-model training → trained hybrid journey → explanations → CSV export →
  rerun settings.
- Client production build and backend TypeScript compilation pass.
- A clean `npm ci` succeeds. An initial transient OneDrive/Windows dependency
  file lock was resolved by retrying the clean install; no user files were
  deleted or synchronization settings changed.
- Dependency audit found zero vulnerabilities after updating the CSV parser to a
  patched version.
- Real browser screenshots are included in `docs/screenshots/`. The screenshot
  benchmark uses seven models on 80 WDBC rows, seed 123 and two epochs; it is a separate run from
  the 120-row example below.
- All three allowlisted dataset sources were downloaded and parsed successfully:
  WDBC 569 × 30, Cleveland 303 × 13 (six missing entries), Pima 768 × 8
  (652 physiological zero placeholders marked missing).
- The compiled backend and built frontend preview were also started together.
  The frontend proxy health check succeeds and a compiled-worker seven-model
  WDBC benchmark completed with the seed-42 classification metrics below.
- Exact logistic log-odds SHAP is checked against exhaustive coalition enumeration.
  The real WDBC run's maximum additivity residual was 1.78 × 10⁻¹⁵.
- Feature journey replay tests match the actual hybrid output-layer probability
  and quantum SVM support-vector decision to the recorded holdout prediction.
- Worker protocol tests cover completion/exit races, failed startup, result-less
  clean exit, timeout, immediate slot release and graceful shutdown. A real
  seven-model numerical (nonmedical) regression fixture verifies transport of
  final result records larger than 64 KiB through IPC.
- HTTP handling distinguishes 400 validation, 409 busy, 413 size, 502 source and
  sanitized 500 errors. No internal paths/stacks are returned for unexpected errors.
- A test exposed a deletion race just after worker completion. The API now checks
  the persisted job status, rather than the child process's brief shutdown state,
  before allowing deletion; the corrected integration test passes.
- Automated Lighthouse auditing through the desktop tool was unavailable.
  Keyboard focus styling, reduced-motion support and responsive browser tests
  are present; this is not a claim of a complete accessibility certification.

The initial public GitHub push was verified at commit `67afe8c` with 63 published
files. Local HEAD and the remote commit matched. README, screenshots and CI
workflow were present, with zero forbidden local-data paths found in the
published tree. Subsequent documentation-only commits update this handoff.

Public **application** deployment has not been performed. Publishing source to
GitHub is not the same as verifying public frontend/backend URLs or persistence.
See the live Actions page for hosted workflow results; local test success alone
does not prove successful hosted execution.

The first hosted Linux run exposed a real worker-IPC race: a large final record
could be lost when the child disconnected without waiting for its send callback,
and the parent treated process exit as a missing result before channel drainage.
The worker now awaits terminal-message transmission, and the parent waits for
channel close before declaring a missing result. Regression tests cover both
event ordering and real large-result transport. Hosted verification of the fix
**passed** on code commit `8108b47`:
https://github.com/reshmask123/qubit-health/actions/runs/51776406336.
The initial failed run is retained in Actions history. The successful run
installed dependencies, ran all 34 automated tests, built both applications,
passed all five browser tests and completed the dependency audit. A subsequent
documentation-only commit records this verified result.

## Example measured experiment

This table records a real local experiment, not hardcoded application output:

- Dataset: Wisconsin Diagnostic Breast Cancer.
- Version: `d606af411f3e5be8a317a5a8b652b425aaf0ff38ca683d5327ffff94c3695f4a`.
- Seed: 42; 120 samples; 90 training / 30 holdout.
- Six selected features, no PCA, four qubits, one layer, eight epochs.
- Five-fold cross-validation runs within the training partition.

| Model | Holdout accuracy | Holdout ROC-AUC |
|---|---:|---:|
| Logistic regression | 96.7% | 1.000 |
| RBF SVM | 93.3% | 0.995 |
| Random forest | 96.7% | 0.995 |
| Gradient boosted trees | 96.7% | 1.000 |
| Quantum kernel SVM | 93.3% | 0.976 |
| Variational quantum classifier | 60.0% | 0.694 |
| Hybrid neural–quantum | 93.3% | 0.995 |

The hybrid and quantum-kernel models were 3.33 percentage points below the
logistic baseline in this run. This small, single-seed holdout is **not** evidence
of a general classical or quantum advantage. Different seeds and training
budgets produce different outcomes; the application displays measured results.

## Local operation

Normal Node installation:

```sh
npm ci
npm run dev
```

This workspace's temporary portable tooling:

```powershell
$env:PATH = "$env:LOCALAPPDATA\Temp\opencode\node-v24.13.0-win-x64;$env:LOCALAPPDATA\Temp\opencode\mingit\cmd;$env:PATH"
npm.cmd run dev
```

- Development / local preview: `http://localhost:5173`.
- API health: `http://localhost:4000/api/health`.
- Production build: `npm run build`; local built preview: `npm run preview`.
- Full test commands and browser installation instructions are in `README.md`.

## Unresolved / intentionally unavailable

1. **Cloud account access/approval:** GitHub publishing is complete using the
   authorized existing repository, official browser authentication and a normal
   non-force push. Hosting account access and separate deployment approval are
   still required. Tracked files and all local commits passed forbidden-path and
   credential-pattern scans (checks, not a guarantee of perfect detection).
2. **Free-only deployment:** owner expressly prohibited paid hosting/storage.
   The prepared paid Render disk blueprint must not be applied. A free backend
   needs an approved remote database and tested async store adapter for durable
   history. No cloud resources have been created; see `FREE_DEPLOYMENT_OPTIONS.md`.
3. **Explanation scope:** exact interventional linear SHAP is implemented for
   logistic log-odds only. Nonlinear-model and probability-scale SHAP remain
   unavailable rather than being replaced by mislabeled perturbation effects.
4. **Research limitations:** historical small cohorts; integer-coded categorical
   features treated continuously; one split, no nested tuning; simplified SMO
   can hit its sweep budget; uncalibrated probabilities; one-repeat permutation
   importance; non-additive replacement effects; ideal expectations and a
   single global depolarizing channel.
5. **Operational scope:** one training slot; six-qubit/300-sample budgets;
   single-instance SQLite; no multi-user accounts, regulated audit, data-retention
   automation, high availability, managed backups or clinical workflow.
6. **Environment notes:** Node's SQLite API currently emits an experimental
   warning. Pure-JavaScript TensorFlow is deliberately used for portability;
   its native-backend performance suggestion is not an application error.
7. **Clinical scope:** no real hardware, stage-specific cancer detection,
   prospective validation, clinical calibration, diagnosis or treatment advice.

## Repository & deployment URLs

- Verified public GitHub repository: https://github.com/reshmask123/qubit-health
- CI results: https://github.com/reshmask123/qubit-health/actions
- Public frontend: **not deployed**.
- Public backend: **not deployed**.

Follow `docs/DEPLOYMENT.md` for official browser-based GitHub authentication,
repository reuse/creation, cost approval, hosting configuration and the required
post-deployment verification checklist.
