import test from 'node:test';
import assert from 'node:assert/strict';
import {applicationDemo} from '../src/apps-demo.mjs';
import {importSelection,filterImport} from '../src/forms-import.mjs';
import {upgradeWorkspace} from '../src/forms-store.mjs';

function inputs(){
  return applicationDemo().templates.map((t,i)=>({...t,id:'import-'+i,code:'GL-04'+i,
    title:['监 理 指令单','监理指令回复单','检查记录'][i],source:i===2?'检查.docx':'管理.docx'}));
}
const pick=new Set(['import-0','import-1']);
const config={destination:'new',name:'评审',projectName:'试办'};

test('filter combines codes, filenames, candidates and retained selection',()=>{
  const input=inputs();
  assert.equal(filterImport(input,{query:'GL040，GL-041'}).length,2);
  assert.equal(filterImport(input,{query:'监理指令'}).length,2);
  assert.equal(filterImport(input,{source:'检查.docx',mode:'chosen',selected:pick}).length,0);
  assert.equal(filterImport(input,{query:'管理',mode:'linked',linked:pick}).length,2);
  assert.equal(filterImport(input,{query:'ＧＬ０４１',mode:'chosen',selected:pick})[0].id,'import-1');
});

test('fresh application selects only requested templates and isolates existing sample data',()=>{
  const w=applicationDemo(),before=structuredClone(w);
  const result=importSelection(w,inputs(),pick,config);
  const saved=upgradeWorkspace(w);
  assert.deepEqual(saved.applications[0],before.applications[0]);
  assert.deepEqual(saved.cases,before.cases);
  assert.deepEqual(saved.templates.slice(0,3),before.templates);
  assert.deepEqual(saved.applications[1].templateIds,[...pick]);
  assert.equal(saved.applications[1].relations.length,0);
  assert.equal(saved.templates.length,5);
  assert.equal(saved.projects[1].appId,result.appId);
  assert.equal(saved.projects[1].id,result.projectId);
});

test('library and current app destinations are explicit and preserve prior memberships',()=>{
  const w=applicationDemo(),app=w.applications[0];
  importSelection(w,inputs(),pick,{destination:'library'});
  assert.equal(app.templateIds.length,3);
  importSelection(w,inputs(),new Set(['import-2']),{destination:'current',appId:app.id});
  assert.equal(app.templateIds.length,4);
  assert.equal(upgradeWorkspace(w).applications.length,1);
});

test('empty selection, duplicate name, invalid project or unknown destination leaves workspace unchanged',()=>{
  const w=applicationDemo(),before=structuredClone(w);
  for(const options of [{name:w.applications[0].name},{projectName:' '},{destination:'current',appId:'bad'},{destination:'invalid'}])
    assert.throws(()=>importSelection(w,inputs(),pick,{...config,...options}));
  assert.throws(()=>importSelection(w,inputs(),new Set(),config));
  assert.throws(()=>importSelection(w,inputs(),new Set(['import-0','missing']),config));
  assert.deepEqual(w,before);
});
