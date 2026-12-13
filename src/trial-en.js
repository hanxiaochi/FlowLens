import {batchContext,deliveryPanel} from './apps-batch-ui.js';
import {transferPanel} from './apps-links-ui.js';
import {openMeeting} from './forms-review-ui.js';
import {countTrial,trialConsent} from './trial-metrics.js';
import {openTrialFeedback} from './trial-feedback-ui.js';
import {loadWorkspace,commitWorkspace,upgradeWorkspace} from './forms-store.mjs';
import {startProjectCase} from './apps-model.mjs';
import {applyOperation,canEdit,createCase,uid} from './forms-model.mjs';
import {extractDocumentXML,parseWordXML} from './forms-docx.mjs';
import {tableCoordinates,headerNames} from './forms-field-names.mjs';
import {unzipSync} from './forms-vendor/fflate.js';

const names = new Map(Object.entries({
  订购数量:'Quantity ordered',到货单号:'Delivery ID',项目名称:'Project name',施工单位:'Contractor',项目资料:'Project details',
  采购申请单:'Purchase request',收货验收单:'Delivery receipt',申请人:'Requester',预算负责人:'Budget owner',
  收货人:'Receiver',验收人:'Inspector',申请编号:'Request ID',申请物品:'Items requested',预计金额:'Estimated cost',
  审核意见:'Budget decision',来源申请编号:'Request ID',到货物品:'Items received',实收数量:'Quantity received',
  验收记录:'Inspection notes',预算审核:'Budget review',验收核对:'Inspection',填报:'Draft',归档:'Complete'
}));
const en = text => names.get(text) ?? text;
const fields = {
  openQuestions:['Open questions','Who tracks the remaining four devices?'],
  problem:['Problem','How does receiving find the approved request?'],
  currentProcess:['Current process','Two separate logs are matched manually by ID.'],
  baseline:['Baseline','Sample past requests and receipts.'],
  outcome:['Expected outcome','Each receipt links to a request revision.'],
  scope:['Scope','Inspect one delivery at a time. Accept it before starting the next.'],
  sources:['Evidence','Fictional interview, item 1.'],
  owner:['Decision owner','Ask the purchasing lead.'],
  deployment:['Network and devices','Confirm office network access.']
};
const node = (tag,text,cls) => {
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  if(cls)n.className=cls;
  return n;
};
const status=node('p','','notice'),main=node('main'),nav=node('nav');
status.setAttribute('role','status');
let workspace,sample,busy=false,dirty=false;
const appId='office-batches';
const app=()=>workspace.applications.find(a=>a.id===appId);
const save=async change=>{workspace=await commitWorkspace(workspace,change);dirty=false;};
const leave=()=>!dirty||confirm('Discard unsaved edits?');
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=true;}};
main.oninput=()=>{dirty=true;};
function button(label,action,cls=''){
  const b=node('button',label,cls);
  b.onclick=async()=>{
    if(busy)return;
    busy=true;b.disabled=true;status.textContent='';
    try{await action();}
    catch(error){
      status.textContent=error.message.startsWith('Please ')?error.message:'Could not save this change. Check your input or reload for changes from another tab.';
      status.scrollIntoView({block:'nearest'});
    }finally{busy=false;b.disabled=false;}
  };
  return b;
}
function input(label,value='',tag='input'){
  const n=node(tag);n.value=value;n.setAttribute('aria-label',label);n.maxLength=8000;
  const wrap=node('label',label);wrap.append(n);return [wrap,n];
}
function show(...items){
  dirty=false;main.replaceChildren(...items);scrollTo(0,0);
}
function download(name,text){
  const a=node('a');a.download=name;a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
function home(){
  const hero=node('section',null,'hero');
  const upload=node('input');upload.type='file';upload.accept='.docx';upload.hidden=true;
  upload.onchange=async()=>{
    const file=upload.files[0];if(!file)return;
    try{await importWord(file);}
    catch{status.textContent='Choose a .docx file with a table and empty cells. Check the original in Word first.';}
    upload.value='';
  };
  hero.append(node('small','FLOWLENS   /   WORKFLOW LAB'),
    node('h1','Test an approval before you build it.'),
    node('p','Ten devices ordered. Six delivered. Run the purchase, then decide who tracks the missing four.'),
    button('Start purchase request',()=>start(),'primary'),button('Import Word form',()=>upload.click()),upload,
    node('p','Local simulation · No sign-in · Use sample data. Saved in this browser only.','fine'));
  const review=node('section');
  review.append(node('h2','What happens next?'),node('p','Accept six, then register four. Return the second receipt for corrections and see when the balance changes.'),
    button('Review open questions',worksheet),button('Give feedback',()=>openTrialFeedback(true)));
  if(workspace.applications.some(a=>a.id==='office-purchase'))review.append(button('Earlier worksheet',()=>worksheet('office-purchase')));
  show(hero,review);
  const records=workspace.cases.filter(r=>['office-pilot','batch-pilot'].includes(r.projectId) || r.template.id.startsWith('en-word-'));
  if(records.length)main.append(node('h2','Your records'));
  for(const r of records)main.append(button([en(r.template.title),r.values.ref||r.id.slice(0,6),r.values.ticket,r.appId==='office-purchase'?'Earlier sample':'',stage(r)].filter(Boolean).join(' · '),()=>edit(r),'row'));
}
function worksheet(target=appId){
  const controls={},box=node('section');
  box.append(node('h2','Discovery worksheet'));
  for(const [key,[label,example]] of Object.entries(fields)){
    const current=workspace.applications.find(a=>a.id===target).discovery?.[key]??'';
    const [wrap,n]=input(label,current===sample.applications[0].discovery[key]?example:current,'textarea');
    controls[key]={n,current,initial:n.value};box.append(wrap);
  }
  box.append(button('Save worksheet',async()=>{
    await save(w=>{
      const discovery={version:1};
      for(const [key,{n,current,initial}] of Object.entries(controls))discovery[key]=n.value===initial?current:n.value;
      w.applications.find(a=>a.id===target).discovery=discovery;
    });
    countTrial('worksheet');home();status.textContent='Worksheet saved.';
  },'primary'),button('Download notes',()=>download('discovery.txt',Object.entries(controls).map(([k,{n}])=>fields[k][0]+'\n'+n.value).join('\n\n'))));
  show(box);controls.openQuestions.n.focus();
}
async function start(source){
  const prefix=source?.appId==='office-purchase'?'purchase-':'batch-';
  const result=startProjectCase(workspace,{appId:source?.appId??appId,projectId:source?.projectId??'batch-pilot',templateId:prefix+(source?'receipt':'request'),
    sourceId:source?.id,relationId:source?prefix+'receiving':undefined});
  if(!result.existing)await save(w=>w.cases.unshift(result.record));
  countTrial('procurement');edit(result.record);
}
const stage=r=>r.status==='complete'?'Complete':r.status==='draft'?'Draft':en(r.template.workflow[r.step].label);
function table(blocks,controls){
  const container=node('div',null,'sheet');
  for(const b of blocks){
    if(b.type==='paragraph'){if(b.text)container.append(node('p',b.text));continue;}
    const t=node('table');
    for(const row of b.rows){
      const tr=t.insertRow();
      for(const c of row){
        const td=tr.insertCell();td.colSpan=c.colspan;td.rowSpan=c.rowspan;
        if(controls.has(c.id))td.append(controls.get(c.id));
        else if(c.blocks.some(x=>x.type==='table'))td.append(table(c.blocks,controls));
        else td.textContent=en(c.text);
      }
    }
    container.append(t);
  }
  return container;
}
function edit(r){
  const batch=batchContext(r,workspace.cases,true);
  const draft=r.status==='draft',done=r.status==='complete';
  const role=draft?r.submitter:r.template.workflow[r.step]?.role;
  const box=node('section'),controls=new Map();
  box.append(node('small',[en(r.submitter),...r.template.workflow.map(s=>en(s.role)),'Complete'].join('   →   ')),
    node('h2',en(r.template.title)+' · '+stage(r)),node('p',done?'Archived locally.':'Acting as '+en(role)+'. The simulation switches roles after each step.'));
  for(const f of r.template.fields){
    const [,n]=input(en(f.label),r.values[f.id]??'');
    n.readOnly=done||!canEdit(r,f,role);n.required=f.required&&!n.readOnly;
    n.placeholder=n.readOnly?'—':en(f.label)+(f.required?' *':'');
    if(f.type==='number'){n.type='number';n.step='any';}
    controls.set(f.id,n);
  }
  box.append(table(r.template.blocks,controls));
  if(batch)box.append(deliveryPanel(r,batch,node,button,target=>{if(leave())edit(target);},()=>start(batch.order),true));
  if(r.provenance?.length)box.append(transferPanel(r,workspace.cases,node,en,true));
  const [wrap,note]=input('Comment (required to return)');
  async function act(type){
    const values={};
    for(const [id,n] of controls)if(!n.readOnly){
      if(!['save','return'].includes(type)&&(!n.reportValidity()||(n.required&&!n.value.trim())))throw Error('Please complete '+n.getAttribute('aria-label')+'.');
      values[id]=n.value;
    }
    if(type==='return'&&!note.value.trim())throw Error('Please explain the return.');
    if(batch){
      const proposed={...r,values:{...r.values,...values}};
      batchContext(proposed,workspace.cases.map(c=>c.id===r.id?proposed:c),true);
    }
    const next=applyOperation(r,{type,values,role,note:note.value});
    await save(w=>{w.cases[w.cases.findIndex(c=>c.id===r.id)]=next;});
    if(type==='submit')countTrial('submit');
    if(next.status==='complete')countTrial('complete');
    edit(next);
  }
  if(!done){
    box.append(wrap,button(draft?'Submit':'Approve',()=>act(draft?'submit':'advance'),'primary'),button('Save draft',()=>act('save')));
    if(!draft&&r.template.workflow[r.step].kind!=='receipt')box.append(button('Return for changes',()=>act('return')));
    if(draft&&batch&&r.relatedId)box.append(button('Fill delivery example',()=>{
      const {ticket,received}=batch.order.batchPlan;
      if(!controls.get(ticket).value)controls.get(ticket).value='DEL-'+batch.deliveries.length;
      if(!controls.get(received).value)controls.get(received).value=String(Math.min(6,batch.remaining));
      dirty=true;
    }));
    if(draft&&['batch-request','purchase-request'].includes(r.template.id))box.append(button('Fill example',()=>{
      for(const [id,value] of Object.entries(batch?{ref:'PO-104',item:'Tablets',ordered:'10',budget:'2500'}:{ref:'PO-104',item:'10 tablets',budget:'2500'}))controls.get(id).value=value;
      dirty=true;
    }));
  }else if(r.template.id==='purchase-request')box.append(button('Record delivery',()=>start(r),'primary'));
  else if([appId,'office-purchase'].includes(r.appId))box.append(button('Review open questions',()=>worksheet(r.appId)));
  else box.append(button('Give feedback',()=>openTrialFeedback(true)));
  if(!batch&&r.relatedId)box.append(button('Source request',()=>{if(leave())edit(workspace.cases.find(c=>c.id===r.relatedId));}));
  if(workspace.templates.some(t=>t.id===r.template.id))
    box.append(button('Workflow review',()=>openMeeting(r.template,workspace,async change=>{workspace=await commitWorkspace(workspace,change);},true,en)));
  box.append(button('Download record',()=>download('saved-record.json',JSON.stringify(r,null,2))));
  if(r.events.length)box.append(node('h3','Activity'));
  for(const e of [...r.events].reverse())box.append(node('p',[en(e.role),en(e.from)+' → '+en(e.to),e.note].filter(Boolean).join(' · ')));
  show(box);
}
async function importWord(file){
  if(file.size>25*1024*1024)throw Error();
  const xml=extractDocumentXML(new Uint8Array(await file.arrayBuffer()),unzipSync);
  const parsed=parseWordXML(xml,{name:file.name,sourceId:'en-word-'+uid()});
  const templates=parsed.templates.filter(t=>t.fields.length);
  if(!templates.length)throw Error();
  const box=node('section');
  box.append(node('h2','Check the Word layout'),node('p','Review the suggested names inside the empty cells. Edit any name before starting.'));
  if(parsed.warnings.length)box.append(node('p','Some Word features may be missing. Compare images, symbols and revisions with the original.'));
  for(const t of templates){
    const controls=new Map();
    for(const b of t.blocks.filter(b=>b.type==='table')){
      const layout=tableCoordinates(b);
      const first=layout.findIndex(row=>row.some(({cell})=>t.fields.some(f=>f.id===cell.id)));
      if(first>0)for(const change of headerNames(layout,t.fields,first-1,layout.length-1)){
        if(change.suggested)t.fields.find(f=>f.id===change.id).label=change.name.split(' · 第')[0]+' '+change.row;
      }
    }
    for(const f of t.fields){
      const [,n]=input('Field name',f.label.replace(/^填写区 /,'Field '));n.maxLength=100;controls.set(f.id,n);
    }
    const [wrap,reviewer]=input('Who reviews this form?','Inspector');reviewer.maxLength=80;
    box.append(node('h3',t.title+' · '+t.fields.length+' fields'),table(t.blocks,controls),wrap,button('Start this form',async()=>{
      if(!reviewer.value.trim())throw Error('Please name a reviewer.');
      for(const f of t.fields){
        f.label=controls.get(f.id).value.trim();
        if(!f.label)throw Error('Please name every field.');
      }
      t.workflow=[{id:'review',label:'Review',role:reviewer.value.trim(),kind:'review'}];
      t.submitterRole='Operator';
      const r=createCase(t,{role:t.submitterRole});
      await save(w=>{w.templates.push(t);w.cases.unshift(r);});
      countTrial('import');edit(r);
    },'primary'));
  }
  show(box);
}

document.documentElement.lang='en';
document.title='FlowLens · Workflow lab';
document.body.replaceChildren(nav,status,main);
const zh=node('a','Chinese studio');zh.href='?trial=procurement';
nav.append(node('strong','◈ FlowLens'),button('Home',()=>{if(leave())home();}),zh,trialConsent(true));
status.textContent='Opening local workspace…';
try{
  const [response,local]=await Promise.all([fetch('./docs/examples/office-procurement.json'),loadWorkspace()]);
  sample=upgradeWorkspace(await response.json());
  workspace=local;
  if(!app())await save(w=>{
    for(const key of ['templates','applications','projects'])w[key].push(...sample[key]);
  });
  status.textContent='';home();
}catch{
  nav.querySelector('button').disabled=true;
  status.textContent='Cannot open the local workspace. Check your connection and storage access. ';
  status.append(button('Reload',()=>location.reload()));
}
