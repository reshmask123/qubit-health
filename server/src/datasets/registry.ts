export const registry = [
  {
    id: 'wdbc', name: 'Wisconsin Diagnostic Breast Cancer',
    url: 'https://archive.ics.uci.edu/static/public/17/breast+cancer+wisconsin+diagnostic.zip',
    raw: 'https://archive.ics.uci.edu/ml/machine-learning-databases/breast-cancer-wisconsin/wdbc.data',
    source: 'https://archive.ics.uci.edu/dataset/17/breast+cancer+wisconsin+diagnostic',
    license: 'CC BY 4.0 (UCI)', labels: ['Benign', 'Malignant'],
    features: ['radius','texture','perimeter','area','smoothness','compactness','concavity','concave points','symmetry','fractal dimension']
      .flatMap(() => [] as string[]),
  },
  {
    id: 'heart', name: 'UCI Heart Disease — Cleveland',
    raw: 'https://archive.ics.uci.edu/ml/machine-learning-databases/heart-disease/processed.cleveland.data',
    source: 'https://archive.ics.uci.edu/dataset/45/heart+disease',
    license: 'CC BY 4.0 (UCI)', labels: ['No disease', 'Disease present'],
    features: ['age','sex','chest pain type','resting blood pressure','cholesterol','fasting blood sugar','resting ECG','max heart rate','exercise angina','ST depression','ST slope','major vessels','thalassemia'],
  },
  {
    id: 'pima', name: 'Pima Indians Diabetes',
    raw: 'https://raw.githubusercontent.com/jbrownlee/Datasets/master/pima-indians-diabetes.data.csv',
    source: 'https://www.niddk.nih.gov/health-information/diabetes',
    license: 'Historical NIDDK dataset; mirror redistribution terms not verified. Download on demand; excluded from Git.',
    labels: ['Negative', 'Positive'],
    features: ['pregnancies','glucose','diastolic pressure','skin thickness','insulin','BMI','pedigree function','age'],
  },
];
registry[0].features = ['mean', 'SE', 'worst'].flatMap(s =>
  ['radius','texture','perimeter','area','smoothness','compactness','concavity','concave points','symmetry','fractal dimension'].map(f => `${f} ${s}`));
