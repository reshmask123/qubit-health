import { num } from '../api';
export function LinearShap({ outputs }: { outputs: any[] }) {
  const result = outputs.find(o => o.sample.linearShap);
  if (!result) return <p className="small-note">Exact linear SHAP is available for new logistic-regression experiments only. Other model explanations use the separately labeled replacement method.</p>;
  const shap = result.sample.linearShap;
  return <section className="panel">
    <div className="section-heading"><h2>Exact linear SHAP · logistic log-odds</h2><span className="muted text-sm">Training-background interventional Shapley values</span></div>
    <p className="small-note">These values add to the model’s log-odds score, not to its probability. Positive contributions increase the positive-class log-odds relative to the training background. They are not clinical or causal explanations.</p>
    <div className="metadata-bar"><span>Baseline {num(shap.baseScore)}</span><span>Contributions {num(shap.sumContributions)}</span><span>Log-odds score {num(shap.score)}</span><span>Additivity residual {Number(shap.additivityResidual).toExponential(2)}</span></div>
    <div className="contribution-list">{[...shap.values].sort((a: any,b: any) => Math.abs(b.contribution)-Math.abs(a.contribution)).map((v: any) => <div key={v.feature}>
      <span>{v.feature}</span><div><i style={{width:`${Math.min(100,Math.abs(v.contribution)*35)}%`,background:v.contribution>=0?'#087F8C':'#B16C35'}}/></div>
      <span className="mono">{v.contribution>=0?'+':''}{num(v.contribution)}</span><small>log-odds units</small>
    </div>)}</div>
    <details><summary>Global mean absolute linear SHAP</summary><div className="table-wrap"><table><thead><tr><th>Fitted feature / component</th><th>Mean |SHAP| (log-odds)</th></tr></thead><tbody>
      {[...(result.linearShapImportance || [])].sort((a: any,b: any)=>b.meanAbsoluteContribution-a.meanAbsoluteContribution).map((f: any)=><tr key={f.feature}><td>{f.feature}</td><td className="mono">{num(f.meanAbsoluteContribution)}</td></tr>)}
    </tbody></table></div></details><p className="small-note">{shap.note}</p>
  </section>;
}
