import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { Activity, ArrowDownToLine, ArrowRight, BookOpen, ChartNoAxesCombined, ChevronRight, CircleHelp, CircuitBoard, Database, FlaskConical, History, LayoutDashboard, Menu, Microscope, Play, Settings2, ShieldCheck, X } from 'lucide-react';
import { ResponsiveContainer, CartesianGrid, XAxis, YAxis, Tooltip, LineChart, Line, BarChart, Bar, Legend } from 'recharts';
import { api, colors, download, modelDescriptions, names, num, pct } from './api';
import { Datasets } from './pages/Datasets';
import { Quantum } from './pages/Quantum';
import { Research, useResearch } from './state';
import { LinearShap } from './pages/LinearShap';
const nav = [
  ['/dashboard','Overview',LayoutDashboard], ['/datasets','Dataset explorer',Database],
  ['/workbench','Experiment workbench',FlaskConical], ['/quantum','Quantum circuit lab',CircuitBoard],
  ['/analysis','Comparative analysis',ChartNoAxesCombined], ['/explain','Model explanations',Microscope],
  ['/predict','Research demonstration',Activity], ['/history','Experiment history',History],
  ['/reports','Research reports',BookOpen],
] as const;
export function App() {
  const [datasets, setDatasets] = useState<any[]>([]), [experiments, setExperiments] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null), [error, setError] = useState(''), [menu, setMenu] = useState(false);
  const [health, setHealth] = useState(false), location = useLocation();
  const refresh = async () => {
    try {
      const [ds, es] = await Promise.all([api('/datasets'), api('/experiments')]);
      setDatasets(ds); setExperiments(es); setHealth(true);
      if (selected && !es.some((e: any) => e.id === selected.id)) {
        setSelected(null); localStorage.removeItem('experiment');
      }
      if (!selected) {
        const id = localStorage.getItem('experiment') || es.find((e: any) => e.status === 'completed')?.id;
        if (id && es.some((e: any) => e.id === id)) setSelected(await api(`/experiments/${id}`));
      }
    } catch (e) { setHealth(false); setError((e as Error).message); }
  };
  const select = async (id: string) => { setSelected(await api(`/experiments/${id}`)); localStorage.setItem('experiment', id); };
  useEffect(() => { void refresh(); }, []);
  useEffect(() => { setMenu(false); setError(''); window.scrollTo(0,0); }, [location.pathname]);
  useEffect(() => {
    if (!experiments.some(e => e.status === 'running')) return;
    const timer = setInterval(() => { void refresh(); if (selected?.status === 'running') void select(selected.id).catch(e => setError(e.message)); }, 1500);
    return () => clearInterval(timer);
  }, [experiments, selected]);
  const title = nav.find(n => n[0] === location.pathname)?.[1] || (location.pathname === '/about' ? 'Methodology & limitations' : 'Research platform');
  return <Research.Provider value={{ datasets, experiments, selected, select, refresh, error, setError }}>
    <div className="app-shell">
      <aside className={menu ? 'sidebar open' : 'sidebar'}>
        <Link to="/" className="brand"><img src="/logo.svg" alt=""/><span>QubitHealth<small>RESEARCH PLATFORM</small></span></Link>
        <div className="workspace-label">WORKSPACE <span>01</span></div>
        <nav aria-label="Main navigation">{nav.map(([href,label,Icon]) => <NavLink key={href} to={href}><Icon size={17}/>{label}</NavLink>)}</nav>
        <div className="sidebar-bottom">
          <NavLink to="/about"><CircleHelp size={17}/>Methodology & limitations</NavLink>
          <button className="text-button" onClick={() => { const key = prompt('Workspace access key (stored only in this browser tab)'); if (key !== null) { sessionStorage.setItem('workspace-key', key); void refresh(); } }}><Settings2 size={16}/>Access key</button>
          <div className="simulator-status"><span className={health ? 'status-dot' : 'status-dot offline'}/><div>{health ? 'Research API connected' : 'Connecting to research API'}<small>Classical state-vector simulator</small></div></div>
        </div>
      </aside>
      <div className="main-shell"><header className="topbar"><div className="flex items-center gap-3"><button className="mobile-menu icon-button" aria-label="Toggle navigation" onClick={() => setMenu(!menu)}>{menu ? <X size={20}/> : <Menu size={20}/>}</button><span className="breadcrumb">Workspace <ChevronRight size={13}/> <strong>{title}</strong></span></div><span className="research-label"><ShieldCheck size={15}/> Research use only</span></header>
        <main id="main-content">
          {error && <div role="alert" className="error-banner">{error}<button aria-label="Dismiss error" onClick={() => setError('')}><X size={16}/></button></div>}
          <Routes>
            <Route path="/" element={<Landing/>}/><Route path="/dashboard" element={<Dashboard/>}/>
            <Route path="/datasets" element={<Datasets/>}/><Route path="/workbench" element={<Workbench/>}/>
            <Route path="/quantum" element={<Quantum/>}/><Route path="/analysis" element={<Analysis/>}/>
            <Route path="/explain" element={<Explain/>}/><Route path="/predict" element={<Explain prediction/>}/>
            <Route path="/history" element={<HistoryPage/>}/><Route path="/reports" element={<Reports/>}/>
            <Route path="/about" element={<About/>}/><Route path="*" element={<Empty title="Page not found" text="Return to the research overview."/>}/>
          </Routes>
        </main><footer>QubitHealth <span>Public benchmark data. Simulated quantum circuits. No clinical diagnosis.</span><Link to="/about">Research limitations ↗</Link></footer>
      </div>
    </div>
  </Research.Provider>;
}
export function PageHead({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description: string; action?: ReactNode }) {
  return <div className="page-head"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1><p>{description}</p></div>{action}</div>;
}
export function Empty({ title = 'No experiment selected', text = 'Run an experiment to populate this view with measured results.' }: { title?: string; text?: string }) {
  return <div className="empty-state"><FlaskConical size={30}/><h2>{title}</h2><p>{text}</p><Link className="button" to="/workbench">Open workbench <ArrowRight size={15}/></Link></div>;
}
function ExperimentPicker() {
  const { experiments, selected, select, setError } = useResearch();
  return <label className="experiment-picker">Experiment<select value={selected?.id || ''} onChange={e => void select(e.target.value).catch(e => setError(e.message))}><option value="" disabled>Select a completed experiment</option>{experiments.filter(e => e.status === 'completed').map(e => <option key={e.id} value={e.id}>{e.dataset.name} · {e.id.slice(0,8)}</option>)}</select></label>;
}
function Landing() {
  const [stage, setStage] = useState(0);
  const stages = [
    ['Biomedical data','Public, anonymized benchmark datasets, including Wisconsin Diagnostic Breast Cancer and UCI Heart Disease.'],
    ['Leakage-safe processing','Training-only mean imputation, standardization, supervised feature ranking and optional PCA. Each fold fits its own pipeline.'],
    ['Three model pathways','Compare classical baselines, quantum fidelity kernels and jointly trained hybrid neural–quantum models.'],
    ['Shared evaluation','Identical stratified holdouts, five-fold training cross-validation, measured execution times and transparent limitations.'],
  ];
  return <>
    <div className="landing-hero"><div className="eyebrow">QUANTUM–CLASSICAL BIOMEDICAL RESEARCH</div><h1>Better questions.<br/>Reproducible experiments.</h1><p>Investigate how quantum-generated features change disease classification. Compare them against established classical models—without assuming an advantage.</p><Link className="button" to="/workbench">Launch research workspace <ArrowRight size={17}/></Link><Link className="inline-link" to="/about">Read the methodology</Link></div>
    <section className="architecture panel"><div className="section-heading"><div><div className="eyebrow">THE EXPERIMENT PIPELINE</div><h2>From benchmark data to evidence</h2></div><span className="muted text-sm">Select a stage to inspect</span></div><div className="pipeline">{stages.map(([label],i) => <button className={stage === i ? 'active' : ''} key={label} onClick={() => setStage(i)}><span>0{i+1}</span>{label}<ArrowRight size={16}/></button>)}</div><div className="pipeline-description"><span className="mono">0{stage+1}</span><p>{stages[stage][1]}</p></div></section>
    <div className="editorial-grid"><section><div className="eyebrow">THE RESEARCH QUESTION</div><h2>Can a different feature space<br/>change what a model learns?</h2><p>Biomedical datasets contain complex, correlated measurements. This workspace tests whether simulated quantum representations add useful information beyond strong classical baselines.</p><p>Benchmark classification is not early-stage detection. Stage-specific clinical evidence and prospective validation would be required before any patient-facing use.</p></section><section className="comparison-list">{[['01','Classical','Logistic regression, RBF SVM and randomized decision forests.'],['02','Quantum','Fidelity-kernel SVM and parameterized circuits with exact expectation measurements.'],['03','Hybrid','A trainable neural encoder, quantum circuit and classical output layer with skip features.']].map(([n,t,d]) => <div key={n}><span className="mono">{n}</span><div><h3>{t}</h3><p>{d}</p></div></div>)}</section></div>
    <div className="notice"><ShieldCheck size={20}/><div><strong>Research, not diagnosis.</strong><p>No real quantum hardware. No clinical risk scores. No claim that quantum models are superior. Every conclusion is tied to an actual experiment.</p></div></div>
  </>;
}
function Dashboard() {
  const { experiments, datasets, selected } = useResearch();
  const complete = experiments.filter(e => e.status === 'completed'), latest = complete[0];
  const result = selected?.status === 'completed' ? selected : null;
  const trend = [...complete].reverse().slice(-12).map((e, i) => ({ experiment: i + 1, ...Object.fromEntries(e.results.map((r: any) => [r.name, r.metrics.accuracy])) }));
  return <>
    <PageHead eyebrow="RESEARCH OVERVIEW" title="Research dashboard" description="A clear record of your datasets, experiments and measured model performance." action={<Link to="/workbench" className="button"><Play size={15}/>New experiment</Link>}/>
    <div className="summary-strip">{[[datasets.length,'Available datasets'],[complete.length,'Completed experiments'],[experiments.filter(e => e.status === 'running').length,'Running experiments'],[Object.keys(names).length,'Implemented models']].map(([v,l]) => <div key={l}><span className="metric-number">{v}</span><span>{l}</span></div>)}</div>
    <div className="two-column wide-left"><section className="panel"><div className="section-heading"><h2>Latest benchmark</h2><Link to="/analysis" className="inline-link">Inspect results <ArrowRight size={14}/></Link></div>{result ? <><p className="muted text-sm">{result.dataset.name} · {result.split.test.length} holdout samples · seed {result.config.seed}</p><PerformanceChart results={result.results}/></> : <div className="compact-empty">No measured results yet. Run your first benchmark to begin.</div>}</section><section className="panel"><div className="section-heading"><h2>Research protocol</h2><CircuitBoard size={20}/></div><dl className="facts"><dt>Execution</dt><dd>Local CPU simulation</dd><dt>Qubit register</dt><dd>4–6 qubits</dd><dt>Validation</dt><dd>Five-fold, stratified</dd><dt>Data leakage controls</dt><dd>Training-only fitting</dd><dt>Latest dataset</dt><dd>{latest?.dataset.name || 'Not yet evaluated'}</dd></dl><Link to="/about" className="inline-link">Review methodology <ArrowRight size={14}/></Link></section></div>
    <section className="panel"><div className="section-heading"><h2>Recent experiments</h2><Link to="/history" className="inline-link">View history <ArrowRight size={14}/></Link></div><ExperimentTable rows={experiments.slice(0,5)}/></section>
    {trend.length > 0 && <section className="panel"><div className="section-heading"><h2>Holdout performance across experiments</h2><span className="muted text-sm">Different datasets or settings are not directly comparable</span></div><div className="chart"><ResponsiveContainer><LineChart data={trend}><CartesianGrid stroke="#e7edf1" vertical={false}/><XAxis dataKey="experiment"/><YAxis domain={[0,1]} tickFormatter={pct}/><Tooltip formatter={(v: any) => pct(v)}/><Legend/>{Object.keys(names).map((n,i) => <Line key={n} type="linear" dataKey={n} name={names[n]} stroke={colors[i]} connectNulls={false}/>)}</LineChart></ResponsiveContainer></div></section>}
  </>;
}
const defaults = { datasetId: 'wdbc', seed: 42, samples: 120, testFraction: 0.25, features: 6, pca: 0, qubits: 4, layers: 1, epochs: 8, learningRate: 0.03, noise: 0, trees: 20, models: ['logistic','quantum-kernel','hybrid'] };
function Workbench() {
  const { datasets, selected, select, refresh, setError } = useResearch();
  const [config, setConfig] = useState<any>(() => JSON.parse(sessionStorage.getItem('rerun') || 'null') || defaults);
  const [busy, setBusy] = useState(false);
  useEffect(() => { sessionStorage.removeItem('rerun'); }, []);
  const update = (k: string, v: unknown) => setConfig({ ...config, [k]: v });
  const run = async () => {
    setBusy(true); setError('');
    try { const job = await api('/benchmark', config); await select(job.id); await refresh(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const active = selected?.status === 'running';
  return <>
    <PageHead eyebrow="EXPERIMENT WORKBENCH" title="One dataset. Three pathways." description="Configure a reproducible comparison. Every model receives identical splits and fold-local preprocessing."/>
    <div className="workbench-layout"><div>
      <section className="panel"><div className="section-heading"><h2><span className="step">01</span>Data & evaluation</h2><Database size={18}/></div>
        <label>Benchmark dataset<select value={config.datasetId} onChange={e => update('datasetId',e.target.value)}>{datasets.map(d => <option value={d.id} key={d.id}>{d.name}</option>)}</select></label>
        <div className="form-grid">{[['seed','Random seed',1],['samples','Sample budget (40–300)',1],['features','Selected features (1–30)',1],['pca','PCA dimensions (0 = off)',1]].map(([k,l,s]) => <label key={k}>{l}<input type="number" step={s} value={config[k]} onChange={e => update(String(k),Number(e.target.value))}/></label>)}
        <label>Holdout fraction<select value={config.testFraction} onChange={e => update('testFraction',Number(e.target.value))}><option value={0.2}>20%</option><option value={0.25}>25%</option><option value={0.3}>30%</option></select></label><label>Cross-validation<input value="5 stratified folds · training partition" readOnly/></label></div>
        <div className="small-note">Mean imputation → standardization → training-only feature ranking → optional PCA. Fitted independently in every fold.</div>
      </section>
      <section className="panel"><div className="section-heading"><h2><span className="step">02</span>Model pathways</h2><Settings2 size={18}/></div>
        <div className="model-options">{Object.entries(names).map(([id,label]) => <label key={id} className={`model-option ${config.models.includes(id) ? 'chosen' : ''}`}><input type="checkbox" checked={config.models.includes(id)} onChange={e => update('models',e.target.checked ? [...config.models,id] : config.models.filter((m: string) => m !== id))}/><span><strong>{label}</strong><small>{modelDescriptions[id]}</small></span></label>)}</div>
        <p className="small-note">Boosting uses depth-two logistic Newton trees; estimator count and learning rate control its training. Exact linear SHAP is supported for logistic log-odds only; nonlinear explanations remain explicitly labeled alternatives.</p>
      </section>
      <section className="panel"><div className="section-heading"><h2><span className="step">03</span>Training & circuit</h2><CircuitBoard size={18}/></div><div className="form-grid">
        {([['qubits','Qubits',1],['layers','Entangling layers',1],['epochs','Training epochs',1],['learningRate','Learning rate',0.001],['trees','Tree ensemble estimators',1],['noise','Global depolarizing probability',0.01]] as const).map(([k,l,step]) => <label key={k}>{l}<input type="number" step={step} value={config[k]} onChange={e => update(k,Number(e.target.value))}/></label>)}
      </div></section>
    </div><aside className="experiment-summary"><div className="eyebrow">EXECUTION PROTOCOL</div><h2>Reproducible by design</h2><dl className="facts"><dt>Selected models</dt><dd>{config.models.length}</dd><dt>Fitting runs</dt><dd>{config.models.length * 6} (CV + holdout)</dd><dt>Quantum backend</dt><dd>State-vector simulator</dd><dt>Register dimension</dt><dd>{2 ** config.qubits} amplitudes</dd><dt>Data destination</dt><dd>Your backend only</dd></dl><p className="muted text-sm">The sample budget limits CPU cost. These small experiments are exploratory—not clinical validation.</p>
      <button className="button full" disabled={busy || active || !config.models.length} onClick={() => void run()}><Play size={16}/>{busy ? 'Submitting…' : active ? 'Experiment running' : 'Run comparative experiment'}</button>
      {selected && <div className="run-status" aria-live="polite"><strong>{selected.status === 'running' ? 'Training in progress' : selected.status === 'completed' ? 'Experiment complete' : 'Experiment failed'}</strong><p>{selected.message}</p>{active && <progress max={1} value={selected.progress}/>}<span className="mono">{selected.id.slice(0,8)}</span>{selected.error && <p className="error-text">{selected.error}</p>}{selected.status === 'completed' && <Link to="/analysis" className="inline-link">Inspect measured results <ArrowRight size={14}/></Link>}</div>}
      <div className="small-note"><ShieldCheck size={16}/> Public benchmark data only. Outputs must not be used for patient care.</div>
    </aside></div>
  </>;
}
export function PerformanceChart({ results }: { results: any[] }) {
  const data = results.map(r => ({ name: names[r.name], Accuracy: r.metrics.accuracy, Sensitivity: r.metrics.sensitivity, Specificity: r.metrics.specificity }));
  return <div className="chart"><ResponsiveContainer><BarChart data={data} barGap={3} margin={{left:0,right:10,bottom:25}}><CartesianGrid vertical={false} stroke="#e7edf1"/><XAxis dataKey="name" tick={{fontSize:10}} interval={0} tickFormatter={v => String(v).replace('Logistic regression','Logistic').replace('RBF support vector machine','RBF SVM').replace('Quantum kernel SVM','Q. kernel').replace('Hybrid neural–quantum','Hybrid').replace('Variational quantum classifier','VQC').replace('Random forest','Forest').replace('Gradient boosted trees','Boosting')}/><YAxis domain={[0,1]} tickFormatter={pct} tick={{fontSize:11}}/><Tooltip formatter={(v: any) => pct(v)}/><Legend/><Bar isAnimationActive={false} dataKey="Accuracy" fill="#087F8C" radius={[2,2,0,0]}/><Bar isAnimationActive={false} dataKey="Sensitivity" fill="#102A43" radius={[2,2,0,0]}/><Bar isAnimationActive={false} dataKey="Specificity" fill="#7564A8" radius={[2,2,0,0]}/></BarChart></ResponsiveContainer></div>;
}
function Analysis() {
  const { selected: e } = useResearch();
  return <><PageHead eyebrow="MEASURED RESULTS" title="Comparative analysis" description="Shared holdout evaluation, training-partition cross-validation and explicit computational trade-offs." action={<ExperimentPicker/>}/>
    {e?.status !== 'completed' ? <Empty/> : <>
      <div className="metadata-bar"><span>{e.dataset.name}</span><span>Seed <b>{e.config.seed}</b></span><span>{e.split.training.length} training / {e.split.test.length} test</span><span>{num(e.durationMs / 1000)} s total</span></div>
      <section className="panel"><div className="section-heading"><h2>Performance inspector</h2><span className="muted text-sm">Threshold 0.50 · positive class: {e.dataset.labels[1]}</span></div><div className="table-wrap"><table><thead><tr>{['Model','Accuracy','Precision','Sensitivity','Specificity','F1','ROC-AUC','CV accuracy ± SD','Train (ms)','Inference (ms)'].map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{e.results.map((r: any) => <tr key={r.name}><td><strong>{names[r.name]}</strong></td>{['accuracy','precision','sensitivity','specificity','f1','auc'].map(k => <td key={k} className="mono">{pct(r.metrics[k])}</td>)}<td className="mono">{pct(r.cvMean)} ± {pct(r.cvStd)}</td><td className="mono">{num(r.trainingMs)}</td><td className="mono">{num(r.inferenceMs)}</td></tr>)}</tbody></table></div></section>
      <div className="two-column"><section className="panel"><div className="section-heading"><h2>Classification performance</h2></div><PerformanceChart results={e.results}/></section><section className="panel"><div className="section-heading"><h2>Empirical ROC curves</h2></div><div className="chart"><ResponsiveContainer><LineChart margin={{bottom:18,right:16}}><CartesianGrid stroke="#e7edf1"/><XAxis type="number" dataKey="fpr" domain={[0,1]} label={{value:'False positive rate',position:'insideBottom',offset:-10}} tick={{fontSize:10}}/><YAxis type="number" dataKey="tpr" domain={[0,1]} tick={{fontSize:10}}/><Tooltip/><Legend verticalAlign="top"/>{e.results.map((r: any,i: number) => <Line isAnimationActive={false} key={r.name} data={r.metrics.roc} type="linear" dataKey="tpr" name={names[r.name]} stroke={colors[i]} dot={false}/>)}</LineChart></ResponsiveContainer></div></section></div>
      <section className="panel"><div className="section-heading"><h2>Quantum advantage assessment</h2><span className="muted text-sm">Descriptive comparison, not statistical significance</span></div>{e.advantage.length ? e.advantage.map((a: any) => <div className="advantage-row" key={a.model}><strong>{names[a.model]}</strong><span className="mono">{a.accuracyDelta == null ? 'No baseline' : `${a.accuracyDelta >= 0 ? '+' : ''}${(a.accuracyDelta * 100).toFixed(2)} pp`}</span><span>{a.trainingCostRatio == null ? '—' : `${a.trainingCostRatio.toFixed(2)}× training time`}</span><p>{a.conclusion}</p></div>) : <p>No quantum model was selected.</p>}</section>
      <section className="panel"><div className="section-heading"><h2>Fixed-model noise robustness</h2><span className="muted text-sm">No retraining · one global depolarizing channel</span></div><p className="small-note">The learned model and holdout remain fixed as the measurement noise changes. Quantum-kernel noise mixes both kernel states; the hybrid retains its classical skip path. This is not a hardware noise forecast.</p>{e.results.some((r: any) => r.noiseRobustness) ? <div className="chart"><ResponsiveContainer><LineChart><CartesianGrid stroke="#e7edf1"/><XAxis type="number" dataKey="noise" domain={[0,1]}/><YAxis domain={[0,1]} tickFormatter={pct}/><Tooltip formatter={(v: any) => pct(v)}/><Legend/>{e.results.filter((r: any) => r.noiseRobustness).map((r: any,i: number) => <Line key={r.name} data={r.noiseRobustness} dataKey="accuracy" name={names[r.name]} stroke={colors[i]} type="linear"/>)}</LineChart></ResponsiveContainer></div> : <p>No quantum model selected.</p>}<details><summary>Inspect computational cost counters</summary><pre className="numeric-view">{JSON.stringify(e.results.map((r: any) => ({model:r.name,...r.cost})),null,2)}</pre><p className="small-note">Circuit and gate counters include cross-validation, final fitting, predictions, perturbations and noise sweeps. They are measured simulator calls, not floating-point operation counts.</p></details></section>
      <section className="panel"><div className="section-heading"><h2>False classifications</h2><span className="muted text-sm">Rows = actual · columns = predicted · class 0 / class 1</span></div><div className="confusion-row">{e.results.map((r: any) => <div key={r.name}><h3>{names[r.name]}</h3><div className="confusion">{r.metrics.confusion.flat().map((v: number,i: number) => <div key={i} className={i === 0 || i === 3 ? 'correct' : ''}><span>{['True negative','False positive','False negative','True positive'][i]}</span><strong>{v}</strong></div>)}</div><p className="small-note">FPR {pct(r.metrics.falsePositiveRate)} · FNR {pct(r.metrics.falseNegativeRate)}</p></div>)}</div></section>
      <Journey experiment={e}/><section className="notice"><ShieldCheck size={20}/><div><strong>Interpret within the experiment’s limits</strong><p>{e.limitations.join(' ')}</p></div></section>
    </>}
  </>;
}
function Journey({ experiment: e }: { experiment: any }) {
  const [step,setStep] = useState(0), [model,setModel] = useState(e.results[0].name), j = e.journey;
  const result = e.results.find((r: any) => r.name === model) || e.results[0], trace = result.featureJourney;
  const stages: [string,unknown][] = [
    ['Raw data',j.raw],['Imputation',j.imputed],['Standardization',j.standardized],
    ['Feature selection',{names:j.selectedFeatureNames,indices:j.selected,values:j.selectedValues}],
    ['PCA / model input',j.transformed],
  ];
  if (trace?.encoding) stages.push(['Quantum encoding',trace.encoding],['Quantum measurement',trace.measurement]);
  if (trace?.kernel) stages.push(['Support-vector overlaps',trace.kernel]);
  if (trace?.outputLayer) stages.push(['Classical output layer',trace.outputLayer]);
  if (trace) stages.push(['Classification',trace.classification]);
  const current = Math.min(step, stages.length - 1);
  return <section className="panel" aria-labelledby="feature-journey-title"><div className="section-heading"><h2 id="feature-journey-title">Feature journey</h2><span className="muted text-sm">Held-out sample #{j.sampleIndex} · trained model pathway</span></div>
    <label>Journey model<select value={result.name} onChange={ev => {setModel(ev.target.value);setStep(0);}}>{e.results.map((r: any) => <option key={r.name} value={r.name}>{names[r.name]}</option>)}</select></label>
    <div className="journey-tabs">{stages.map(([label],i) => <button className={current === i ? 'active' : ''} key={i} onClick={() => setStep(i)}>{label}</button>)}</div>
    <pre className="numeric-view">{JSON.stringify(stages[current][1],null,2)}</pre><p className="small-note">{trace?.note || 'This older record stores an illustrative circuit, not a trained trace. Re-run its saved configuration to inspect the actual trained pathway.'}</p>
    {trace?.circuit && <details><summary>Actual trained circuit configuration</summary><pre className="numeric-view">{JSON.stringify(trace.circuit,null,2)}</pre></details>}
  </section>;
}
function Explain({ prediction = false }: { prediction?: boolean }) {
  const { selected: e, setError } = useResearch();
  const [sample,setSample] = useState(''), [output,setOutput] = useState<any>(null);
  useEffect(() => { setOutput(null); setSample(String(e?.split?.test?.[0] ?? '')); },[e?.id]);
  const inspect = async () => { try { setOutput(await api(prediction ? '/research/predict' : '/explain',{experimentId:e.id,sampleIndex:Number(sample)})); } catch(err) {setError((err as Error).message);} };
  const [model,setModel] = useState(0);
  return <><PageHead eyebrow={prediction ? 'ANONYMIZED BENCHMARK SAMPLES' : 'EXPLAINABILITY'} title={prediction ? 'Research prediction demonstration' : 'Inspect what changes the output'} description={prediction ? 'Compare saved model outputs for held-out benchmark samples. No patient data entry or clinical assessment.' : 'Exact linear SHAP for logistic log-odds; separately labeled permutation and replacement effects for all models.'} action={<ExperimentPicker/>}/>
    {e?.status !== 'completed' ? <Empty/> : <>
      <div className="notice"><ShieldCheck size={20}/><p>Classification probabilities are uncalibrated research estimates, not validated patient risk. No clinical recommendation is provided.</p></div>
      <section className="panel"><div className="section-heading"><h2>Individual sample inspector</h2><span className="muted text-sm">Only held-out samples are available</span></div><div className="inline-form"><label>Benchmark sample<select value={sample} onChange={ev => {setSample(ev.target.value);setOutput(null);}}>{e.split.test.map((i: number) => <option key={i} value={i}>Anonymized sample #{i}</option>)}</select></label><button className="button" onClick={() => void inspect()}>Inspect sample <ArrowRight size={15}/></button></div>
        {output && <><div className="table-wrap"><table><thead><tr><th>Model</th><th>Positive-class estimate</th><th>Classification (0.50)</th><th>Benchmark label</th></tr></thead><tbody>{output.outputs.map((o: any) => <tr key={o.model}><td>{names[o.model]}</td><td className="mono">{pct(o.sample.probability)}</td><td>{e.dataset.labels[Number(o.sample.probability >= 0.5)]}</td><td>{e.dataset.labels[o.sample.actual]}</td></tr>)}</tbody></table></div><p className="small-note">{new Set(output.outputs.map((o: any) => o.sample.probability >= 0.5)).size === 1 ? 'All selected models agree at the 0.50 threshold.' : 'Selected models disagree at the 0.50 threshold. This is model uncertainty, not a clinical finding.'}</p><label>Inspect model<select value={model} onChange={ev => setModel(Number(ev.target.value))}>{output.outputs.map((o: any,i: number) => <option value={i} key={i}>{names[o.model]}</option>)}</select></label><h3 className="mt-5">Feature replacement effects</h3><p className="small-note">Positive change means the original value increases the positive-class estimate relative to replacing it with the training mean. Effects need not sum to the prediction.</p><div className="contribution-list">{output.outputs[Math.min(model,output.outputs.length-1)].sample.contributions.slice(0,12).map((c: any) => <div key={c.feature}><span>{c.feature}</span><div><i style={{width:`${Math.min(100,Math.abs(c.change)*300)}%`,background:c.change >= 0 ? '#087F8C' : '#B16C35'}}/></div><span className="mono">{c.change >= 0 ? '+' : ''}{(c.change*100).toFixed(2)} pp</span><small>value {c.value === null ? 'missing' : num(c.value)}</small></div>)}</div></>}
      </section>
      {output && <LinearShap outputs={output.outputs}/>}
      <section className="panel"><div className="section-heading"><h2>Global permutation importance</h2><span className="muted text-sm">Holdout accuracy reduction · one seeded permutation</span></div>{e.results.map((r: any) => <details key={r.name}><summary>{names[r.name]}</summary><div className="table-wrap"><table><thead><tr><th>Feature</th><th>Accuracy reduction</th></tr></thead><tbody>{[...r.importance].sort((a: any,b: any) => b.importance-a.importance).map((f: any) => <tr key={f.feature}><td>{f.feature}</td><td className="mono">{(f.importance*100).toFixed(2)} pp</td></tr>)}</tbody></table></div></details>)}<p className="small-note">Correlated features, small holdouts and a single permutation can make rankings unstable. Negative importance is possible. This is association, not causation.</p></section>
    </>}
  </>;
}
function ExperimentTable({ rows, actions = false }: { rows: any[]; actions?: boolean }) {
  const { select, refresh, setError } = useResearch();
  if (!rows.length) return <div className="compact-empty">No experiments recorded. Your first run will appear here.</div>;
  return <div className="table-wrap"><table><thead><tr><th>Experiment</th><th>Dataset</th><th>Models / seed</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead><tbody>{rows.map(e => <tr key={e.id}><td className="mono">{e.id.slice(0,8)}</td><td>{e.dataset.name}</td><td>{e.config.models.length} models · {e.config.seed}</td><td><span className={`state ${e.status}`}>{e.status}</span>{e.status === 'failed' && <small className="error-text">{e.error}</small>}</td><td>{new Date(e.created).toLocaleString()}</td><td><div className="row-actions"><Link to="/analysis" onClick={() => void select(e.id).catch(err => setError(err.message))}>Inspect</Link>{actions && <><Link to="/workbench" onClick={() => sessionStorage.setItem('rerun',JSON.stringify({...e.config,datasetVersion:e.dataset.version}))}>Re-run</Link><button disabled={e.status === 'running'} onClick={async () => { if (!confirm('Delete this experiment permanently?')) return; try { await api(`/experiments/${e.id}`,undefined,'DELETE'); await refresh(); } catch(err) {setError((err as Error).message);} }}>Delete</button></>}</div></td></tr>)}</tbody></table></div>;
}
function HistoryPage() {
  const { experiments } = useResearch();
  return <><PageHead eyebrow="REPRODUCIBILITY" title="Experiment history" description="Saved configurations, dataset hashes, split indices, evaluation results and timestamps."/><section className="panel"><ExperimentTable rows={experiments} actions/></section><p className="small-note">Re-runs check the dataset SHA-256 version and reuse all model parameters and seeds. Execution time varies by host; floating-point behavior can vary across environments.</p></>;
}
function Reports() {
  const { selected:e,setError } = useResearch();
  return <><PageHead eyebrow="RESEARCH OUTPUT" title="Reports & exports" description="Export actual benchmark measurements and the full experiment record." action={<ExperimentPicker/>}/>{e?.status !== 'completed' ? <Empty/> : <><section className="panel no-print"><div className="section-heading"><h2>Export experiment {e.id.slice(0,8)}</h2></div><div className="export-list">{[['csv','Benchmark results','Accuracy, sensitivity, specificity, F1, ROC-AUC and measured timings.'],['json','Full reproducibility record','Dataset hash, split indices, preprocessing, trained parameters, circuit, explanations and limitations.']].map(([format,title,text]) => <div key={format}><div><h3>{title}</h3><p>{text}</p></div><button className="button secondary" onClick={() => void download(`/reports/${e.id}?format=${format}`,`qubithealth-${e.id}.${format}`).catch(err => setError(err.message))}><ArrowDownToLine size={15}/>{format.toUpperCase()}</button></div>)}</div><button className="button" onClick={() => window.print()}>Print research report</button></section><section className="panel printable"><div className="eyebrow">QUBITHEALTH · RESEARCH REPORT</div><h2>{e.dataset.name}</h2><p>{new Date(e.created).toLocaleString()} · seed {e.config.seed} · {e.split.training.length} training / {e.split.test.length} holdout samples</p><p className="mono break-all text-xs">Dataset SHA-256: {e.dataset.version}</p><PerformanceChart results={e.results}/><table><thead><tr><th>Model</th><th>Accuracy</th><th>Sensitivity</th><th>Specificity</th><th>ROC-AUC</th></tr></thead><tbody>{e.results.map((r: any) => <tr key={r.name}><td>{names[r.name]}</td><td>{pct(r.metrics.accuracy)}</td><td>{pct(r.metrics.sensitivity)}</td><td>{pct(r.metrics.specificity)}</td><td>{pct(r.metrics.auc)}</td></tr>)}</tbody></table><h3>Conclusions</h3>{e.advantage.map((a: any) => <p key={a.model}>{names[a.model]}: {a.conclusion}</p>)}<h3>Limitations</h3><ul>{e.limitations.map((s: string) => <li key={s}>{s}</li>)}</ul></section></>}</>;
}
function About() {
  const sections = [
    ['Why investigate hybrid computing?', 'Quantum circuits map data into a different representation. Hybrid models test whether those measurements add useful structure alongside classical features. They may help, hurt or make no meaningful difference.'],
    ['Superposition, entanglement & encoding', 'A qubit state contains complex amplitudes. RY and RZ encode bounded angles; Hadamard creates equal-magnitude superpositions. CNOT can entangle qubits so the joint state is not separable. Measurement probabilities are squared amplitude magnitudes.',
      'This is classical CPU simulation of 2ⁿ complex amplitudes, not quantum hardware. Measurements are exact expectations, not finite shots. Qubit 0 is the least-significant bit; basis labels put the most-significant bit first.'],
    ['Evaluation protocol', 'Seeded proportional sampling precedes a shared stratified holdout. Five-fold stratified cross-validation uses only the training partition. Every fold independently fits mean imputation, standardization, supervised absolute-correlation ranking and optional PCA. The final model is evaluated on the untouched holdout.',
      'Integer-coded categorical features are treated continuously. Wisconsin lesion morphology is not evidence of early-stage screening performance. Pima zeros in glucose, blood pressure, skin thickness, insulin and BMI are treated as missing.'],
    ['Models & gradients', 'Classical methods include TensorFlow.js logistic regression, RBF soft-margin SVM with simplified SMO, bootstrap CART random forest and logistic gradient-boosted trees. Boosting sequentially fits regularized Newton gradient trees (depth two); it is not a renamed forest.',
      'Quantum kernel SVM classifies squared state overlaps. Variational and hybrid circuits learn independent RY/RZ rotations using exact parameter-shift derivatives. The hybrid jointly updates a tanh neural encoder, quantum parameters and sigmoid head with classical skip features. Feature journeys show actual trained parameters, not an illustrative substitute.'],
    ['Explanation methods', 'For logistic regression, exact interventional linear SHAP uses φⱼ = wⱼ(xⱼ − E[Xⱼ]) and baseline b + w·E[X], using training-background means. Contributions add to the linear log-odds score, NOT the probability. PCA contributions describe components, not original measurements.',
      'Nonlinear-model SHAP is unavailable. The other explanations are one-repeat held-out permutation accuracy reductions and one-feature replacement with the training mean. Replacement effects are non-additive and are not SHAP, conditional attribution or evidence of causality.'],
    ['Noise & computational feasibility', 'One global depolarizing channel is applied after the full circuit: ρ′ = (1−p)ρ + pI/2ⁿ. This captures uniform mixing, not gate errors, decoherence, readout noise or finite shots. Ideal pure-state amplitudes and noisy mixed-state probabilities are explicitly distinguished.',
      'Simulation cost is exponential in qubits, and kernel fitting uses a quadratic Gram matrix. Budgets are capped at 300 samples, six qubits and two variational layers. CPU simulator wall time cannot demonstrate quantum hardware speedup.'],
    ['Privacy, validation & responsible use', 'Use public anonymized research data only. No data is sent to external AI services. Source downloads are allowlisted. Uploads require an anonymization confirmation, but automatic identifier removal is not guaranteed.',
      'There is no diagnosis, validated patient risk, clinical recommendation, regulatory approval or real hardware connection. External validation, calibration, fairness analysis, prospective studies and appropriate review would be required for clinical use.'],
  ];
  return <><PageHead eyebrow="METHODS, NOT MARKETING" title="What this platform can—and cannot—show" description="An inspectable computational experiment, not a validated medical product."/>
    <div className="methodology">{sections.map(([heading,...paragraphs]) => <section key={heading}><h2>{heading}</h2>{paragraphs.map(p=><p key={p}>{p}</p>)}</section>)}</div></>;
}
