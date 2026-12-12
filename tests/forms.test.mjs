import test from 'node:test';
import assert from 'node:assert/strict';
import {DOMParser} from '@xmldom/xmldom';
import {zipSync,strToU8,unzipSync} from 'fflate';
import {parseWordXML,extractDocumentXML,formCells,defaultWorkflow} from '../src/forms-docx.mjs';
import {createCase,applyOperation,attachFile} from '../src/forms-model.mjs';
import {emptyWorkspace,validateWorkspace,upgradeWorkspace} from '../src/forms-store.mjs';
import {printableForm} from '../src/forms-print.mjs';
const xml=`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
<w:p><w:r><w:t>浙公路（GL）040</w:t></w:r></w:p><w:p><w:r><w:t>监理指令单</w:t></w:r></w:p>
<w:tbl><w:tblGrid><w:gridCol w:w="1000"/><w:gridCol w:w="1000"/><w:gridCol w:w="1000"/></w:tblGrid>
<w:tr><w:tc><w:tcPr><w:vMerge w:val="restart"/></w:tcPr><w:p><w:r><w:t>项目</w:t></w:r></w:p></w:tc><w:tc><w:tcPr><w:gridSpan w:val="2"/></w:tcPr><w:p/></w:tc></w:tr>
<w:tr><w:tc><w:tcPr><w:vMerge/></w:tcPr><w:p/></w:tc><w:tc><w:p><w:r><w:t>意见</w:t></w:r></w:p></w:tc><w:tc><w:p/></w:tc></w:tr></w:tbl>
<w:p><w:r><w:t>浙公路（GL）041</w:t></w:r></w:p><w:p><w:r><w:t>回复单</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:p/></w:tc></w:tr></w:tbl>
</w:body></w:document>`;
const parse=()=>parseWordXML(xml,{Parser:DOMParser,name:'fixture.docx'}).templates;
test('DOCX extraction splits template codes and preserves horizontal and vertical merges',()=>{
 const zipped=zipSync({'word/document.xml':strToU8(xml),'word/media/ignored.png':new Uint8Array(8)});
 const t=parseWordXML(extractDocumentXML(zipped,unzipSync),{Parser:DOMParser}).templates;
 assert.equal(t.length,2);assert.equal(t[0].code,'GL-040');assert.equal(t[1].title,'回复单');const b=t[0].blocks.find(b=>b.type==='table');
 assert.equal(b.rows[0][0].rowspan,2);assert.equal(b.rows[0][1].colspan,2);assert.equal(b.rows[1].length,2);assert.equal(t[0].fields.length,2);
 assert.equal(formCells(t[0].blocks).length,4);
});
test('rejects non-DOCX, oversized XML and entity declarations',()=>{
 assert.throws(()=>extractDocumentXML(zipSync({'fake.xml':strToU8(xml)}),unzipSync),/缺少/);
 assert.throws(()=>parseWordXML('<!DOCTYPE x>'+xml,{Parser:DOMParser}),/不支持/);
 assert.throws(()=>extractDocumentXML(new Uint8Array(26*1024*1024),unzipSync),/25 MB/);
});
test('same form survives mandatory validation, return, correction, review, receipt and archive',()=>{
 const t=parse()[0];const field=t.fields[0];field.label='项目名称';field.required=true;
 let r=createCase(t);assert.throws(()=>applyOperation(r,{type:'submit',role:'填报人'}),/项目名称/);
 assert.throws(()=>applyOperation(r,{type:'submit',role:'审核人'}),/需由填报人/);
 r=applyOperation(r,{type:'submit',role:'填报人',values:{[field.id]:'项目 A'}});
 const stableId=r.id;assert.equal(r.status,'active');assert.equal(r.step,0);
 assert.throws(()=>applyOperation(r,{type:'return',role:'审核人'}),/退回原因/);
 r=applyOperation(r,{type:'return',role:'审核人',note:'项目名称需要核对'});
 r=applyOperation(r,{type:'submit',role:'填报人',values:{[field.id]:'项目 B'}});
 r=applyOperation(r,{type:'advance',role:'审核人',note:'已核对'});
 assert.throws(()=>applyOperation(r,{type:'return',role:'接收人',note:'拒收'}),/不支持退回/);
 r=applyOperation(r,{type:'advance',role:'接收人'});
 assert.equal(r.id,stableId);assert.equal(r.status,'complete');assert.equal(r.values[field.id],'项目 B');assert.equal(r.events[0].values[field.id],'项目 A');assert.equal(r.events[2].diff[0].before,'项目 A');
 assert.throws(()=>applyOperation(r,{type:'save',role:'填报人',values:{[field.id]:'篡改'}}),/已归档/);
});
test('template snapshots and per-stage field permissions isolate ongoing records',()=>{
 const t=parse()[0],f=t.fields[1];f.owner='review';let r=createCase(t);t.title='新版本';t.workflow=[];
 assert.notEqual(r.template.title,t.title);assert.equal(r.template.workflow.length,2);
 assert.throws(()=>applyOperation(r,{type:'save',role:'填报人',values:{[f.id]:'越权'}}),/其他办理阶段/);
 r=applyOperation(r,{type:'submit',role:'填报人'});r=applyOperation(r,{type:'advance',role:'审核人',values:{[f.id]:'审核意见'}});assert.equal(r.values[f.id],'审核意见');
});
test('attachments are recorded, work packages roundtrip, malformed workflow and links fail closed',()=>{
 const w=emptyWorkspace();w.templates=parse();let r=createCase(w.templates[0]);
 assert.throws(()=>attachFile(r,{name:'test',size:1,data:'data:text/plain;base64,YQ=='},'审核人'),/当前办理人/);
 r=attachFile(r,{name:'test',size:1,data:'data:text/plain;base64,YQ=='},'填报人');w.cases=[r];
 assert.deepEqual(validateWorkspace(JSON.parse(JSON.stringify(w))),w);
 assert.equal(r.events[0].attachments.length,1);
 const bad=structuredClone(w);bad.cases[0].relatedId='missing';assert.throws(()=>validateWorkspace(bad),/关联/);
 bad.cases[0].relatedId=null;bad.templates[0].workflow=[defaultWorkflow()[0],defaultWorkflow()[0]];assert.throws(()=>validateWorkspace(bad),/唯一编号/);
});
test('standalone print export preserves merges, saved values and escapes user markup',()=>{
 const r=createCase(parse()[0]);r.values[r.template.fields[0].id]='<script>alert(1)</script> & 已填';
 const html=printableForm(r);assert.match(html,/rowspan="2"/);assert.match(html,/colspan="2"/);assert.match(html,/&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; 已填/);assert.doesNotMatch(html,/<script|<textarea|<input/i);assert.match(html,/办理记录/);
});

test('owned workspace validation preserves checks while default callers retain isolated copies', () => {
 const original = emptyWorkspace();
 original.templates = parse();
 original.cases = [createCase(original.templates[0])];
 const copied = upgradeWorkspace(original);
 assert.deepEqual(copied, original);
 copied.cases[0].template.title = 'Changed copy';
 assert.notEqual(copied.cases[0].template.title, original.cases[0].template.title);
 assert.equal(validateWorkspace(original, {copy: false}), original);
 assert.equal(upgradeWorkspace(original, {copy: false}), original);
 for (const invalidate of [
  value => { value.cases[0].relatedId = 'missing'; },
  value => { value.cases[0].revision = -1; },
  value => { value.cases[0].values.unknown = 'invalid'; },
  value => { value.cases[0].attachments.push({name: 'invalid', data: 'invalid'}); }
 ]) {
  const invalid = structuredClone(original);
  invalidate(invalid);
  const before = structuredClone(invalid);
  assert.throws(() => upgradeWorkspace(invalid, {copy: false}));
  assert.deepEqual(invalid, before);
 }
 const legacy = {format: 'flowlens-forms', version: 1, templates: [], cases: []};
 const upgraded = upgradeWorkspace(legacy);
 assert.equal(legacy.version, 1);
 assert.equal(legacy.applications, undefined);
 assert.deepEqual(upgradeWorkspace(legacy, {copy: false}), upgraded);
});

test('DOCX keeps adjacent measurement slots distinct from their preceding tolerance',()=>{
 const cell=value=>'<w:tc><w:p><w:r><w:t>'+value+'</w:t></w:r></w:p></w:tc>';
 const body='<w:tbl><w:tr>'+['±5','','','备注',''].map(cell).join('')+'</w:tr></w:tbl>';
 const {templates}=parseWordXML('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'</w:body></w:document>',{Parser:DOMParser});
 assert.deepEqual(templates[0].fields.map(f=>f.label),['填写区 1','填写区 2','备注 · 3']);
});
import {tableCoordinates,headerNames} from '../src/forms-field-names.mjs';
test('header naming respects vertical and horizontal merges, scope, existing names and confirmations',()=>{
 const cell=(id,text='',colspan=1,rowspan=1)=>({id,text,colspan,rowspan:rowspan});
 const layout=tableCoordinates({rows:[
  [cell('side','部位',1,3),cell('group','检测读数',2),cell('other','备注')],
  [cell('a','甲'),cell('b','乙'),cell('c','备注')],
  [cell('x'),cell('y'),cell('z')],
  [cell('left'),cell('wide','',2),cell('remark')]
 ]});
 const fields=[['x','填写区 1'],['y','人工命名'],['z','填写区 3','confirmed'],['left','侧栏'],['wide','跨界'],['remark','填写区 6']]
  .map(([id,label,confirmation])=>({id,label,confirmation}));
 const limited=headerNames(layout,fields,1,2);
 assert.deepEqual(limited.map(c=>[c.id,c.name,c.suggested]),[
  ['x','甲 · 第3行第2列',true],['y','乙 · 第3行第3列',false],['z','备注 · 第3行第4列',false]]);
 assert.ok(!headerNames(layout,fields,1,3).some(c=>c.id==='wide'));
 assert.equal(headerNames(layout,fields,0,2).find(c=>c.id==='x').name,'检测读数 · 第3行第2列');
});
import {suggestDetailRange} from '../src/forms-field-names.mjs';
import {reviewBrief,storeMeeting} from '../src/forms-review.mjs';

test('suggest detail rows under grouped headings and stop before a merged footer',()=>{
 const cell=(id,text='',colspan=1,rowspan=1)=>({id,text,colspan,rowspan});
 const layout=tableCoordinates({rows:[
  [cell('heading','封面',4)],
  [cell('side','编号',1,3),cell('readings','读数',2),cell('decision','结果')],
  [cell('a'),cell('b'),cell('c')],[cell('d'),cell('e'),cell('f')],
  [cell('footer','签署'),cell('x','',2),cell('y')]
 ]});
 const fields='abcdefxy'.split('').map((id,i)=>({id,label:'填写区 '+i,owner:'draft'}));
 fields[0].confirmation='confirmed';fields[1].label='已改名';fields[2].type='number';fields[3].evidence='人工说明';
 assert.deepEqual(suggestDetailRange(layout,fields),{header:1,last:3,count:2});
 assert.deepEqual(headerNames(layout,fields,1,3).filter(c=>c.suggested).map(c=>c.id),['e','f']);
 assert.equal(suggestDetailRange(layout.slice(0,3),fields),null);
});
test('review prompts separate same-role risk, conditional returns, comments and receipt',()=>{
 const [t]=parse();
 t.submitterRole=t.workflow[0].role;
 const brief=reviewBrief(t);
 assert.match(brief.text,/同一个人/);assert.match(brief.text,/不留意见/);assert.match(brief.text,/缺件/);
 t.fields[0].owner='review';t.fields[0].required=true;
 t.decisionRules=[{stageId:'review',fieldId:t.fields[0].id,equals:'拒绝',returnTo:'draft'}];
 const revised=reviewBrief(t);
 assert.match(revised.text,/拒绝 → 填报/);assert.doesNotMatch(revised.text,/仅配置了手动退回|不留意见/);
 assert.match(reviewBrief(t,true).text,/Conditional return/);
});
test('meeting notes belong to a version and never become part of a record snapshot',()=>{
 const t=parse()[0],w={...emptyWorkspace(),templates:[t],cases:[createCase(t)]};
 storeMeeting(w,t,'仅供评审');
 assert.equal(validateWorkspace(w).meetingNotes[0].text,'仅供评审');
 assert.ok(!JSON.stringify(w.cases).includes('仅供评审'));
 assert.throws(()=>storeMeeting(w,{...t,version:2},'wrong'),/版本/);
 assert.throws(()=>storeMeeting(w,t,'x'.repeat(12001)),/超长/);
 assert.throws(()=>validateWorkspace({...w,meetingNotes:[{templateId:'unknown',text:'a',version:1}]}),/关联/);
 assert.throws(()=>validateWorkspace({...w,meetingNotes:[...w.meetingNotes,...w.meetingNotes]}),/无效/);
 assert.equal(upgradeWorkspace(emptyWorkspace()).meetingNotes,undefined);
});
