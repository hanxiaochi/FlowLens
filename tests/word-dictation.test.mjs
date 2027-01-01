import {test} from 'node:test';
import assert from 'node:assert/strict';
import {suggestFields} from '../src/word-dictation.mjs';

const form=(...labels)=>labels.map((label,i)=>({id:'c'+i,label:label+' · '+(i+1),value:''}));
const site=form('位置','问题','数量','负责人','整改期限');
const loan=form('借用人','部门','设备名称','数量');
const values=(text,fields=site)=>Object.fromEntries(suggestFields(text,fields).map(p=>[p.id,p.value]));

test('site report works with and without speech punctuation and preserves time',()=>{
  const report='3号楼二层，临边护栏松了两处，让木工班明天下午五点前修好';
  const expected={c0:'3号楼二层',c1:'临边护栏松了',c2:'2',c3:'木工班',c4:'明天下午五点前'};
  assert.deepEqual(values(report),expected);
  assert.deepEqual(values(report.replaceAll('，','')),expected);
  assert.deepEqual(values('三号楼二层，护栏松动两处，张师傅负责，明天整改。'),
    {c0:'三号楼二层',c1:'护栏松动',c2:'2',c3:'张师傅',c4:'明天'});
  assert.deepEqual(values('3 号楼 2 层发现两处护栏松动，叫老李明天修一下'),
    {c0:'3号楼2层',c1:'护栏松动',c2:'2',c3:'老李',c4:'明天'});
  assert.deepEqual(values('位置：九号楼，问题是窗户破损，数量十二处，负责人王工，整改期限下周五上午'),
    {c0:'九号楼',c1:'窗户破损',c2:'12',c3:'王工',c4:'下周五上午'});
});

test('avoid guessing missing people, uncertain quantities or unrelated fields',()=>{
  assert.deepEqual(values('护栏松动三四处，周三整改'),{c1:'护栏松动三四处',c4:'周三'});
  for(const n of ['0','1,200','负三处','两三处','大概三处','2.5处','三到五处','-1','2或3','两台半']){
    assert.deepEqual(values('数量'+n),{});
    assert.equal(values('护栏松动'+n).c2,undefined);
  }
  assert.deepEqual(values('负责人待定，没人负责'),{});
  assert.deepEqual(values('没人负责'),{});
  for(const s of ['','  ','通过，提交复核',null,'数量两处，数量3处','内容'.repeat(3000)])
    assert.deepEqual(values(s),{});
  assert.deepEqual(values('三号楼二层，护栏松动两处，张师傅负责，明天整改',loan),{});
});

test('named fields are literal, unambiguous and do not execute text or modify a form',()=>{
  const fields=[...loan,{id:'b',label:'型号(甲)[1]+ · 第2行第3列',value:'原内容'}];
  const before=structuredClone(fields);
  const row={c0:'张三',c1:'施工部',c2:'水准仪',c3:'2'};
  assert.deepEqual(values('借用人张三，部门施工部，设备名称水准仪，数量两台',fields),row);
  assert.deepEqual(values('借用人张三部门施工部设备名称水准仪数量2台',fields),row);
  assert.deepEqual(values('型号(甲)[1]+：</script><b>Hello</b>',fields),{b:'</script><b>Hello</b>'});
  assert.deepEqual(fields,before);
  assert.deepEqual(values('部门工程部数量两台', [...fields,{id:'e',label:'数量 · 第2行'}]),{c1:'工程部'});
  assert.deepEqual(values('金额1,012.50，工程编号00015A',form('金额','工程编号')),{c0:'1,012.50',c1:'00015A'});
  assert.deepEqual(values('Location Block 3, Issue Loose guardrails, Quantity 2, Assigned to Alex, Deadline Friday',
    form('Location','Issue','Quantity','Assigned to','Deadline')),
    {c0:'Block 3',c1:'Loose guardrails',c2:'2',c3:'Alex',c4:'Friday'});
  assert.deepEqual(values('borrower Alex, Quantity 12',form('Borrower','Quantity')),{c0:'Alex',c1:'12'});
});

test('portable extraction uses local calendar only for explicit date fields',()=>{
  const offline=Function('return ('+suggestFields.toString()+')')();
  const fields=[{id:'date',label:'归还日期',kind:'date'}];
  assert.deepEqual(offline('归还日期明天',fields,new Date(2028,1,28,23)),[{id:'date',value:'2028-02-29'}]);
  assert.deepEqual(offline('归还日期明天下午五点',fields),[]);
  assert.deepEqual(offline('归还日期2027-02-29',fields),[]);
});
