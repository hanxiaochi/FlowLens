import {cellIssue} from './word-sheet.mjs';
import {workbookFiles} from './workbook.mjs';

// Read the final JSON argument written by offlineFile, never the surrounding script or DOM.
export function readReturn(html){
  const marker='\nsheet(document.querySelector("main"),';
  const end=');</script></body></html>';
  const start=html.lastIndexOf(marker);
  const text=html.trimEnd();
  if(start<0||!text.endsWith(end)||!text.startsWith('<!doctype html>'))throw Error('format');
  const d=JSON.parse(text.slice(start+marker.length,-end.length));
  if(typeof d?.title!=='string'||!d.title.trim()||typeof d.en!=='boolean'||
     !Array.isArray(d.fields)||!d.fields.length||d.fields.length>16378||
     !Array.isArray(d.blocks)||!Array.isArray(d.events)||![0,1,2].includes(d.stage)||
     (d.responseId!==undefined&&(typeof d.responseId!=='string'||!d.responseId.trim()||d.responseId.length>100)))throw Error('format');
  const cells=new Set();
  function inspect(blocks,depth){
    if(depth>10||!Array.isArray(blocks))throw Error('format');
    for(const b of blocks){
      if(b.type==='paragraph'&&typeof b.text==='string')continue;
      if(b.type!=='table'||!Array.isArray(b.rows))throw Error('format');
      for(const row of b.rows){
        if(!Array.isArray(row))throw Error('format');
        for(const c of row){
          if(typeof c.id!=='string'||cells.has(c.id))throw Error('format');
          cells.add(c.id);inspect(c.blocks,depth+1);
        }
      }
    }
  }
  inspect(d.blocks,0);
  for(const f of d.fields){
    if((f.kind!==undefined&&!['date','integer','number'].includes(f.kind))||!cells.delete(f.id)||typeof f.label!=='string'||!f.label.trim()||typeof f.value!=='string'||
       (f.required!==undefined&&typeof f.required!=='boolean'))throw Error('format');
  }
  const stages=d.en?['Draft','In review','Reviewed']:['填写中','待复核','已复核'];
  let stage=0;
  for(const e of d.events){
    if(!Array.isArray(e)||e.length!==3||!e.every(s=>typeof s==='string')||
       !Number.isFinite(Date.parse(e[0])))throw Error('format');
    const next=stages.findIndex(s=>e[1]===stages[stage]+' → '+s);
    if(!((stage===0&&next===1)||(stage===1&&(next===2||next===0&&e[2].trim()))))throw Error('format');
    stage=next;
  }
  if(stage!==d.stage)throw Error('format');
  if(stage&&(!d.fields.some(f=>f.value.trim())||d.fields.some(f=>f.required&&!f.value.trim())))throw Error('missing');
  if(stage&&d.fields.some(cellIssue))throw Error('invalidValue');
  if(d.fields.some(f=>f.label.length>32759))throw Error('length');
  if([d.title,...d.fields.flatMap(f=>[f.value,f.label])].some(v=>v.length>32767))throw Error('length');
  return d;
}

export function collectReturns(files){
  const groups=new Map(),invalid=[];
  for(const {name,html} of files){
    let d,key;
    try{
      d=readReturn(html);
      key=JSON.stringify([d.title,d.blocks,d.fields.map(f=>[f.id,f.label,!!f.required,f.kind])]);
    }catch(e){
      invalid.push({name,reason:['missing','length','invalidValue'].includes(e.message)?e.message:'format'});continue;
    }
    if(!groups.has(key))groups.set(key,{title:d.title,labels:d.fields.map(f=>f.label),rows:[]});
    const {rows}=groups.get(key);
    const history=d.events.map(e=>JSON.stringify(e));
    const id=d.responseId||d.events[0]?.[0]||'';
    rows.push({name,id,history,stage:d.stage,values:d.fields.map(f=>f.value),at:d.events.at(-1)?.[0]||'',
      reason:d.stage===0?'draft':'',selected:false});
  }
  for(const {rows} of groups.values()){
    const chains=new Map();
    for(const row of rows){
      if(!row.id)continue;
      if(!chains.has(row.id))chains.set(row.id,[]);
      chains.get(row.id).push(row);
    }
    for(const chain of chains.values()){
      const unique=new Map();
      for(const r of chain){
        const key=JSON.stringify([r.history,r.values]);
        if(unique.has(key))r.reason='duplicate';
        else unique.set(key,r);
      }
      // Collapse a linear history only. Distinct branches require an explicit choice.
      const candidates=[...unique.values()];
      const latest=candidates.filter(r=>{
        if(candidates.some(other=>{
          if(other.history.length<=r.history.length||!r.history.every((e,i)=>e===other.history[i]))return false;
          // Approval alone cannot change answers. Preserve any mismatch as a conflict.
          if(other.stage===2&&other.history.length===r.history.length+1)
            return other.values.every((value,i)=>value===r.values[i]);
          return true;
        })){
          r.reason='older';return false;
        }
        return true;
      });
      for(const r of latest){
        if(!r.stage)continue;
        if(latest.length>1)r.reason='conflict';
        else r.selected=r.stage===2;
      }
    }
  }
  return {groups:[...groups.values()],invalid};
}

export const eligible=r=>r.stage>0&&(!r.reason||r.reason==='conflict');
export function selectRow(group,row,selected){
  if(!group.rows.includes(row)||!eligible(row))throw Error('selection');
  if(selected)for(const r of group.rows)if(r.id===row.id)r.selected=false;
  row.selected=selected;
}

export function returnWorkbook(group,english=false){
  const rows=group.rows.filter(r=>r.selected);
  if(!rows.length||rows.some(r=>!eligible(r))||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('selection');
  const head=english?['Source file','Status','Version','Last action (UTC)','Form','Response ID']:
    ['来源文件','状态','版本','最后操作时间 UTC','表名','回执编号'];
  const labels=group.labels.map((v,i)=>v+' ['+(i+1)+']');
  return workbookFiles(sheet=>sheet(english?'Responses':'回收汇总',[
    [...head,...labels],
    ...rows.map(r=>[r.name,r.stage===2?(english?'Reviewed':'已复核'):(english?'In review':'待复核'),
      'v'+(r.history.length+1),r.at,group.title,r.id,...r.values])
  ]));
}
