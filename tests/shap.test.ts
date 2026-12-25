import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linearShap } from '../server/src/explainability/linear-shap.js';
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-12,`${a} != ${b}`);
test('linear SHAP: analytic values equal explicit coalition Shapley values of log-odds',()=>{
  const weights=[2,-3,.5],bias=.4,background=[[0,1,2],[2,3,4]],x=[3,5,8],means=[1,2,3];
  const shap=linearShap([x],background,weights,bias,['a','b','c'])[0];
  const factorial=(n:number):number=>n<2?1:n*factorial(n-1);
  const value=(mask:number)=>bias+weights.reduce((s,w,j)=>s+w*((mask&(1<<j))?x[j]:means[j]),0);
  for(let j=0;j<3;j++){
    let explicit=0;
    for(let mask=0;mask<8;mask++)if(!(mask&(1<<j))){
      const size=mask.toString(2).replaceAll('0','').length;
      explicit+=factorial(size)*factorial(2-size)/factorial(3)*(value(mask|(1<<j))-value(mask));
    }
    near(shap.values[j].contribution,explicit);
  }
  near(shap.baseScore+shap.sumContributions,shap.score);near(shap.additivityResidual,0);
  assert.equal(shap.scale,'log-odds');
});
test('linear SHAP: zero-weight/dummy features have no attribution, equal background gives zero effects',()=>{
  const shap=linearShap([[1,2]],[[0,0],[2,4]],[3,0],1,['signal','dummy'])[0];
  near(shap.values[0].contribution,0);near(shap.values[1].contribution,0);near(shap.baseScore,4);
});
