import {applyOperation} from '../src/forms-model.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {linkCandidates,inspectLink,linkDraft,linkReport} from '../src/apps-links.mjs';
import {applicationDemo} from '../src/apps-demo.mjs';
import {startProjectCase} from '../src/apps-model.mjs';
import {upgradeWorkspace} from '../src/forms-store.mjs';

const field=(label,id=label,extra={})=>({label,id,owner:'draft',...extra});
const template=(id,title,fields=[],blocks=[])=>({id,title,fields,blocks,workflow:[],version:1});
const app={name:'测试',bindings:[],relations:[],templateIds:['a','b','c']};

test('a reply title suggests the direction but a recipient cannot be copied automatically',()=>{
  const a=template('a','监 理 指令单',[field('主送 · 1')]);
  const b=template('b','监理指令回复单',[field('主 送： · 2')]);
  assert.deepEqual(linkCandidates([b,a],app).map(p=>[p.from,p.to,p.directed]),[['a','b',true]]);
  const {rows}=inspectLink(app,a,b);
  assert.equal(rows[0].canChoose,false);
  assert.throws(()=>linkDraft(app,a,b,'回复',new Set([b.fields[0].id]),'r'),/带入项/);
  assert.deepEqual(linkDraft(app,a,b,'回复',new Set(),'r').mappings,[]);
  assert.equal(linkCandidates([a,b,{...a,id:'c'}],app).length,0);
});

test('a checklist reference is not directional proof and catalogues are excluded',()=>{
  const a=template('a','现场复核报告');
  const b=template('b','审批表',[],[{type:'paragraph',text:'附件：□1、现场复核报告；其他'}]);
  assert.equal(linkCandidates([a,b],app)[0].directed,false);
  assert.equal(linkCandidates([a,{...b,title:'材料目录'}],app).length,0);
  const many=Array.from({length:10},(_,i)=>template('r'+i,'业务材料清单'+i));
  assert.equal(linkCandidates([...many,{...b,blocks:many.map(t=>({type:'paragraph',text:t.title}))}],app).length,0);
});

test('exact keys must be distinctive, unambiguous, compatible and editable at draft time',()=>{
  const fields=[field('合同编号 · 1','x'),field('数量','y',{type:'number',unit:'台'}),
    field('项目名称','p'),field('发票编号','f'),field('批次编号','b'),field('单据编号','z'),
    field('审核结果','s',{type:'select',options:['是','否']}),field('填写区 1','q')];
  const a=template('a','采购申请',fields);
  const b=template('b','到货登记',structuredClone(fields));
  b.fields[0].label=' 合同编号： · 3';
  b.fields[1].unit='箱';b.fields[3].type='number';b.fields[4].owner='approval';
  b.fields[6].options=['是'];
  b.fields.push(field('单据编号','zz'));
  const local={...app,bindings:[{templateId:'b',fieldId:'p',key:'name'}]};
  assert.equal(linkCandidates([a,b],local).length,1);
  const {rows}=inspectLink(local,a,b);
  assert.deepEqual(rows.filter(r=>r.canChoose).map(r=>r.to.id),['x']);
  assert.equal(rows.length,7);
  assert.match(rows.map(r=>r.reason).join(),/单位不同.*项目资料.*类型不同.*不唯一.*选项/);
  assert.deepEqual(linkDraft(local,a,b,'登记',new Set(['x']),'r').mappings,[{from:'x',to:'x'}]);
  assert.equal(linkCandidates([a,b,{...a,id:'c'}],app).length,0);
});

test('existing routes flag bypasses and reverse cycles without changing the workspace',()=>{
  const w=applicationDemo(),before=structuredClone(w);
  const [a,b,c]=w.templates,local=w.applications[0];
  assert.match(inspectLink(local,a,c).alerts.join(),/绕过/);
  assert.equal(inspectLink(local,c,a).blocked,true);
  assert.throws(()=>linkDraft(local,c,a,'错误方向',new Set(),'r'),/循环/);
  assert.throws(()=>linkDraft(local,a,b,'重复',new Set(),'r'),/已有/);
  const report=linkReport(local,a,b,'原有配置','回复',new Set(),'待核对');
  assert.match(report,/当前配置快照/);assert.match(report,/问题及要求 → 原指令要求/);
  assert.match(report,/待核对/);
  assert.deepEqual(w,before);
});

test('adding a reviewed relation preserves snapshots, enforces completion and reopens the same record',()=>{
  const w=applicationDemo(),[a,,c]=w.templates,local=w.applications[0];
  const before=structuredClone(w.cases);
  const r=linkDraft(local,a,c,'核对归档',new Set(['instruction-no']),'extra');
  local.relations.push(r);
  assert.deepEqual(upgradeWorkspace(w).cases,before);
  const submitted=applyOperation(w.cases[0],{type:'submit',role:'专业监理',values:{
    'instruction-no':'I-42',issue:'核对材料',deadline:'2027-01-01',
    items:JSON.stringify([{position:'入口',issue:'缺件',quantity:'1'}])
  }});
  const source=applyOperation(submitted,{type:'advance',role:'总监',values:{'issue-note':'签发'}});
  w.cases[0]=source;
  const args={appId:local.id,projectId:source.projectId,templateId:c.id,sourceId:source.id,relationId:r.id};
  const unfinished=structuredClone(w);
  unfinished.cases[0]=submitted;
  assert.throws(()=>startProjectCase(unfinished,args),/完成/);
  const {record}=startProjectCase(w,args);
  assert.equal(record.values['instruction-no'],source.values['instruction-no']);
  w.cases.push(record);
  assert.equal(startProjectCase(w,args).record.id,record.id);
});

test('prefer parts from the same Word import over a demo title, never disambiguate by filename alone',()=>{
  const prefix=crypto.randomUUID();
  const first={...template(prefix+'-0','检查通知单'),source:'example.docx'};
  const reply={...template(prefix+'-1','检查通知回复单'),source:first.source};
  const other={...first,id:crypto.randomUUID()+'-0'};
  assert.equal(linkCandidates([other,first,reply],app)[0].from,first.id);
  assert.equal(linkCandidates([other,first,{...reply,id:'manual'}],app).length,0);
  assert.equal(linkCandidates([first,{...first,id:prefix+'-2'},reply],app).length,0);
});

import {transferHistory} from '../src/apps-links.mjs';
test('transfer history distinguishes overrides and saved edits using original field labels',()=>{
  const upstream={id:'source',template:template('a','申请表',[field('原编号','ref')])};
  const r={relatedId:'source',template:template('b','回执',[field('来源','ref')]),values:{ref:'edited'},
    provenance:[{fieldId:'ref',source:'project',key:'name',value:'original'},
      {fieldId:'ref',source:'record',sourceFieldId:'ref',sourceRevision:3,value:'copied'}]};
  const result=transferHistory(r,[upstream]);
  assert.deepEqual(result.map(row=>row.state),['overridden','changed']);
  assert.match(result[1].from,/申请表 · 修订 3 · 原编号/);
  assert.equal(result[1].initial,'copied');
  assert.equal(result[1].current,'edited');
  r.values.ref='copied';
  assert.equal(transferHistory(r,[])[1].state,'same');
});

test('the review shows the remaining required fields after the operator chooses a mapping',()=>{
  const a=template('a','申请',[field('合同编号','ref')]);
  const b=template('b','登记',[field('合同编号','ref',{required:true})]);
  assert.match(inspectLink(app,a,b).issues.join(),/仍需填写/);
  const draft=linkReport(app,a,b,'同名','登记',new Set(['ref']),'');
  assert.doesNotMatch(draft,/仍需填写/);
  assert.match(draft,/拟带入/);
});
