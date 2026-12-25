import { test } from 'node:test';
import assert from 'node:assert/strict';
import { configSchema } from '../server/src/middleware/validation.js';
import { train, benchmark } from '../server/src/services/benchmark.js';
import { evaluate } from '../server/src/evaluation/metrics.js';
import { parseCSV } from '../server/src/datasets/processing.js';
const cfg = configSchema.parse({datasetId:'fixture',epochs:3,models:['logistic'],samples:40,features:2});
// Synthetic numbers are algorithm unit fixtures only, never medical records or UI benchmarks.
const X = Array.from({length:40},(_,i) => [i<20 ? -1-i/100 : 1+i/100,(i%5)/10]);
const y = X.map(r => Number(r[0]>0));
for (const name of ['logistic','svm','forest','quantum-kernel','vqc','hybrid'] as const) {
  test(`${name}: trains a finite, nonconstant deterministic predictor`, async () => {
    const model = await train(name,X,y,cfg), p = model.predict(X);
    assert.equal(p.length,40);assert.ok(p.every(v => Number.isFinite(v) && v>=0 && v<=1));
    assert.ok(Math.max(...p)-Math.min(...p) > 1e-5);
    const again = await train(name,X,y,cfg);assert.deepEqual(again.predict(X),p);
    if (['logistic','svm','forest','hybrid'].includes(name)) assert.ok(evaluate(y,p).accuracy >= .8);
    if (model.predictAtNoise) assert.ok(model.predictAtNoise(X,1).every(Number.isFinite));
  });
}
test('hybrid: encoder and circuit parameters are actually optimized', async () => {
  const a = await train('hybrid',X,y,{...cfg,epochs:1}), b = await train('hybrid',X,y,{...cfg,epochs:3});
  assert.notDeepEqual(a.details.encoder,b.details.encoder);
  assert.notDeepEqual(a.details.theta,b.details.theta);
  assert.notDeepEqual(a.details.outputWeights,b.details.outputWeights);
});
test('benchmark: shared holdout, five folds, non-hardcoded results, saved explanations and noise sweep', async () => {
  const csv='x,z,target\n'+X.map((r,i) => `${r[0]},${r[1]},${y[i]}`).join('\n');
  const d = parseCSV(csv,'target','Numerical algorithm validation fixture');
  const progress: number[] = [];
  const result = await benchmark(d,{...cfg,datasetId:d.id,models:['logistic','quantum-kernel'],epochs:2},(_text,p) => progress.push(p));
  assert.equal(result.results.length,2);assert.ok(progress.length>=12);
  assert.equal(result.split.cvFolds.length,5);
  assert.equal(new Set(result.split.cvFolds.flat()).size,result.split.training.length);
  assert.ok(result.split.test.every(i => !result.split.training.includes(i)));
  assert.ok(result.results.every(r => r.cv.length === 5 && r.samples.length === result.split.test.length && r.trainingMs>0));
  assert.equal(result.results[1].noiseRobustness.length,7);
  assert.ok(result.results[1].cost.circuitEvaluations>0);
  assert.equal(result.results[0].cost.circuitEvaluations,0);
  assert.equal(result.advantage[0].accuracyDelta,result.results[1].metrics.accuracy-result.results[0].metrics.accuracy);
});
test('explanations: unused raw feature has zero replacement effect; permutation is deterministic', async () => {
  const csv='signal,constant,target\n'+X.map((r,i)=>`${r[0]},5,${y[i]}`).join('\n');
  const d=parseCSV(csv,'target','Numerical attribution validation fixture');
  const a=await benchmark(d,{...cfg,datasetId:d.id,features:1,epochs:1},()=>{});
  const b=await benchmark(d,{...cfg,datasetId:d.id,features:1,epochs:1},()=>{});
  assert.deepEqual(a.results[0].importance,b.results[0].importance);
  assert.ok(a.results[0].samples.every((s:any)=>s.contributions.find((c:any)=>c.feature==='constant').change===0));
});
