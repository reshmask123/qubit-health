# Architecture & implementation

```mermaid
flowchart LR
  UI[React / Vite / TypeScript] -->|REST / same-origin dev proxy| API[Express API]
  API --> Validation[Zod / upload limits / CORS / rate limit]
  API --> DB[(SQLite WAL)]
  API --> Loader[Allowlisted dataset importer]
  Loader --> UCI[Public sources]
  API --> Worker[Isolated Node child process]
  Worker --> PP[Fold-local preprocessing]
  PP --> Classical[Logistic / RBF SVM / forest / gradient boosting]
  PP --> Quantum[Fidelity SVM / variational classifier]
  PP --> Hybrid[Joint neural encoder + variational circuit + skip head]
  Classical --> Eval[Holdout / five-fold CV / ROC / perturbation / noise]
  Quantum --> Eval
  Hybrid --> Eval
  Eval --> API
```

## Modules

- `client/src/pages/`: dataset and quantum laboratory interfaces.
- `client/src/App.tsx`: workspace shell, dashboard, experiment configuration,
  comparisons, explanations, held-out demonstration, history, reports, methods.
- `server/src/routes/`: REST transport; `controllers/`: worker job lifecycle.
- `services/`: dataset ingestion and benchmark orchestration.
- `datasets/processing.ts`: validation, training-only imputation, scaling, feature
  ranking, covariance-eigendecomposition PCA.
- `ml/classical.ts`: TensorFlow.js logistic regression; binary soft-margin SVM
  using simplified SMO (C=1, RBF γ=1/d); bootstrap/random-feature CART forest.
- `ml/quantum.ts`: VQC and jointly trained hybrid dense encoder/circuit/head.
- `ml/boosting.ts`: sequential binary-logistic Newton boosting, depth-two trees,
  minimum three rows per leaf, L2=1 and configurable shrinkage/estimator count.
- `quantum/simulator.ts`: complex pure-state representation, H/RY/RZ/CNOT,
  exact probability/expectation evaluation, fidelity, global depolarization.
- `evaluation/metrics.ts`: confusion metrics and tie-aware empirical ROC-AUC.
- `explainability/perturbation.ts`: held-out permutation importance and individual
  training-mean replacement effects, kept separate from model training.
- `explainability/linear-shap.ts`: exact interventional Shapley values for
  logistic regression's linear log-odds function, not sigmoid probabilities.
- `services/journey.ts`: traces each actual fitted model's first holdout sample.
  Hybrid traces include the trained encoder, angles, gates, expectations, skip
  features and output logit. Kernel traces expose support-vector overlaps rather
  than implying that Z expectations are the SVM inputs.
- `database/store.ts`: parameterized SQLite access and persistence.

## Scientific protocol

1. Load actual source data; store a content hash and source attribution.
2. Seeded proportional subsample with at least ten examples per class.
3. Create a common stratified holdout (default 25%).
4. Make five stratified folds **within the training partition**.
5. For every model/fold, fit mean imputation, standardization, supervised
   absolute-correlation ranking and optional PCA using fold-training rows only.
6. Compute fold metrics, then fit one final pipeline/model on all training rows.
7. Compute untouched holdout metrics, ROC, measured fit/inference wall time.
8. Explain using held-out permutation accuracy reduction (one repeat) and
   per-sample one-feature replacement with the training mean. For logistic
   regression additionally compute exact interventional linear log-odds SHAP
   against the training-set background means.
9. Apply an inference-only noise sweep with trained parameters held fixed.
10. Compare quantum/hybrid holdout accuracy with the selected classical baseline.
    The baseline is logistic regression if selected, otherwise the first selected
    classical model. Differences within one percentage point are called similar;
    this is a descriptive rule, **not a significance test**.

Feature ranking is supervised; no full-dataset exploratory statistics are reused
by the benchmark pipeline. A feature count above the dataset dimension is capped.
PCA uses the leading eigenvectors of training standardized covariance, with output
dimension capped by selected features.

## Hybrid learning

The encoder outputs `2*q` independent bounded angles:
`a_j = π tanh(W_j x + b_j)`. Each angle is applied exactly once, to RY or RZ.
Trainable circuit layers add independent RY/RZ rotations and a CNOT chain. Exact
Pauli-Z expectations are concatenated with preprocessed classical features and
fed to a sigmoid output. All encoder, circuit and output parameters are jointly
updated via SGD and cross-entropy, with small classical L2 regularization.

For a single rotation parameter:
`∂⟨Z⟩/∂θ = [⟨Z⟩(θ+π/2) − ⟨Z⟩(θ−π/2)] / 2`.
The encoder uses this derivative and the tanh chain rule. The VQC uses the same
circuit/head without the neural encoder or classical skip features.

## Kernel & probability limitations

Quantum kernel values are pure-state squared overlaps. With global depolarization,
the kernel is Hilbert–Schmidt overlap:
`(1−p)^2 F + (2p−p²)/2^q`. This is PSD but is not a hardware-estimated kernel.
The fixed common entangling unitary does not itself increase the fidelity
kernel's expressivity. SVM outputs use a training-only sigmoid score mapping,
not cross-validated clinical calibration. Simplified SMO may exhaust its sweep
budget; solver status is saved in model details.

## Exact linear SHAP

For the linear log-odds function `f(x)=b+Σ w_j x_j`, define the interventional
game `v(S)=E[f(x_S,X_notS)]` with the fitted training background. Every marginal
contribution of feature j is `w_j(x_j−E[X_j])`, independent of coalition S.
Therefore its exact Shapley value is `φ_j=w_j(x_j−E[X_j])`, with baseline
`b+Σ w_j E[X_j]`. Baseline plus contributions reconstructs the log-odds, **not
the probability**. Tests compare this analytic result with explicit enumeration
of every coalition. PCA axes are labeled PC1, PC2, etc.; they are not presented
as original biomedical feature attributions. Conditional and nonlinear SHAP are
not implemented. Alternative perturbation methods remain explicitly not SHAP.

## Persistence & jobs

The parent owns SQLite and accepts one concurrent experiment. An isolated child
does computation and emits real fold-level progress via IPC. It is terminated
after ten minutes. A server restart marks incomplete records failed with a
rerun message. Completed records include split indices, fold membership, config,
training parameters, explanations, timings, metrics and actual per-model circuit
traces. Older illustrative-only records are identified in the UI and must be
rerun to generate the trained trace.
Held-out predictions are saved outputs of actual fitted models; demonstration
requests never accept arbitrary patient measurements or generate new scores.

Completion releases the training slot immediately; late exit messages cannot
overwrite a completed job. Exit without a result, startup/IPC failure and
timeouts persist failed records. Graceful shutdown terminates active work and
saves its reproducible configuration before closing SQLite.

SQLite is a single-instance research-store choice, not a horizontally scalable
multi-tenant database. The optional shared workspace key restricts access but is
not user authentication or authorization. Deploy one backend replica with a
persistent disk. Use managed PostgreSQL and per-user auth before multi-user use.

## Intentionally unavailable

Nonlinear-model and probability-scale SHAP, real quantum hardware, finite-shot simulation,
realistic gate-level noise, clinical calibration, disease-stage prediction,
multi-tenant accounts and validated patient diagnosis.
