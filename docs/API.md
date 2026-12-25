# API reference

Development base URL: `http://localhost:4000/api`.
JSON requests use `Content-Type: application/json`. When `WORKSPACE_KEY` is
configured, all routes except health require `X-Workspace-Key`.

| Method | Path | Request / response |
|---|---|---|
| GET | `/health` | `{status:"ok", simulator:true, researchOnly:true}` |
| GET | `/datasets` | Registry plus imported dataset summaries |
| GET | `/datasets/:id` | Downloads if needed, validates, returns preview, missingness, labels and correlations |
| POST | `/datasets/upload` | Multipart `file`, `target`, `name` (optional), `anonymized=true`; returns validated summary |
| POST | `/preprocess` | Benchmark config (models optional); returns training-fitted means, scales, selected columns, PCA and preview |
| POST | `/models/train` | Same complete reproducible evaluation job as `/benchmark` |
| POST | `/benchmark` | Config below; HTTP 202 `{id,status:"running"}` |
| GET | `/experiments` | Latest 100 jobs; use detail endpoint for samples/parameters |
| GET | `/experiments/:id` | Job progress or complete experiment record |
| DELETE | `/experiments/:id` | HTTP 204; running jobs cannot be deleted |
| POST | `/quantum/simulate` | `{qubits,noise,gates}`; complex ideal state, noisy probabilities, Z expectations, depth and norm |
| POST | `/quantum/noise` | Same circuit; fixed seven-level noise sweep from 0 to 1 |
| POST | `/research/predict` | `{experimentId,sampleIndex}`; saved actual predictions for a held-out sample |
| POST | `/explain` | Same request; alternative perturbation effects plus exact linear log-odds SHAP for logistic results when supported |
| GET | `/reports/:id?format=csv` | Download actual benchmark table |
| GET | `/reports/:id` | Download full JSON experiment, parameters and explanations |

```json
{
  "datasetId": "wdbc",
  "seed": 42,
  "samples": 120,
  "testFraction": 0.25,
  "features": 6,
  "pca": 0,
  "qubits": 4,
  "layers": 1,
  "epochs": 8,
  "learningRate": 0.03,
  "noise": 0,
  "trees": 20,
  "models": ["logistic", "svm", "forest", "boosting", "quantum-kernel", "vqc", "hybrid"]
}
```

Add optional `datasetVersion` (SHA-256) on a rerun to reject changed data.
Budgets: 40–300 samples, 4–6 model qubits, 1–2 layers, 1–30 epochs, 1–30 selected
features, PCA 0–6, 5–60 trees, holdout 0.15–0.40, noise 0–1.
The `trees` field controls both forest and boosting estimator counts.
Boosting uses `learningRate` as shrinkage, fixed depth two and L2=1.

Each completed model result contains `featureJourney`, tracing actual trained
parameters for the first holdout sample. Logistic samples also include
`linearShap` (scale: `log-odds`), while `linearShapImportance` contains global
holdout mean absolute log-odds contributions. No probability-scale SHAP is
implied. Older saved records may lack these new fields and can be rerun.

Circuit example (the lab permits 1–6 qubits, up to 100 gates):

```json
{
  "qubits": 4,
  "noise": 0.1,
  "gates": [
    {"type":"H", "target":0},
    {"type":"RY", "target":1, "angle":1.57079632679},
    {"type":"CNOT", "control":0, "target":1}
  ]
}
```

Responses use `{error:"actionable message"}` for errors. Validation errors return
400, key failures 401, missing records 404, busy training/running deletion 409,
oversized bodies/files 413 and rate limits 429. Upstream dataset failures return
502; unexpected internal failures return a sanitized 500 without paths/stacks.
General JSON body limit is 128 KB; CSV upload limit is 2 MB. Rate limit is
180 requests/minute/client. There is one experiment slot, with a ten-minute
timeout. Cross-origin browser requests are allowlisted via `CORS_ORIGINS`.
No external AI inference service is called.
