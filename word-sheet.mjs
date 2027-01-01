import {suggestFields} from './word-dictation.mjs';
import {listenOnce,voicePanel} from './word-voice.mjs';

// Kept self-contained for downloaded copies and the return-file reader.
export function cellIssue(f){
  const value=f.value.trim();
  if(!value)return f.required?'missing':'';
  if(f.kind==='number'&&!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value))return 'number';
  if(f.kind==='integer'&&!/^[1-9]\d*$/.test(value))return 'integer';
  if(f.kind==='date'){
    const date=new Date(value+'T00:00:00Z');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith('0000')||
       !Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)return 'date';
  }
  return '';
}

// This renderer travels with the exported file. Keep it independent of imports and network services.
export function sheet(root,data,author=false){
  const en=data.en;
  const t=(zh,english)=>en?english:zh;
  const el=(tag,text,cls)=>{
    const n=document.createElement(tag);
    if(text!=null)n.textContent=text;
    if(cls)n.className=cls;
    return n;
  };
  const btn=(text,action,cls)=>{
    const b=el('button',text,cls);
    b.onclick=action;
    return b;
  };
  const style=el('style',`
  .sheet{background:white;color:#183e35;border-radius:22px;padding:clamp(14px,3vw,36px);overflow-wrap:anywhere;font:16px/1.55 system-ui,sans-serif}
  .sheet h2{line-height:1.25;margin:.6em 0}.sheet small{color:#48665f;font-size:14px;letter-spacing:normal}
  .sheet .wrap{overflow:auto}.sheet table{border-collapse:collapse;width:100%;margin:12px 0}
  .sheet td{border:1px solid #bacdc6;padding:8px;vertical-align:middle}
  .sheet p{white-space:pre-wrap;max-width:none;margin:7px 0}.sheet p:empty{margin:0}
  .sheet textarea{font:inherit;color:inherit;width:100%;box-sizing:border-box;border:1px solid #8dbdad;background:#f0faf5;min-width:116px;border-radius:7px;padding:6px;resize:vertical}
  .sheet button{font:inherit;background:#155648;color:white;border:none;cursor:pointer;padding:10px 16px;border-radius:30px;margin:6px 6px 6px 0}
  .sheet button.light{color:#174e43;background:#e6f1eb}.sheet .print{display:none}.sheet .stage{display:inline-block;background:#edfc98;border-radius:20px;padding:4px 14px}
  .sheet .grid{table-layout:fixed;min-width:var(--sheet-width)}
  .sheet .flag select{width:100%;min-width:0;font:inherit;padding:3px}
  .sheet .grid textarea{min-width:0}
  .sheet .spacer{border:none}
  .sheet .strong{font-weight:700}
  .sheet .filled{background:#f6f8f6}
  .sheet .checks{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin:12px 0}
  .sheet .checks button{font-size:14px;padding:7px 14px;margin:0}
  .sheet .checks strong,.sheet .flag{color:#11634e;font-size:14px}
  .sheet .flag{display:block;padding:3px 0;line-height:1.45}
  .sheet label.flag{cursor:pointer;background:#e6f1eb;border-radius:8px;padding:7px;margin-bottom:6px}
  .sheet .flag input{accent-color:#155648;vertical-align:middle;margin-right:6px}
  .sheet textarea[aria-invalid=true]{border:2px solid #b23312;background:#fff5ed}
  .sheet .problem{color:#a63418;font-size:14px;font-weight:600}
  .sheet .returned{border-left:4px solid #bf6a22;background:#fff5e9;padding:10px}
  @media screen and (max-width:620px){
    .sheet .pairs,.sheet .pairs>tbody{display:block;min-width:0}
    .sheet .pairs colgroup{display:none}
    .sheet .pairs>tbody>tr{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr)}
    .sheet .pairs>tbody>tr>td{min-width:0;display:grid;align-content:center;border-width:0 1px 1px 0}
    .sheet .pairs>tbody>tr>td:nth-child(odd){background:#f3f8f4;border-left-width:1px}
    .sheet .pairs>tbody>tr:first-child>td:nth-child(-n+2){border-top-width:1px}
    .sheet .pairs textarea{min-width:0}
  }
  .sheet .voice-box{border-radius:21px;padding:16px;background:#143f37;color:#fff;margin-top:10px}
  .sheet .voice-box p{margin:0 0 12px;max-width:none}
  .sheet .voice-title{font-size:clamp(20px,5vw,26px);font-weight:700;margin:0 0 8px}
  .sheet .voice-quote{color:#dcefe4}
  .sheet .voice-box small{color:#c8ded3;display:block;font-size:13px}
  .sheet .talk{display:flex;justify-content:center;align-items:center;gap:13px;color:#143f37;width:100%;background:#e5fa89;min-height:62px;font-weight:700;font-size:19px}
  .sheet .talk:before{content:'';display:block;width:4px;height:26px;background:currentColor;border-radius:8px;box-shadow:-7px 0 0 -0.7px,7px 0 0 -0.7px;transform:scaleY(.82)}
  .sheet .voice-actions,.sheet .voice-result,.sheet .v-top{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
  .sheet .voice-actions .alt{background:transparent;text-decoration:underline;text-underline-offset:5px;font-size:15px;padding:8px 2px;min-height:44px;margin:0}
  .sheet .voice-dialog{box-sizing:border-box;color:#153e35;width:min(94%,520px);max-height:91vh;max-height:91dvh;padding:16px;border:0;border-radius:20px;overflow:auto;overscroll-behavior:contain}
  .sheet .voice-dialog::backdrop{background:#001b16a1}
  .sheet .voice-dialog select,.sheet .v-row input[type=text]{background:white;color:inherit;box-sizing:border-box;border:1px solid #a0beb6;border-radius:10px;font:inherit;width:100%;min-height:44px;padding:8px;margin:0}
  .sheet .v-row{display:grid;grid-template-columns:minmax(90px,33%) minmax(0,1fr);gap:5px;align-items:center;margin:9px 0}
  .sheet .v-row>small{grid-column:1/-1;grid-row:2}
  .sheet .v-row label{display:flex;align-items:center;gap:6px;min-height:44px;font-weight:600;cursor:pointer}
  .sheet .v-row small{display:block;color:#863e14}
  .sheet .v-row input[type=checkbox]{accent-color:#155648;width:22px;height:22px}
  .sheet .voice-dialog .v-write,.sheet .v-message{width:100%;font-weight:700;font-size:18px;min-height:52px;margin-top:15px}
  .sheet .v-write{position:sticky;bottom:0;box-shadow:0 0 0 4px white}
  .sheet .v-write:disabled{background:#738781;cursor:default;opacity:1}
  .sheet .v-top{font-size:19px}
  .sheet .v-top button{font-size:16px}
  .sheet .voice-dialog textarea{min-height:75px}
  .sheet .v-row input,.sheet .v-row textarea{scroll-margin-bottom:76px}
  .sheet .voice-dialog .v-row textarea{min-width:0}
  .sheet .voice-actions:empty{height:6px}
  .sheet .voice-dialog [hidden]{display:none!important}
  .sheet .voice-result{font-weight:600}
  .sheet .voice-toggle summary{color:#155648;font-weight:600;cursor:pointer;margin:8px 0;padding:12px 14px;background:#e6f1eb;border-radius:15px}
  @media screen{
    .sheet.site h2{font-size:19px;margin:3px 0 10px}
    .sheet.site .stage{float:right}
    .sheet.site .checks{display:none}
    .sheet.site td{padding:6px;border-width:0 0 1px}
    .sheet.site td:first-child{font-weight:600}
    .sheet.site table{margin:0}
    .sheet.site textarea{min-height:46px}
    .sheet.site .flag{font-size:13px}
  }
  @media print{body{background:white;margin:0}header,footer,#drop,#status,#picker,.sheet textarea,.sheet button,.sheet .hint{display:none!important}
  .sheet .wrap{overflow:visible}.sheet .grid{min-width:0}.sheet .print{display:block}.sheet{padding:0;font-size:10pt}.sheet tr{break-inside:avoid}.sheet table{table-layout:fixed}main{width:100%}}`);
  const site=data.mode==='site';
  root.className=site?'sheet site':'sheet';
  const stages=[t('填写中','Draft'),t('待复核','In review'),t('已复核','Reviewed')];
  const fields=new Map(data.fields.map(f=>[f.id,f]));
  let required=data.fields.filter(f=>f.required);
  const types={text:t('文本','Text'),number:t('数字','Number'),integer:t('正整数','Positive integer'),date:t('日期','Date')};
  const errors={missing:t('请补填','Please complete this field'),number:t('请填数字，例如 3.5','Enter a number, e.g. 3.5'),
    integer:t('请填正整数，例如 12','Enter a positive integer, e.g. 12'),date:t('请填有效日期，例如 2026-03-15','Use a valid date, e.g. 2026-03-15')};
  const inputs=new Map();
  let voice;
  function applyVoice(changes){
    for(const {field,value} of changes){
      const {input}=inputs.get(field);
      input.value=value;input.oninput();
    }
    check();
  }
  let configuring=false,checked=false;
  const summary=el('strong'),jump=btn('',()=>check(true),'light');
  summary.setAttribute('role','status');
  function check(focus=false){
    if(focus)checked=true;
    const missing=data.fields.filter(f=>cellIssue(f));
    const blanks=required.filter(f=>!f.value.trim()).length;
    const wrong=missing.length-blanks;
    summary.textContent=t('必填已完成 ','Required fields completed ')+(required.length-blanks)+' / '+required.length+(wrong?t(' · 格式错误 ',' · Invalid format ')+wrong:'');
    jump.hidden=!missing.length;
    jump.textContent=(wrong?t('定位问题','Find issue'):t('定位漏填项','Find missing field'))+' ('+missing.length+')';
    if(checked){
      for(const f of data.fields){
        if(!f.required&&!f.kind)continue;
        const {input,error}=inputs.get(f);
        const issue=cellIssue(f),invalid=!!issue;
        error.textContent=errors[issue]||'';
        input.setAttribute('aria-invalid',String(invalid));
        error.hidden=!invalid;
      }
    }
    if(focus&&missing.length){
      const {input}=inputs.get(missing[0]);
      input.focus({preventScroll:true});
      input.scrollIntoView({block:'center',inline:'center'});
    }
    return missing.length===0;
  }
  function renderBlocks(parent,blocks){
    for(const block of blocks){
      if(block.type==='paragraph'){
        const p=el('p',block.text);
        if(['center','right'].includes(block.align))p.style.textAlign=block.align;
        if(block.bold)p.className='strong';
        parent.append(p);
        continue;
      }
      // Stack only unambiguous label / value pairs. Keep grids and merged cells intact.
      const pairs=block.rows.every(row=>row.length>=4&&row.length%2===0&&row.every((cell,i)=>
        cell.colspan===1&&cell.rowspan===1&&!cell.blocks.some(b=>b.type==='table')&&
        (i%2?fields.has(cell.id):cell.text.trim()&&!fields.has(cell.id))));
      const table=el('table',null,pairs?'pairs':'');
      // Word grid units are twips. Preserve fine subdivisions used by merged cells.
      const grid=block.grid??[];
      if(grid.length&&grid.every(v=>Number.isFinite(v)&&v>0)){
        const total=grid.reduce((sum,v)=>sum+v,0);
        const cols=el('colgroup');
        for(const width of grid){
          const col=el('col');col.style.width=width/total*100+'%';cols.append(col);
        }
        table.append(cols);
        table.className=pairs?'grid pairs':'grid';
        table.style.setProperty('--sheet-width',Math.min(2200,Math.round(total/15))+'px');
      }
      for(const row of block.rows){
        const tr=table.insertRow();
        for(const cell of row){
          const td=tr.insertCell();
          if(cell.spacer)td.className='spacer';
          td.colSpan=cell.colspan;td.rowSpan=cell.rowspan;
          renderBlocks(td,cell.blocks);
          const f=fields.get(cell.id);
          if(!f)continue;
          const printed=el('p',f.value,'print');
          const input=el('textarea');
          input.rows=1;input.placeholder=site?(f.required?t('必填','Required'):t('可留空','Optional')):f.label;input.setAttribute('aria-label',f.label);
          input.value=f.value;input.readOnly=data.stage!==0;
          if(configuring){
            const label=el('label',null,'flag hint');
            const box=el('input');
            box.type='checkbox';box.checked=!!f.required;
            box.setAttribute('aria-label',t('必填 ','Required ')+f.label);
            box.onchange=()=>{
              f.required=box.checked;
              required=data.fields.filter(field=>field.required);
              input.required=f.required;
              markDirty();check();
            };
            label.append(box,t('必填','Required'));td.append(label);
            const format=el('select'),holder=el('div',null,'flag hint');
            format.setAttribute('aria-label',t('格式 ','Format ')+f.label);
            for(const [key,name] of Object.entries(types))format.add(new Option(name,key));
            format.value=f.kind||'text';
            format.onchange=()=>{
              if(format.value==='text')delete f.kind;
              else f.kind=format.value;
              markDirty();check();
            };
            holder.append(format);td.append(holder);
          }else if(f.required&&!site){
            td.append(el('strong',t('* 必填','* Required'),'flag hint'));
          }
          if(!configuring&&f.kind&&!site)td.append(el('small',f.kind==='date'?' YYYY-MM-DD':' '+types[f.kind],'flag hint'));
          if(f.kind==='integer')input.inputMode='numeric';
          input.required=!!f.required;
          const error=el('span',t('请补填','Please complete this field'),'problem hint');
          error.hidden=true;
          if(f.required||f.kind){
            error.id='missing-'+f.id;
            input.setAttribute('aria-describedby',error.id);
          }
          inputs.set(f,{input,error});
          // Keep multi-line answers legible after a copy is reopened for review.
          const resize=()=>{
            input.style.height='auto';
            if(input.scrollHeight)input.style.height=Math.min(400,input.scrollHeight+4)+'px';
          };
          input.oninput=()=>{voice?.reset();printed.textContent=f.value=input.value;resize();markDirty();if(f.required||f.kind)check();};
          if(input.readOnly)input.className='filled';
          if(input.value&&typeof requestAnimationFrame==='function')requestAnimationFrame(resize);
          td.append(input,printed,error);
        }
      }
      parent.append(table);
    }
  }
  function markDirty(){
    info.textContent='';
    window.onbeforeunload=e=>{e.preventDefault();e.returnValue=true;};
  }
  function download(){
    const copy={...data,note:note.value};
    const link=el('a');
    const url=URL.createObjectURL(new Blob([offlineFile(copy,sheet)],{type:'text/html;charset=utf-8'}));
    link.href=url;
    link.download=(data.title.replace(/[\\/:*?"<>|]/g,'_').slice(0,70)||'Form')+'-'+stages[data.stage]+'-v'+(data.events.length+1)+'.html';
    link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
    window.onbeforeunload=null;
    info.textContent=t('请检查下载目录，把新文件发给下一位。旧文件没有改变。','Check Downloads. Send the new file to the next person. The original stays unchanged.');
  }
  const note=el('textarea'),info=el('p',null,'hint');
  info.setAttribute('role','status');
  function move(stage){
    if(stage===1&&!check(true))return;
    if(stage===1&&!data.fields.some(f=>f.value.trim())){
      info.textContent=t('请先填写至少一格。','Fill at least one field first.');return;
    }
    if(stage===0&&!note.value.trim()){note.focus();info.textContent=t('请写明退回原因。','Explain what needs changing.');return;}
    if(stage===1&&!data.events.length&&globalThis.crypto?.randomUUID)data.responseId=globalThis.crypto.randomUUID();
    data.events.push([new Date().toISOString(),stages[data.stage]+' → '+stages[stage],note.value]);
    note.value='';data.note='';data.stage=stage;draw();markDirty();
    info.textContent=t('状态已变更，请下载新副本。','Stage updated. Download a new copy.');
  }
  function draw(){
    inputs.clear();checked=false;voice=null;
    const wrap=el('div',null,'wrap');
    root.replaceChildren(style,el('span',stages[data.stage],'stage'),el('h2',data.title),
      el('small',site&&data.stage===0?'':t('文件副本 · 手动传递 · 无身份验证或电子签章','Local copy · Manual handoff · No verified identity or e-signature')),wrap);
    if(data.stage===0){
      const checks=el('div',null,'checks hint');
      if(author&&!data.events.length){
        const toggle=btn(configuring?t('完成设置','Done setting fields'):t('设置必填项','Set required fields'),()=>{
          configuring=!configuring;draw();
        },configuring?'':'light');
        checks.append(toggle);
      }
      if(!configuring&&typeof HTMLDialogElement!=='undefined'){
        voice=voicePanel({data,t,el,btn,apply:applyVoice,check:()=>check(true)});
        if(site)root.insertBefore(voice.panel,wrap);
        else{
          const toggle=el('details',null,'voice-toggle hint');
          toggle.append(el('summary',t('说句话填表','Fill by voice')),voice.panel);
          root.insertBefore(toggle,wrap);
        }
      }
      const rules=required.length||data.fields.some(f=>f.kind);
      if(configuring||rules)checks.append(summary);
      if(!configuring&&rules)checks.append(jump);
      if(checks.childElementCount)root.insertBefore(checks,wrap);
      if(configuring)root.insertBefore(el('p',t('勾选必填格，或给某格指定格式。选填格留空也能提交。编号、电话请保留文本格式。','Mark required cells or choose a format. Optional cells can stay blank. Keep IDs and phone numbers as text.'),'hint'),wrap);
      if(data.events.length)root.insertBefore(el('p',t('退回原因 · ','Returned for changes · ')+data.events.at(-1)[2],'returned hint'),wrap);
    }
    const first=data.blocks[0];
    renderBlocks(wrap,first?.type==='paragraph'&&first.text.trim()===data.title?data.blocks.slice(1):data.blocks);
    if(data.stage===0)check();
    if(site&&voice)root.append(voice.message);
    if(data.stage!==2){
      note.rows=2;note.placeholder=t('备注或退回原因','Note or reason for return');
      note.setAttribute('aria-label',note.placeholder);note.value=data.note||'';const printedNote=el('p',note.value,'print');
      note.oninput=()=>{printedNote.textContent=note.value;markDirty();};root.append(note,printedNote);
    }
    root.append(btn(t('下载网页副本','Download HTML'),download));
    if(configuring)root.append(btn(t('完成设置','Done setting fields'),()=>{configuring=false;draw();},'light'));
    if(data.stage===0&&!configuring)root.append(btn(t('提交复核','Submit for review'),()=>move(1),'light'));
    if(data.stage===1)root.append(btn(t('通过','Approve'),()=>move(2),'light'),btn(t('退回修改','Return'),()=>move(0),'light'));
    root.append(btn(t('打印 / PDF','Print / PDF'),()=>window.print(),'light'),info,
      el('p',t('每次修改后下载新副本再传递。文件包含表内文字和记录，未加密。请用浏览器打开，仅接收可信来源的 HTML。','Download a fresh copy after edits. Content and history are unencrypted. Open trusted HTML files in a browser.'),'hint'));
    for(const event of [...data.events].reverse())root.append(el('p',event.filter(Boolean).join(' · ')));
  }
  draw();
}

export function offlineFile(data,renderer=sheet){
  // Only JSON crosses into the script. Never interpolate Word text into markup.
  const json=JSON.stringify(data).replaceAll('<','\\u003c');
  return '<!doctype html><html lang="'+(data.en?'en':'zh-CN')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FlowLens · Offline form</title><body style="max-width:1050px;margin:20px auto"><main></main><script>\n'+
    suggestFields.toString()+'\n'+listenOnce.toString()+'\n'+voicePanel.toString()+'\n'+cellIssue.toString()+'\n'+offlineFile.toString()+'\n'+renderer.toString()+'\nsheet(document.querySelector("main"),'+json+');<\/script></body></html>';
}
