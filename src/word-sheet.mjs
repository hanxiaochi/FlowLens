// This renderer travels with the exported file. Keep it independent of imports and network services.
export function sheet(root,data){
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
  @media print{body{background:white;margin:0}header,footer,#drop,#status,#picker,.sheet textarea,.sheet button,.sheet .hint{display:none!important}
  .sheet .wrap{overflow:visible}.sheet .print{display:block}.sheet{padding:0;font-size:10pt}.sheet tr{break-inside:avoid}.sheet table{table-layout:fixed}main{width:100%}}`);
  root.className='sheet';
  const stages=[t('填写中','Draft'),t('待复核','In review'),t('已复核','Reviewed')];
  const fields=new Map(data.fields.map(f=>[f.id,f]));
  function renderBlocks(parent,blocks){
    for(const block of blocks){
      if(block.type==='paragraph'){
        const p=el('p',block.text);
        if(['center','right'].includes(block.align))p.style.textAlign=block.align;
        parent.append(p);
        continue;
      }
      const table=el('table');
      for(const row of block.rows){
        const tr=table.insertRow();
        for(const cell of row){
          const td=tr.insertCell();
          td.colSpan=cell.colspan;td.rowSpan=cell.rowspan;
          renderBlocks(td,cell.blocks);
          const f=fields.get(cell.id);
          if(!f)continue;
          const printed=el('p',f.value,'print');
          const input=el('textarea');
          input.rows=1;input.placeholder=f.label;input.setAttribute('aria-label',f.label);
          input.value=f.value;input.readOnly=data.stage!==0;
          input.oninput=()=>{printed.textContent=f.value=input.value;markDirty();};
          td.append(input,printed);
        }
      }
      parent.append(table);
    }
  }
  function markDirty(){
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
    if(stage===1&&!data.fields.some(f=>f.value.trim())){
      info.textContent=t('请先填写至少一格。','Fill at least one field first.');return;
    }
    if(stage===0&&!note.value.trim()){note.focus();info.textContent=t('请写明退回原因。','Explain what needs changing.');return;}
    data.events.push([new Date().toISOString(),stages[data.stage]+' → '+stages[stage],note.value]);
    note.value='';data.note='';data.stage=stage;draw();markDirty();
    info.textContent=t('状态已变更，请下载新副本。','Stage updated. Download a new copy.');
  }
  function draw(){
    const wrap=el('div',null,'wrap');
    root.replaceChildren(style,el('span',stages[data.stage],'stage'),el('h2',data.title),
      el('small',t('文件副本 · 手动传递 · 无身份验证或电子签章','Local copy · Manual handoff · No verified identity or e-signature')),wrap);
    const first=data.blocks[0];
    renderBlocks(wrap,first?.type==='paragraph'&&first.text.trim()===data.title?data.blocks.slice(1):data.blocks);
    if(data.stage!==2){
      note.rows=2;note.placeholder=t('备注或退回原因','Note or reason for return');
      note.setAttribute('aria-label',note.placeholder);note.value=data.note||'';const printedNote=el('p',note.value,'print');
      note.oninput=()=>{printedNote.textContent=note.value;markDirty();};root.append(note,printedNote);
    }
    root.append(btn(t('下载网页副本','Download HTML'),download));
    if(data.stage===0)root.append(btn(t('提交复核','Submit for review'),()=>move(1),'light'));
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
    offlineFile.toString()+'\n'+renderer.toString()+'\nsheet(document.querySelector("main"),'+json+');<\/script></body></html>';
}
