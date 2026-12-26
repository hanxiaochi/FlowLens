import {test} from 'node:test';
import assert from 'node:assert/strict';
import {zipSync,unzipSync,strFromU8} from 'fflate';
import {offlineFile} from '../src/word-sheet.mjs';
import {collectReturns,readReturn,returnWorkbook,selectRow} from '../src/word-collect.mjs';

const start=['2026-01-01T12:00:00Z','Draft → In review',''];
const approve=['2026-01-02T12:00:00Z','In review → Reviewed',''];
const back=['2026-01-02T12:00:00Z','In review → Draft','Fix date'];
function form(props={}){
  return {en:true,title:'Equipment',stage:2,events:[start,approve],responseId:'one',
    blocks:[{type:'table',rows:[[{id:'a',blocks:[]},{id:'b',blocks:[]}]]}],
    fields:[{id:'a',value:'00042',label:'ID',required:true},{id:'b',value:'=1+2</script>',label:'ID'}],...props};
}
function collect(...data){
  return collectReturns(data.map((d,i)=>({name:i+'.html',html:offlineFile(d)})));
}
test('reader parses only JSON and rejects inconsistent states and invalid values',()=>{
  const html=offlineFile(form()).replace('<body','<script>throw Error()</script><body');
  assert.deepEqual(readReturn(html),form());
  assert.throws(()=>readReturn(html+'more'));
  const {invalid}=collect(form({stage:1}),form({fields:[{id:'a',value:' ',label:'ID',required:true}]}),
    form({fields:[{id:'a',value:'0',label:'ID',kind:'integer'}]}),form({title:'a'.repeat(32768)}));
  assert.deepEqual(invalid.map(r=>r.reason),['format','missing','invalidValue','length']);
});
test('legacy returns, repeated files, pending rows and different templates',()=>{
  const old=form({responseId:undefined});
  const {groups}=collect(old,old,form({stage:1,events:[start]}),form({blocks:[...old.blocks,{type:'paragraph',text:'new'}]}));
  assert.equal(groups.length,2);
  const [g]=groups;
  assert.deepEqual(g.rows.map(r=>r.selected),[true,false,false]);
  assert.equal(g.rows[1].reason,'duplicate');
  assert.throws(()=>selectRow(g,g.rows[1],true));
  selectRow(g,g.rows[2],true);
  const xml=strFromU8(unzipSync(zipSync(returnWorkbook(g,true)))['xl/worksheets/sheet1.xml']);
  assert.match(xml,/00042/);assert.match(xml,/ID \[2\]/);assert.match(xml,/In review/);
  assert.match(xml,/=1\+2&lt;\/script&gt;/);assert.doesNotMatch(xml,/<f>/);
  assert.equal(xml.match(/<row /g).length,3);
});
test('later returns supersede submissions, divergent actions require a choice',()=>{
  const pending=form({stage:1,events:[start]}),draft=form({stage:0,events:[start,back]});
  const [first]=collect(pending,draft).groups;
  assert.deepEqual(first.rows.map(r=>r.reason),['older','draft']);
  assert.throws(()=>returnWorkbook(first));
  const revised=form({events:[start,back,start,approve]});
  const [g]=collect(pending,draft,revised,form()).groups;
  assert.deepEqual(g.rows.map(r=>r.reason),['older','older','conflict','conflict']);
  assert(!g.rows.some(r=>r.selected));
  selectRow(g,g.rows[2],true);selectRow(g,g.rows[3],true);
  assert.deepEqual(g.rows.map(r=>r.selected),[false,false,false,true]);
});

test('approval with changed answers does not silently replace a pending copy',()=>{
  const pending=form({stage:1,events:[start]});
  pending.fields[0].value='00043';
  const [group]=collect(pending,form()).groups;
  assert.deepEqual(group.rows.map(r=>r.reason),['conflict','conflict']);
  assert.ok(group.rows.every(r=>!r.selected));
});
