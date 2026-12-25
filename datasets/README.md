# Dataset provenance

Source definitions live in `server/src/datasets/registry.ts`. Data is downloaded
only from those allowlisted URLs when a dataset is selected, validated, SHA-256
versioned and cached locally. No dataset files, uploads or databases are committed.
There are no generated medical records.

| Dataset | Original attribution | Source & terms | Processing |
|---|---|---|---|
| Wisconsin Diagnostic Breast Cancer | Wolberg, W., Mangasarian, O., Street, N., & Street, W. (1995). DOI: 10.24432/C5DW2B | [UCI](https://archive.ics.uci.edu/dataset/17/breast+cancer+wisconsin+diagnostic), CC BY 4.0 | Drop source ID; B=0, M=1; 569 records, 30 measurements |
| Heart Disease, processed Cleveland subset | Janosi, A., Steinbrunn, W., Pfisterer, M., & Detrano, R. (1988). DOI: 10.24432/C52P4X | [UCI](https://archive.ics.uci.edu/dataset/45/heart+disease), CC BY 4.0 | 303 rows; target 0 vs 1–4; `?` is missing |
| Pima Indians Diabetes | Historical NIDDK benchmark (Smith et al., 1988) | [Download mirror](https://github.com/jbrownlee/Datasets/blob/master/pima-indians-diabetes.data.csv). Original redistribution license not verified; **not bundled or re-licensed**. Review rights before sharing cached data. | 768 rows; target 0/1; zero glucose, blood pressure, skin thickness, insulin and BMI are missing |
| Custom CSV | Uploader attribution | Uploader must have rights and remove identifiers | 30–5,000 rows, binary target, numeric features, 2 MB maximum |

Missing values are retained until training-only mean imputation. Integer-coded
categorical features in Cleveland are currently treated as continuous. The app
does not support stage-specific detection claims, and source cohorts are not
representative clinical populations.

## Adding a source

For an ordinary numeric CSV with a binary label in the last column, add a registry
entry with its unique id, allowlisted raw URL, source, license, feature names and
labels. The generic last-column importer supports these without a new page or
API route. Sources with different formats require an explicitly reviewed parser
in `server/src/services/datasets.ts`; do not silently coerce different labels.

`cache/` is local-only and excluded from Git. Test fixtures in `tests/` are
explicitly nonmedical numerical fixtures used to verify algorithms.
