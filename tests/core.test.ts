import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, Preprocessor } from '../server/src/datasets/processing.js';
import { circuit, fidelity, simulate } from '../server/src/quantum/simulator.js';
import { evaluate } from '../server/src/evaluation/metrics.js';
import { folds, mean, stratified } from '../server/src/utils.js';
import { Store } from '../server/src/database/store.js';
import { configSchema, simulationSchema } from '../server/src/middleware/validation.js';
const close = (a: number, b: number, eps = 1e-8) => assert.ok(Math.abs(a-b) < eps, `${a} ≠ ${b}`);
const fixture = (header = 'x,z,target') => header + '\n' + Array.from({length:40},(_,i) => `${i},${i%3},${i%2}`).join('\n');
test('CSV: accepts numerical test fixture, preserves missingness and hashes version', () => {
  const a = parseCSV(fixture().replace('0,0,0','?,0,0'),'target','Numerical validation fixture');
  assert.equal(a.X.length,40); assert.equal(a.X[0][0],null); assert.equal(a.version.length,64);
  assert.equal(a.version,parseCSV(fixture().replace('0,0,0','?,0,0'),'target').version);
});
test('CSV: rejects duplicate/unsafe headers, nonnumeric data, size and invalid labels', () => {
  assert.throws(() => parseCSV(fixture('x,x,target'),'target'));
  assert.throws(() => parseCSV(fixture('__proto__,z,target'),'target'));
  assert.throws(() => parseCSV(fixture().replace('0,0,0','text,0,0'),'target'));
  assert.throws(() => parseCSV('x,target\n1,0','target'));
  assert.throws(() => parseCSV(fixture(),'missing'));
  assert.throws(() => parseCSV(fixture().replace('0,0,0','0,0,third'),'target'));
});
test('standardization: training mean, population SD, mean imputation and no test fitting', () => {
  const p = new Preprocessor().fit([[1,5],[2,5],[3,null]],[0,0,1],2,0);
  close(p.means[0],2); close(p.scales[0],Math.sqrt(2/3)); close(p.scales[1],1);
  const original = JSON.stringify(p.describe()), train = p.transform([[1,5],[2,5],[3,null]]);
  const col = p.selected.indexOf(0); close(mean(train.map(r => r[col])),0);
  close(mean(train.map(r => r[col]**2)),1);
  p.transform([[1e8,1e8]]); assert.equal(JSON.stringify(p.describe()),original);
  assert.ok(p.transform([[null,null]])[0].every(v => v === 0));
});
test('PCA: dimension reduction, orthonormal eigenvectors and finite transforms', () => {
  const p = new Preprocessor().fit([[1,2,1],[2,4,0],[3,6,1],[4,8,0]],[0,0,1,1],3,2);
  assert.equal(p.components.length,2);
  p.components.forEach(c => close(c.reduce((s,v) => s+v*v,0),1));
  close(p.components[0].reduce((s,v,i) => s+v*p.components[1][i],0),0);
  assert.equal(p.transform([[2,4,1]])[0].length,2);
  p.fit([[1,2,1],[2,4,0],[3,6,1],[4,8,0]],[0,0,1,1],3,0);
  assert.equal(p.components.length,0);assert.equal(p.transform([[2,4,1]])[0].length,3);
});
test('splits: deterministic, disjoint, stratified; folds cover training exactly once', () => {
  const y = Array.from({length:100},(_,i) => i%2), s = stratified(y,.25,42);
  assert.deepEqual(s,stratified(y,.25,42));
  assert.equal(new Set([...s.train,...s.test]).size,100);
  assert.ok(s.test.some(i => y[i] === 0) && s.test.some(i => y[i] === 1));
  const f = folds(s.train.map(i => y[i]),5,42);
  assert.equal(new Set(f.flat()).size,s.train.length);
  assert.ok(f.every(a => a.length > 0));
});
test('H and CNOT: Bell state, little endian conventions and correct depth', () => {
  const r = simulate(2,[{type:'H',target:0},{type:'CNOT',target:1,control:0}]);
  close(r.probabilities[0],.5);close(r.probabilities[3],.5);
  close(r.probabilities[1],0);close(r.expectations[0],0);close(r.norm,1);
  assert.equal(r.depth,2);
  assert.equal(simulate(2,[{type:'H',target:0},{type:'H',target:1,control:0}]).depth,1);
});
test('RY/RZ: expected rotations, phases, inverse operations, normalization for 4–6 qubits', () => {
  const r = simulate(1,[{type:'RY',target:0,angle:Math.PI}]);
  close(r.probabilities[1],1);close(r.expectations[0],-1);
  const z = simulate(1,[{type:'H',target:0},{type:'RZ',target:0,angle:Math.PI}]);
  close(z.state.im[0],-Math.SQRT1_2);close(z.state.im[1],Math.SQRT1_2);
  for (const q of [4,5,6]) {
    const gates = circuit(q,Array(q*2).fill(.39),Array(q*4).fill(.27),2);
    const result = simulate(q,gates); close(result.norm,1);
    close(result.probabilities.reduce((a,b) => a+b,0),1);
    close(fidelity(result.state,result.state),1);
  }
  const inverse = simulate(1,[{type:'RY',target:0,angle:1.2},{type:'RY',target:0,angle:-1.2}]);close(inverse.probabilities[0],1);
});
test('parameter-shift derivative agrees with finite differences', () => {
  const f = (a: number) => simulate(1,[{type:'RY',target:0,angle:a}]).expectations[0];
  const t=.72,eps=1e-5;
  close((f(t+Math.PI/2)-f(t-Math.PI/2))/2,(f(t+eps)-f(t-eps))/(2*eps),1e-7);
});
test('noise: exact global depolarization, uniform at p=1; rejects invalid circuits', () => {
  const r = simulate(2,[],.2);
  close(r.probabilities[0],.85);close(r.probabilities[1],.05);close(r.expectations[0],.8);
  assert.ok(simulate(4,[],1).probabilities.every(v => v === 1/16));
  assert.throws(() => simulate(2,[{type:'CNOT',target:1,control:1}]));
  assert.throws(() => simulate(2,[{type:'H',target:3}]));
  assert.throws(() => simulate(7,[]));
});
test('metrics: confusion matrix, sensitivity, specificity and AUC ties', () => {
  const e = evaluate([0,0,1,1],[.1,.8,.4,.9]);
  assert.deepEqual(e.confusion,[[1,1],[1,1]]);
  close(e.accuracy,.5);close(e.sensitivity,.5);close(e.specificity,.5);close(e.auc!, .75);
  close(evaluate([0,1],[.5,.5]).auc!,.5);
  close(evaluate([0,1],[.1,.9]).auc!,1);
  assert.equal(evaluate([0,0],[.1,.2]).auc,null);
});
test('SQLite: persist, replace, list and delete datasets and experiments', () => {
  const store = new Store(':memory:');
  const d = parseCSV(fixture(),'target');store.saveDataset(d);assert.deepEqual(store.dataset(d.id),d);
  store.saveExperiment({id:'one',created:'2026-12-25',status:'running',config:{seed:42}});
  store.saveExperiment({id:'one',created:'2026-12-25',status:'completed'});
  assert.equal(store.experiments().length,1);assert.equal(store.experiment('one').status,'completed');
  assert.equal(store.delete('one'),true);assert.equal(store.experiment('one'),undefined);store.close();
});
test('request validation enforces computational budgets', () => {
  assert.throws(() => configSchema.parse({datasetId:'wdbc',models:['hybrid'],qubits:20}));
  assert.throws(() => configSchema.parse({datasetId:'wdbc',models:['hybrid'],samples:100000}));
  assert.throws(() => simulationSchema.parse({qubits:4,gates:[{type:'X',target:0}]}));
});
