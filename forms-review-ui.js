import {reviewBrief,storeMeeting} from './forms-review.mjs';

export function openMeeting(t,workspace,commit,english=false,translate=x=>x){
  const tr=(zh,en)=>english?en:zh;
  const build=(tag,text)=>{
    const n=document.createElement(tag);
    if(text)n.textContent=text;
    return n;
  };
  const brief=reviewBrief(t,english,translate);
  const dialog=build('dialog');dialog.className='forms-dialog meeting-dialog';
  const saved=workspace.meetingNotes?.find(x=>x.templateId===t.id);
  const notes=build('textarea');
  notes.rows=6;notes.maxLength=12000;notes.value=saved?.text??'';
  notes.placeholder=tr('例：问题 1｜缺件时由收货人登记，采购负责人跟进。周五前核对一张缺件单。',
    'Example: Q1 · Receiver logs missing items. Buyer follows up. Check one partial delivery by Friday.');
  const label=build('label',tr('会议记录 · 结论、负责人、期限和验收依据','Meeting notes · Decisions, owners, dates and evidence'));
  label.append(notes);
  const status=build('p');status.setAttribute('role','status');
  const close=build('button',tr('关闭','Close'));
  const download=build('button',tr('下载评审稿','Download review'));
  const save=build('button',tr('保存会议记录','Save meeting notes'));save.className='primary';
  let baseline=notes.value;
  const stale=saved&&saved.version!==t.version;
  const warning=stale?tr('记录来自旧版 v','Notes are from v')+saved.version+tr('，请逐项重新核对。',' — recheck before reuse.'):'';
  const guard=()=>notes.value===baseline||confirm(tr('放弃未保存的会议记录？','Discard unsaved meeting notes?'));
  const unload=e=>{if(notes.value!==baseline){e.preventDefault();e.returnValue='';}};
  window.addEventListener('beforeunload',unload);
  close.onclick=()=>{if(guard())dialog.close();};
  dialog.oncancel=e=>{if(save.disabled||!guard())e.preventDefault();};
  dialog.onclose=()=>{window.removeEventListener('beforeunload',unload);dialog.remove();};
  download.onclick=()=>{
    const a=build('a');
    const data=[brief.text,'',tr('四、会议记录','4. Meeting notes'),warning,notes.value||tr('尚未记录','No notes yet')];
    a.href=URL.createObjectURL(new Blob(['\uFEFF'+data.join('\n')],{type:'text/plain;charset=utf-8'}));
    a.download='FlowLens-review-v'+t.version+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  };
  save.onclick=async()=>{
    save.disabled=close.disabled=notes.readOnly=true;
    try{
      await commit(w=>storeMeeting(w,t,notes.value));
      baseline=notes.value;status.textContent=tr('会议记录已保存到当前浏览器。','Notes saved in this browser.');
    }catch{
      status.textContent=tr('未保存，请先下载草稿，再刷新核对当前版本。','Save failed. Download the draft before reloading.');
    }finally{save.disabled=close.disabled=notes.readOnly=false;}
  };
  const top=build('div');top.className='dialog-head';
  top.append(build('h2',tr('开评审会','Workflow review')),close);
  dialog.append(top,build('pre',brief.text));
  if(warning)dialog.append(build('strong',warning));
  dialog.append(label,status,save,download);
  document.body.append(dialog);dialog.showModal();dialog.scrollTop=0;
}
