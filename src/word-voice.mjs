import {suggestFields} from './word-dictation.mjs';

// Travel with the HTML copy. Keep a single, bounded recognition session.
// The browser may delegate recognition to its speech service.
export function listenOnce(Engine,lang,preview,done){
  let recognition,finished=false,stopping=false,timer;
  const finish=(error,text='')=>{
    if(finished)return;
    finished=true;
    clearTimeout(timer);
    try{recognition?.abort();}catch{}
    if(error!=='cancel')done(error,text);
  };
  try{
    recognition=new Engine();
    recognition.lang=lang;
    recognition.continuous=false;
    recognition.interimResults=true;
    recognition.onresult=e=>{
      if(finished)return;
      // Mobile engines often revise an interim hypothesis in place.
      const parts=Array.from(e.results);
      const text=parts.map(r=>r[0]?.transcript??'').join(lang==='zh-CN'?'':' ').trim();
      preview(text);
      if(text&&parts.every(r=>r.isFinal))finish('',text);
    };
    recognition.onerror=e=>finish(e.error||'unavailable');
    recognition.onend=()=>finish('no-speech');
    timer=setTimeout(()=>finish('timeout'),30000);
    recognition.start();
  }catch{finish('unavailable');}
  return {
    cancel:()=>finish('cancel'),
    stop:()=>{
      if(finished||stopping)return;
      stopping=true;
      clearTimeout(timer);
      timer=setTimeout(()=>finish('no-speech'),3500);
      try{recognition.stop();}catch{finish('no-speech');}
    }
  };
}

// No microphone access on load. A final transcript is still only a suggestion.
// Only the confirmed cells (never the raw transcript) are passed to the form.
export function voicePanel({data,t,el,btn,apply,check}){
  const site=data.mode==='site';
  const Engine=globalThis.isSecureContext&&(globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition);
  const fields=data.fields;
  const sample=site?t('三号楼二层，临边护栏松了两处，让木工班明天下午五点前修好。',
    'Location Block 3, Issue Loose guardrails, Quantity 2, Assigned to Alex, Deadline Friday'):'';
  const panel=el('section',null,'voice hint');
  const say=el('div',null,'voice-box');
  const status=el('span');
  status.setAttribute('role','status');
  const undo=btn(t('撤销','Undo'),()=>{
    if(!previous)return;
    apply(previous);reset();status.textContent=t('已撤销本次填写。','Changes undone.');
  },'light');
  let previous=null;
  function reset(){previous=null;undo.hidden=true;status.textContent='';}
  reset();
  const notice=t('浏览器或输入法可能联网处理语音，请避开敏感信息。','Your browser or keyboard may process speech online. Avoid sensitive details.');
  const fallback=t('点文字框，再点手机键盘上的麦克风。','Tap the text box, then the microphone on your keyboard.');
  const speech=btn(Engine?t('点一下，开始说','Tap to speak'):t('用键盘语音填表','Use keyboard dictation'),()=>open(Engine?'listen':'type'),'talk');
  speech.setAttribute('aria-haspopup','dialog');
  const actions=el('div',null,'voice-actions');
  if(sample)actions.append(btn(t('用这句话试填','Try this example'),()=>open('sample'),'alt'));
  if(Engine)actions.append(btn(t('用键盘输入','Use keyboard'),()=>open('type'),'alt'));
  if(sample){
    say.append(el('div',t('说说现场有什么问题','Describe the issue on site'),'voice-title'),
      el('p',sample,'voice-quote'));
  }else say.append(el('p',t('说出格子名和内容，一次填好几格。','Say each field name followed by its value.')));
  say.append(speech,actions,el('small',notice));
  const result=el('div',null,'voice-result');result.append(status,undo);
  panel.append(say,result);
  function modal(title){
    const dialog=el('dialog',null,'voice-dialog');
    dialog.setAttribute('aria-label',title);
    const close=btn(t('取消','Cancel'),()=>dialog.close(),'light');
    const top=el('div',null,'v-top');
    top.append(el('strong',title),close);
    dialog.append(top);
    panel.append(dialog);
    dialog.onclose=()=>dialog.remove();
    return dialog;
  }
  function open(mode){
    const dialog=modal(t('口述填表','Dictate fields'));
    const hint=el('p'),text=el('textarea'),preview=el('div');
    hint.setAttribute('role','status');
    text.rows=3;text.maxLength=2000;text.setAttribute('aria-label',t('口述内容','Dictation'));
    text.placeholder=sample||t('例如：借用人张三，数量两台','Example: Borrower Alex, Quantity 2');
    const target=el('select');
    target.setAttribute('aria-label',t('填到哪里','Where to fill'));
    target.add(new Option(t('按内容分到不同格子','Match fields automatically'),''));
    for(const field of fields)target.add(new Option(field.label,field.id));
    const parse=btn(t('看看填在哪','Preview fields'),show,'light');
    const speak=btn(t('重新说','Speak again'),listen,'light');
    const stop=btn(t('说完了','Done speaking'),()=>{
      stop.disabled=true;hint.textContent=t('正在整理…','Finishing…');session?.stop();
    });
    const editing=el('div');
    editing.append(target,parse);
    if(Engine)editing.append(speak);
    dialog.append(hint,text,stop,editing,preview);
    let session;
    const cancel=()=>{session?.cancel();};
    let before='';
    function interrupt(){
      if(!dialog.open||!text.readOnly)return;
      cancel();
      text.value=before||text.value;
      preview.hidden=false;
      editingMode(t('已停止收音，返回后请核对。','Listening stopped. Check the text.'));
    }
    const hidden=()=>{if(document.hidden)interrupt();};
    dialog.addEventListener('cancel',cancel);
    dialog.onclose=()=>{
      cancel();
      document.removeEventListener('visibilitychange',hidden);
      globalThis.removeEventListener('pagehide',interrupt);
      dialog.remove();
    };
    document.addEventListener('visibilitychange',hidden);
    globalThis.addEventListener('pagehide',interrupt);
    function editingMode(message){
      hint.textContent=message;
      text.readOnly=false;editing.hidden=false;stop.hidden=true;
    }
    function listen(){
      cancel();
      before=text.value;
      preview.hidden=true;
      text.value='';text.readOnly=true;editing.hidden=true;stop.hidden=false;stop.disabled=false;
      hint.textContent=t('正在听，说完稍停一下…','Listening. Pause when finished…');
      session=listenOnce(Engine,data.en?'en-US':'zh-CN',v=>{text.value=v;},(error,value)=>{
        if(!dialog.open)return;
        preview.hidden=false;
        if(error){
          text.value=before||text.value;
          const denied=['not-allowed','service-not-allowed','audio-capture'].includes(error);
          editingMode((denied?t('麦克风不可用。','Microphone unavailable. '):
            t('没听清或语音服务不可用。','Speech was unclear or unavailable. '))+fallback);
          return;
        }
        text.value=value;editingMode('');show();
      });
    }
    function clear(){preview.replaceChildren();hint.textContent=t('改好后点「看看填在哪」。','Preview again after editing.');}
    text.oninput=target.onchange=clear;
    function show(){
      preview.replaceChildren();
      const value=text.value.trim();
      if(!value||value.length>2000){
        hint.textContent=t('请说一小段话。','Enter a short phrase.');return;
      }
      const proposals=target.value?[{id:target.value,value}]:suggestFields(value,fields);
      if(!proposals.length){
        hint.textContent=t('没分清要填哪里。可以选一个格子，填入整段话。','No clear match. Choose one field for the whole phrase.');return;
      }
      hint.textContent=t('核对后再写入。已有内容默认保留。','Check before applying. Existing values are kept by default.');
      const rows=[];
      const write=btn('',()=>{
        const changes=chosen();
        if(!changes.length)return;
        const before=changes.map(({field})=>({field,value:field.value}));
        apply(changes);
        previous=before;undo.hidden=false;
        status.textContent=t('已填 '+changes.length+' 格，请核对。',changes.length+' fields filled. Please check.');
        dialog.close();
        result.scrollIntoView({block:'center'});
      },'v-write');
      const chosen=()=>rows.filter(r=>r.box.checked&&r.edit.value.trim()).map(r=>({field:r.field,value:r.edit.value.trim()}));
      function count(){
        const n=chosen().length;
        write.disabled=!n;
        write.textContent=t('确认填入 '+n+' 格','Apply ('+n+')');
      }
      for(const item of proposals){
        const field=fields.find(f=>f.id===item.id);
        if(!field)continue;
        const row=el('div',null,'v-row'),label=el('label'),box=el('input');
        const edit=el(item.value.length>16||item.value.includes('\n')?'textarea':'input');
        box.type='checkbox';box.checked=!field.value.trim();box.onchange=count;
        label.append(box,field.label);
        row.append(label);
        if(field.value.trim())row.append(el('small',t('保留原值，勾选才替换：','Check to replace: ')+field.value));
        if(edit.tagName==='INPUT')edit.type='text';
        edit.value=item.value;
        edit.setAttribute('aria-label',t('建议填写 ','Suggested ')+field.label);
        edit.oninput=()=>{box.checked=true;count();};
        row.append(edit);preview.append(row);rows.push({field,box,edit});
      }
      count();preview.append(write);
    }
    editingMode(fallback);
    dialog.showModal();
    if(mode==='listen')listen();
    else if(mode==='sample'){text.value=sample;show();}
    else text.focus();
  }
  const message=btn(t('生成整改消息','Prepare a message'),()=>{
    if(!check())return;
    const dialog=modal(t('发给同事前先核对','Check before sending'));
    const body=el('textarea'),info=el('p',t('请核对姓名、数量和期限。只复制，不会自动发送。','Check names, counts and dates. Nothing is sent automatically.'));
    body.rows=8;body.setAttribute('aria-label',t('整改消息','Message'));
    body.value=[data.title,...fields.filter(f=>f.value.trim()).map(f=>f.label+(data.en?': ':'：')+f.value.trim()+
      (f.label==='数量'?' 处':'')),
      t('处理后请回复现场照片。','Please reply with a photo after fixing it.')].join('\n');
    const copy=btn(t('复制消息','Copy message'),async()=>{
      try{await navigator.clipboard.writeText(body.value);info.textContent=t('已复制，可以粘贴到工作群了。','Copied. Paste it in your group chat.');}
      catch{body.focus();body.select();info.textContent=t('请长按文字并选择复制。','Select the text and copy it.');}
    });
    dialog.append(info,body,copy);
    dialog.showModal();
  },'v-message');
  return {panel,message,reset};
}
