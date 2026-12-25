import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import type { ChildProcess } from 'node:child_process';
import { Experiments } from '../server/src/controllers/experiments.js';
import { Store } from '../server/src/database/store.js';
import { configSchema } from '../server/src/middleware/validation.js';
import type { Dataset } from '../server/src/types.js';

// Worker protocol unit double; actual child-process training is covered by API tests.
class WorkerDouble extends EventEmitter {
  killed=false;
  send(_message:unknown,callback:(error:Error|null)=>void){callback(null);return true;}
  kill(){this.killed=true;this.emit('exit',null);return true;}
}
const dataset:Dataset={id:'numerical-fixture',name:'Nonmedical protocol fixture',version:'test',source:'unit test',license:'test',features:['x'],X:[[0],[1]],y:[0,1],labels:['0','1']};
const config=configSchema.parse({datasetId:dataset.id,models:['logistic']});
function fixture(timeoutMs=10000){
  const store=new Store(':memory:'),workers:WorkerDouble[]=[];
  const jobs=new Experiments(store,{timeoutMs,spawn:()=>{const worker=new WorkerDouble();workers.push(worker);return worker as unknown as ChildProcess;}});
  return {store,workers,jobs};
}
test('workers: completion releases slot before exit and late events cannot alter completed records',()=>{
  const {store,workers,jobs}=fixture();
  const first=jobs.start(dataset,config);
  assert.throws(()=>jobs.start(dataset,config),/Another experiment/);
  workers[0].emit('message',{type:'done',result:{results:[]}});
  assert.equal(store.experiment(first.id).status,'completed');
  const second=jobs.start(dataset,config);
  workers[0].emit('exit',0);
  assert.equal(store.experiment(first.id).status,'completed');assert.equal(jobs.active.size,1);
  jobs.shutdown();assert.equal(store.experiment(second.id).status,'failed');
  assert.ok(workers[1].killed);store.close();
});
test('workers: clean exit without result and spawn error produce failures, not permanently running jobs',()=>{
  const {store,workers,jobs}=fixture();
  const first=jobs.start(dataset,config);workers[0].emit('exit',0);
  assert.equal(store.experiment(first.id).status,'failed');assert.equal(jobs.active.size,0);
  const second=jobs.start(dataset,config);workers[1].emit('error',new Error('test spawn error'));
  assert.equal(store.experiment(second.id).status,'failed');assert.equal(jobs.active.size,0);
  jobs.shutdown();assert.throws(()=>jobs.start(dataset,config),/shutting down/);store.close();
});
test('workers: timeout terminates work and persists a reproducible failed configuration',async()=>{
  const {store,workers,jobs}=fixture(10),job=jobs.start(dataset,config);
  await new Promise(resolve=>setTimeout(resolve,30));
  assert.equal(store.experiment(job.id).status,'failed');
  assert.deepEqual(store.experiment(job.id).config,config);
  assert.ok(workers[0].killed);assert.equal(jobs.active.size,0);jobs.shutdown();store.close();
});
