import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/src/app.js';
import { Store } from '../server/src/database/store.js';
test('API: health, CORS, upload, preprocessing, simulation, jobs, explanations, reports and deletion', async () => {
  const store = new Store(':memory:'), server = createApp(store).listen(0,'127.0.0.1');
  await new Promise<void>(resolve => server.once('listening',resolve));
  const port = (server.address() as {port:number}).port, base=`http://127.0.0.1:${port}/api`;
  const post = (path:string,data:unknown) => fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  try {
    const health=await fetch(base+'/health');assert.equal(health.status,200);assert.equal((await health.json()).simulator,true);
    const cors=await fetch(base+'/health',{headers:{Origin:'https://untrusted.example'}});assert.equal(cors.headers.get('access-control-allow-origin'),null);
    const allowed=await fetch(base+'/health',{headers:{Origin:'http://localhost:5173'}});assert.equal(allowed.headers.get('access-control-allow-origin'),'http://localhost:5173');
    assert.equal((await fetch(base+'/datasets')).status,200);
    assert.equal((await post('/quantum/simulate',{qubits:99,gates:[]})).status,400);
    const sim=await post('/quantum/simulate',{qubits:2,gates:[{type:'H',target:0}]});assert.equal(sim.status,200);
    assert.equal((await (await post('/quantum/noise',{qubits:2,gates:[]})).json()).results.length,7);
    const csv='x,z,target\n'+Array.from({length:40},(_,i) => `${i<20 ? -1 : 1},${i%3},${Number(i>=20)}`).join('\n');
    const form=new FormData();form.append('file',new Blob([csv]),'numerical-fixture.csv');form.append('target','target');form.append('anonymized','true');form.append('name','Numerical API validation fixture');
    const unsafe=new FormData();unsafe.append('file',new Blob([csv]),'numerical-fixture.csv');unsafe.append('target','target');
    assert.equal((await fetch(base+'/datasets/upload',{method:'POST',body:unsafe})).status,400);
    const oversized=new FormData();oversized.append('file',new Blob(['0'.repeat(2*1024*1024+1)]),'oversized.csv');oversized.append('target','target');oversized.append('anonymized','true');
    const sizeResponse=await fetch(base+'/datasets/upload',{method:'POST',body:oversized});assert.equal(sizeResponse.status,413);assert.match((await sizeResponse.json()).error,/2 MB/);
    const uploaded=await fetch(base+'/datasets/upload',{method:'POST',body:form});assert.equal(uploaded.status,201);const d=await uploaded.json();
    const prep=await post('/preprocess',{datasetId:d.id,features:2,pca:1});assert.equal(prep.status,200);assert.equal((await prep.json()).components.length,1);
    assert.equal((await post('/benchmark',{datasetId:d.id,models:['fake']})).status,400);
    const job=await post('/benchmark',{datasetId:d.id,models:['logistic'],samples:40,epochs:1});assert.equal(job.status,202);const {id}=await job.json();
    // Bounded API integration polling of an asynchronous application job (not an agent background tool).
    let experiment:any;
    for(let i=0;i<100;i++){
      experiment=await (await fetch(base+`/experiments/${id}`)).json();
      if(experiment.status !== 'running')break;
      await new Promise(r=>setTimeout(r,100));
    }
    assert.equal(experiment.status,'completed',experiment.error);
    const q={experimentId:id,sampleIndex:experiment.split.test[0]};
    const pred=await post('/research/predict',q);assert.equal(pred.status,200);assert.equal((await pred.json()).outputs.length,1);
    assert.equal((await post('/explain',q)).status,200);
    assert.equal((await post('/research/predict',{...q,sampleIndex:9999})).status,400);
    const csvReport=await fetch(base+`/reports/${id}?format=csv`);assert.match(await csvReport.text(),/accuracy/);
    assert.equal((await fetch(base+`/reports/${id}`)).status,200);
    assert.equal((await fetch(base+`/experiments/${id}`,{method:'DELETE'})).status,204);
    assert.equal((await fetch(base+`/experiments/${id}`)).status,404);
    assert.equal((await fetch(base+'/does-not-exist')).status,404);
    assert.equal((await fetch(base+'/datasets/does-not-exist')).status,404);
    assert.equal((await post('/quantum/simulate',{qubits:2,gates:[{type:'CNOT',control:0,target:0}]})).status,400);
    const malformed=await fetch(base+'/quantum/simulate',{method:'POST',headers:{'Content-Type':'application/json'},body:'{broken'});
    assert.equal(malformed.status,400);assert.match((await malformed.json()).error,/Invalid JSON/);
  } finally {server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));store.close();}
});
test('API: shared workspace access key is enforced without protecting public health', async () => {
  process.env.WORKSPACE_KEY='test-only-key-not-a-real-secret';
  const store=new Store(':memory:'),server=createApp(store).listen(0,'127.0.0.1');
  await new Promise<void>(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${(server.address() as {port:number}).port}/api`;
  try {
    assert.equal((await fetch(base+'/health')).status,200);
    assert.equal((await fetch(base+'/datasets')).status,401);
    assert.equal((await fetch(base+'/datasets',{headers:{'X-Workspace-Key':'wrong'}})).status,401);
    assert.equal((await fetch(base+'/datasets',{headers:{'X-Workspace-Key':process.env.WORKSPACE_KEY}})).status,200);
  } finally {delete process.env.WORKSPACE_KEY;server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));store.close();}
});
test('API: unexpected internal errors return 500 without exposing private error details',async t=>{
  const store=new Store(':memory:'),app=createApp(store),server=app.listen(0,'127.0.0.1');
  await new Promise<void>(resolve=>server.once('listening',resolve));
  t.mock.method(store,'dataset',()=>{throw new Error('private-storage-path-not-for-clients');});
  t.mock.method(console,'error',()=>{});
  try{
    const response=await fetch(`http://127.0.0.1:${(server.address() as {port:number}).port}/api/datasets`);
    assert.equal(response.status,500);
    const body=await response.text();assert.doesNotMatch(body,/private-storage-path/);assert.match(body,/Unexpected server error/);
  }finally{server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));store.close();}
});
