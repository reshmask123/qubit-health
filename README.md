# QubitHealth

Repository: https://github.com/reshmask123/qubit-health

Quality checks: https://github.com/reshmask123/qubit-health/actions

**Hybrid Quantum-Classical Machine Learning Platform for Early Disease Detection Research**

A functional JavaScript/TypeScript biomedical benchmark workbench. Compare
classical, simulated quantum and jointly trained hybrid models using real public
datasets, shared data splits and inspectable experiment records.

> Research and education only. Not a diagnostic device, validated patient risk
> calculator or early-stage screening system. All quantum computation is
> classically simulated. Quantum advantage is evaluated, never assumed.

## Run locally

Requires **Node 24 LTS (≥24.13, <25)** and npm. No Python, native TensorFlow,
paid API or external AI service is required.

```sh
npm ci
cp .env.example .env
npm run dev
```

On Windows use `Copy-Item .env.example .env`; if script policy blocks npm, use
`npm.cmd`. See [portable tooling notes](docs/DEPLOYMENT.md#local) for this workspace.

- Frontend: **http://localhost:5173**
- Backend health: **http://localhost:4000/api/health**
- First dataset selection downloads an attributed public source, then caches it.

```sh
npm run lint    # strict TypeScript checks, client and server
npm test        # algorithm, database and actual HTTP/worker integration tests
npx playwright install chromium
npm run test:e2e # browser navigation, mobile, circuits, real-data benchmark and exports
npm run build   # production frontend and backend compilation
npm start       # compiled backend; serve client/dist with Vercel or static hosting
```

## What works

- Editorial homepage, research dashboard and responsive navy/teal workspace.
- WDBC, processed Cleveland heart disease and historical Pima dataset importers;
  numeric binary-target CSV validation, missingness, previews and correlation.
- Training-only mean imputation, scaling, supervised feature ranking and PCA.
- TensorFlow.js logistic regression, RBF SVM (SMO), randomized bootstrap CART,
  and genuine logistic gradient boosting with regularized Newton trees.
- Quantum fidelity-kernel SVM and parameter-shift variational classifier.
- **Jointly trainable hybrid** dense encoder, RY/RZ/CNOT circuit, measurement
  head and classical skip features—not a classical model relabeled quantum.
- Interactive H/RY/RZ/CNOT circuit editor, exact complex states, probabilities,
  expectations, depth, normalization and global-depolarization noise sweeps.
- Identical stratified holdouts and five-fold training CV; accuracy, precision,
  sensitivity, specificity, F1, tie-aware ROC-AUC, confusion matrices, false
  classification rates, timing, simulator-call costs and CV variability.
- Fixed-model classification noise sweeps, descriptive quantum advantage
  assessments, actual trained-model feature journeys and qualified explanations.
- Exact interventional linear SHAP for logistic **log-odds**, verified against
  explicit Shapley coalition enumeration. Other models retain separately labeled
  permutation and training-mean replacement explanations.
- Saved held-out benchmark sample demonstrations, SQLite experiment history,
  version-checked reruns, deletion, CSV/full JSON export and printable reports.
- Validated REST API, upload/body/compute limits, secure CORS, rate limiting,
  optional workspace key, isolated training workers and actual progress updates.
- Automated tests, CI workflow and Vercel/Render deployment preparation.

**Explicitly unavailable:** nonlinear-model/probability-scale SHAP, real quantum hardware,
clinical calibration, realistic gate-level noise and multi-user accounts.

## Interface

Screenshots are captured from the running application after real-data testing,
not generated mockups. See [implementation report](docs/IMPLEMENTATION_REPORT.md)
for exact verification status.

![Actual benchmark comparison](docs/screenshots/analysis.png)
![Actual quantum circuit laboratory](docs/screenshots/quantum.png)

## Structure

```text
client/                    React, Vite, TypeScript, Tailwind, Recharts, Lucide
server/src/
  routes/                  REST endpoints
  controllers/             Asynchronous experiment lifecycle
  services/                Dataset import and benchmark orchestration
  datasets/                Registry, CSV validation, preprocessing and PCA
  ml/                      Classical, quantum and hybrid classifiers
  quantum/                 Complex state-vector simulation
  evaluation/              Metrics and empirical ROC
  explainability/          Exact linear log-odds SHAP and alternative perturbation methods
  middleware/              Request validation and computational budgets
  database/                SQLite persistence
datasets/                  Source attribution; local cache excluded from Git
tests/                     Algorithms, HTTP APIs, worker lifecycle, database
docs/                      Architecture, API, deployment and verification
.github/workflows/ci.yml    Install → lint → tests → build → dependency audit
```

## Method and limitations

Default experiments use 120 seeded samples, a 25% stratified holdout and five CV
folds within training. Each fold refits its entire preprocessing pipeline.
No fabricated scores, medical records or preloaded fake charts are used.

Small historical cohorts, continuous encoding of categorical variables, a
single split, short training budgets, uncalibrated probabilities and simplified
global noise materially limit conclusions. This is not an independent clinical
validation study. Timing on a CPU simulator cannot establish hardware speedup.
All explanations are non-causal. Only the logistic linear log-odds method is
exact SHAP; replacement effects and permutation importance are **not SHAP**.

Source details and license caveats: [dataset attribution](datasets/README.md).
Inter and IBM Plex Mono are self-hosted through OFL-licensed font packages.

## Documentation & publishing

- [Architecture and mathematical methods](docs/ARCHITECTURE.md)
- [REST API](docs/API.md)
- [GitHub and deployment handoff](docs/DEPLOYMENT.md)
- [Free deployment options and approval checklist](docs/FREE_DEPLOYMENT_OPTIONS.md)
- [Implementation and verification report](docs/IMPLEMENTATION_REPORT.md)

No GitHub push or public cloud deployment is implied by the configuration files.
Owner authorization, GitHub browser authentication and cloud account access are
required. The owner has prohibited paid hosting/storage: **do not apply the
disk-backed paid `render.yaml` blueprint**. See the free deployment options;
durable free hosting requires a tested remote database adapter. Never use
ephemeral SQLite storage and claim durable history.

## Privacy and security scope

Only anonymized benchmark data is permitted. Data is processed on your backend,
not sent to external AI providers. Local data, uploads, databases, secrets and
build artifacts are excluded from Git. A shared workspace key is available,
but production multi-tenant use needs proper identity, access controls, audit,
retention, backups and infrastructure review.

## License

[MIT](LICENSE) for application code. Dataset and font licenses are separate.
