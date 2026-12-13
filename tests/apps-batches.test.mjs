import test from 'node:test';
import assert from 'node:assert/strict';
import sample from '../docs/examples/office-procurement.json' with {type:'json'};
import {batchStatus,startProjectCase} from '../src/apps-model.mjs';
import {applyOperation} from '../src/forms-model.mjs';
import {validateWorkspace,upgradeWorkspace} from '../src/forms-store.mjs';
import {runApplicationScenario} from '../src/apps-scenarios.mjs';

function setup(ordinary=false){
  const w=upgradeWorkspace(structuredClone(sample));
  const rel=w.applications[0].relations[0];
  if(ordinary)delete rel.batches;
  const base={appId:w.applications[0].id,projectId:w.projects[0].id};
  const order=startProjectCase(w,{...base,templateId:rel.from}).record;
  w.cases.push(order);
  function act(r,type,values={}){
    const role=r.status==='draft'?r.submitter:r.template.workflow[r.step].role;
    const next=applyOperation(r,{type,role,values,note:'核对'});
    validateWorkspace({...w,cases:w.cases.map(c=>c.id===r.id?next:c)});
    Object.assign(r,next);
  }
  function start(){
    const result=startProjectCase(w,{...base,sourceId:order.id,templateId:rel.to,relationId:rel.id});
    if(!result.existing)w.cases.unshift(result.record);
    validateWorkspace(w);
    return w.cases.find(c=>c.id===result.record.id);
  }
  act(order,'submit',{ref:'P1',item:'平板',ordered:'10',budget:'1200'});
  act(order,'advance',{opinion:'通过'});
  return {w,order,start,act,status:()=>batchStatus(order,w.cases)};
}

test('only accepted deliveries consume the balance, including after return and restore',()=>{
  const {w,start,status,act}=setup();
  const a=start();
  assert.equal(start(),a);
  act(a,'submit',{ticket:'A',count:'6'});
  assert.equal(start(),a);
  assert.equal(status().remaining,10);
  act(a,'advance',{notes:'ok'});
  assert.equal(status().remaining,4);
  const b=start();
  assert.notEqual(a.id,b.id);
  act(b,'submit',{ticket:'B',count:'4'});
  act(b,'return');
  assert.equal(start(),b);
  assert.equal(status().pending,4);
  assert.equal(status().remaining,4);
  act(b,'submit');
  act(b,'advance',{notes:'ok'});
  assert.equal(status().closed,true);
  assert.equal(start(),b);
  assert.equal(w.cases.length,3);
  const copy=upgradeWorkspace(JSON.parse(JSON.stringify(w)));
  assert.equal(batchStatus(copy.cases.find(c=>c.batchPlan),copy.cases).accepted,10);
});

test('invalid quantities and duplicate delivery IDs leave the original draft untouched',()=>{
  const {start,status,act}=setup();
  const a=start();
  for(const count of ['0','-1','1.5','11','9007199254740993'])assert.throws(()=>act(a,'submit',{ticket:'ID1',count}));
  act(a,'submit',{ticket:'ID1',count:'6'});
  act(a,'advance',{notes:'ok'});
  const b=start();
  assert.throws(()=>act(b,'save',{ticket:' ｉｄ１ ',count:'1'}),/到货单号/);
  assert.throws(()=>act(b,'submit',{ticket:'B',count:'5'}),/余量/);
  assert.equal(status().pending,0);
  assert.equal(status().accepted,6);
});

test('invalid policy, parallel drafts and mismatched source revision fail on import',()=>{
  const {w,order,start}=setup();
  const r=start();
  w.cases.push({...structuredClone(r),id:crypto.randomUUID()});
  assert.throws(()=>validateWorkspace(w),/在办/);
  w.cases.pop();
  r.link.sourceRevision++;
  assert.throws(()=>validateWorkspace(w),/修订/);
  r.link.sourceRevision--;
  delete order.batchPlan;
  assert.throws(()=>validateWorkspace(w),/分批/);
});

test('ordinary relations still reopen a completed receipt and batch scenario passes',()=>{
  const {start,act,status}=setup(true);
  const a=start();
  act(a,'submit',{ticket:'X',count:'6'});
  act(a,'advance',{notes:'ok'});
  assert.equal(start(),a);
  assert.equal(status(),null);
  assert.equal(runApplicationScenario(upgradeWorkspace(sample),'office-batches').passed,true);
});
