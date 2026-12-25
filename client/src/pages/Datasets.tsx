import { useEffect, useState } from 'react';
import { ArrowRight, Database, FileUp, ShieldCheck } from 'lucide-react';
import { PageHead } from '../App';
import { useResearch } from '../state';
import { api, num } from '../api';
export function Datasets() {
  const { datasets, refresh, setError } = useResearch();
  const [id,setId] = useState('wdbc'), [data,setData] = useState<any>(null), [loading,setLoading] = useState(false);
  const [file,setFile] = useState<File | null>(null), [target,setTarget] = useState('target'), [anonymized,setAnonymized] = useState(false);
  const [busy,setBusy] = useState(false), [features,setFeatures] = useState(6), [pca,setPca] = useState(0), [preview,setPreview] = useState<any>(null);
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setData(null); setPreview(null);
    api(`/datasets/${id}`).then(d => { if (!cancelled) setData(d); }).catch(e => {if (!cancelled) setError(e.message);}).finally(() => {if (!cancelled) setLoading(false);});
    return () => { cancelled = true; };
  },[id]);
  const upload = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const form = new FormData(); form.append('file',file); form.append('target',target); form.append('anonymized',String(anonymized));
      const d = await api('/datasets/upload',form); await refresh(); setId(d.id);
    } catch(e) {setError((e as Error).message);} finally {setBusy(false);}
  };
  const preprocess = async () => {
    setBusy(true);
    try {setPreview(await api('/preprocess',{datasetId:id,features,pca}));} catch(e) {setError((e as Error).message);} finally {setBusy(false);}
  };
  return <>
    <PageHead eyebrow="DATA FOUNDATION" title="Dataset explorer" description="Inspect public benchmark data before training. Dataset versions are identified by a SHA-256 content hash."/>
    <div className="dataset-toolbar"><Database size={19}/><label>Active dataset<select value={id} onChange={e => setId(e.target.value)}>{datasets.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label><span className="muted text-sm">Downloaded from attributed sources, cached locally</span></div>
    {loading && <div className="loading-state" role="status"><span className="spinner"/>Loading and validating the dataset from its public source…</div>}
    {data && <>
      <div className="summary-strip">{[[data.rows,'Benchmark samples'],[data.features.length,'Numeric features'],[data.classCounts[1],data.labels[1]],[data.missing.reduce((a: number,b: number) => a+b,0),'Missing values']].map(([v,l]) => <div key={l}><span className="metric-number">{v}</span><span>{l}</span></div>)}</div>
      <section className="panel"><div className="section-heading"><h2>Dataset provenance</h2>{data.source.startsWith('http') ? <a href={data.source} target="_blank" rel="noreferrer" className="inline-link">Original source ↗</a> : <span className="muted text-xs">Uploaded research CSV</span>}</div><p>{data.name}</p><p className="muted text-sm">{data.license}</p><p className="mono text-xs break-all">SHA-256 · {data.version}</p></section>
      <div className="two-column wide-left"><section className="panel"><div className="section-heading"><h2>Class distribution</h2><span className="muted text-sm">Observed labels, not clinical prevalence</span></div><div className="distribution-bar">{data.classCounts.map((n: number,i: number) => <div key={i} style={{width:`${n/data.rows*100}%`,background:i ? '#7564A8' : '#087F8C'}}>{(n/data.rows*100).toFixed(1)}%</div>)}</div><div className="distribution-labels">{data.labels.map((label: string,i: number) => <span key={label}><i style={{background:i ? '#7564A8' : '#087F8C'}}/>{label} <b className="mono">{data.classCounts[i]}</b></span>)}</div></section><section className="panel"><h2>Missingness check</h2>{data.missing.some((n: number) => n > 0) ? <div className="missing-list">{data.features.map((f: string,j: number) => data.missing[j] > 0 && <div key={f}><span>{f}</span><b className="mono">{data.missing[j]} ({(data.missing[j]/data.rows*100).toFixed(1)}%)</b></div>)}</div> : <p className="muted mt-5">No missing measurements found.</p>}<p className="small-note">Imputation is fitted on training data only. Pima physiological zero placeholders are treated as missing.</p></section></div>
      <section className="panel"><div className="section-heading"><h2>Data preview</h2><span className="muted text-sm">First 20 anonymized records · no identifiers</span></div><div className="table-wrap preview-table"><table><thead><tr><th>Sample</th>{data.features.map((f: string) => <th key={f}>{f}</th>)}<th>Label</th></tr></thead><tbody>{data.preview.map((r: any,i: number) => <tr key={i}><td className="mono">#{i}</td>{r.values.map((v: number | null,j: number) => <td key={j} className="mono">{v === null ? <span className="missing-value">missing</span> : num(v)}</td>)}<td>{r.label}</td></tr>)}</tbody></table></div></section>
      <section className="panel"><div className="section-heading"><h2>Feature correlation</h2><span className="muted text-sm">Pairwise-complete Pearson correlation · exploratory only</span></div><div className="heatmap-wrap"><div className="heatmap" style={{gridTemplateColumns:`150px repeat(${data.features.length}, minmax(22px,1fr))`}}><div/>{data.features.map((f: string,j: number) => <div className="heatmap-col" key={f} title={f}>{j+1}</div>)}{data.features.map((f: string,j: number) => <HeatRow key={f} feature={f} index={j} values={data.correlation[j]} features={data.features}/>)}</div></div><div className="heatmap-key"><span>−1</span><i/><span>+1</span><p className="small-note">Hover or focus a cell for feature names and the coefficient. Correlation is not causation.</p></div></section>
      <section className="panel"><div className="section-heading"><h2>Preprocessing inspector</h2><span className="muted text-sm">Seed 42 · 25% stratified holdout</span></div><div className="inline-form"><label>Training-ranked features<input type="number" min={1} max={30} value={features} onChange={e => setFeatures(Number(e.target.value))}/></label><label>PCA dimensions (0 = off)<input type="number" min={0} max={6} value={pca} onChange={e => setPca(Number(e.target.value))}/></label><button className="button secondary" disabled={busy} onClick={() => void preprocess()}>Fit & inspect <ArrowRight size={15}/></button></div>{preview && <><p className="small-note">{preview.note}</p><p>Selected features: {preview.selected.map((j: number) => data.features[j]).join(', ')}</p><details><summary>Fitted means, scales, PCA loadings & transformed samples</summary><pre className="numeric-view">{JSON.stringify(preview,null,2)}</pre></details></>}</section>
    </>}
    <section className="panel"><div className="section-heading"><h2><FileUp size={18}/>Import an anonymized CSV</h2><span className="muted text-sm">2 MB · 30–5,000 rows · 1–64 numeric features</span></div><p className="muted text-sm">Use a header row and a binary target column with at least 10 rows per class. Remove names, IDs, dates, contact details and other identifiers before upload.</p><div className="inline-form"><label>CSV file<input aria-label="CSV file" type="file" accept=".csv,text/csv" onChange={e => setFile(e.target.files?.[0] || null)}/></label><label>Target column<input value={target} onChange={e => setTarget(e.target.value)}/></label><button className="button" disabled={!file || !anonymized || busy} onClick={() => void upload()}>{busy ? 'Validating…' : 'Validate & import'}</button></div><label className="checkbox-line"><input type="checkbox" checked={anonymized} onChange={e => setAnonymized(e.target.checked)}/><ShieldCheck size={16}/>I confirm this is public/anonymized research data with no patient identifiers, and I have permission to use it.</label></section>
  </>;
}
function HeatRow({feature,index,values,features}: {feature: string; index: number; values: number[]; features: string[]}) {
  return <><div className="heatmap-row-label" title={feature}>{index+1}. {feature}</div>{values.map((v,i) => <div tabIndex={0} aria-label={`${feature} / ${features[i]}: ${v.toFixed(3)}`} title={`${feature} / ${features[i]}: ${v.toFixed(3)}`} key={i} className="heat-cell" style={{background:v >= 0 ? `rgba(8,127,140,${0.08+Math.abs(v)*0.92})` : `rgba(117,100,168,${0.08+Math.abs(v)*0.92})`}}/>)}</>;
}
