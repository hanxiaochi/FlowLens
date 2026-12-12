import {transferHistory,linkCandidates,inspectLink,linkDraft,linkReport,templateName} from './apps-links.mjs';

export function openLinkReview({app,templates,modal,element,choice,button,field,mutate,download,say}){
  const dialog=modal('跨表评审');
  dialog.classList.add('links-dialog');
  if(templates.length<2){
    dialog.append(element('p','当前应用至少需要两张表。请先导入 Word，或创建包含多张表的应用。'));
    return;
  }
  const byId=new Map(templates.map(t=>[t.id,t]));
  const candidates=linkCandidates(templates,app);
  const pairs=[...candidates,...app.relations.map(r=>({...r,reason:'已配置 · '+r.label,directed:true}))];
  const options=templates.map(t=>[t.id,templateName(t)]);
  const from=choice(options,templates[0].id),to=choice(options,templates[1].id);
  const picker=choice([['','手动选两张表'],...pairs.map((p,i)=>[String(i),
    (p.id?'已配置':p.directed?'表名线索':'待辨别')+' · '+templateName(byId.get(p.from))+(p.directed?' → ':' ↔ ')+templateName(byId.get(p.to))])],pairs.length?'0':'');
  const panel=element('section',undefined,'links-panel');
  const pairControls=element('div',undefined,'links-direction');
  const flip=button('交换方向',()=>{
    if(!allowChange())return;
    [from.value,to.value]=[to.value,from.value];draw();
  });
  pairControls.append(field('上游单据',from),flip,field('下游单据',to));
  const counter=element('p',templates.length+' 张表 · '+app.relations.length+' 条已配置 · '+candidates.length+' 对线索');
  dialog.append(counter,field('选择关系或线索',picker),pairControls,panel);
  let previous,dirty=false;
  const allowChange=()=>!dirty||confirm('切换会放弃当前勾选和笔记。需要保留时请先下载评审稿。继续吗？');
  const close=dialog.querySelector('button');
  const heading=element('div',undefined,'links-title');
  heading.append(dialog.querySelector('h2'),close);
  dialog.prepend(heading);
  close.onclick=()=>{if(allowChange())dialog.close();};
  let saving=false;
  dialog.oncancel=e=>{if(saving||!allowChange())e.preventDefault();};
  const unload=e=>{if(dirty){e.preventDefault();e.returnValue='';}};
  window.addEventListener('beforeunload',unload);
  dialog.addEventListener('close',()=>window.removeEventListener('beforeunload',unload));
  const selectPair=()=>{
    if(picker.value!==''){
      const pair=pairs[Number(picker.value)];
      from.value=pair.from;to.value=pair.to;
    }
    draw();
  };
  for(const c of [picker,from,to])c.onchange=()=>{
    if(!allowChange()){[picker.value,from.value,to.value]=previous;return;}
    if(c===picker&&picker.value===''){previous[0]='';from.focus();return;}
    if(c===picker)selectPair();else draw();
  };
  function draw(){
    dirty=false;panel.replaceChildren();
    const a=byId.get(from.value),b=byId.get(to.value);
    const index=pairs.findIndex(p=>p.from===a.id&&p.to===b.id);
    picker.value=index<0?'':String(index);
    previous=[picker.value,from.value,to.value];
    if(a===b){panel.append(element('p','请选择两张不同的表。'));return;}
    const {existing,rows,alerts,blocked}=inspectLink(app,a,b);
    const reason=pairs[index]?.reason??'人工选择 · 请核对发起顺序和依据';
    const evidence=element('div',undefined,'links-evidence');
    evidence.append(element('strong',reason),element('p',
      (a.workflow.at(-1)?.role||'上游经办人')+' 完成「'+a.title+'」 → '+(b.submitterRole||'填报人')+' 发起「'+b.title+'」'));
    panel.append(evidence);
    for(const alert of alerts)panel.append(element('p',alert,'links-alert'));
    const label=element('input');label.maxLength=200;
    label.value=existing?.label??('发起'+b.title).slice(0,200);
    label.readOnly=!!existing||blocked;
    panel.append(field('操作名称',label),element('h3','字段怎么带过去？'));
    const selected=new Set();
    const list=element('div',undefined,'links-fields');
    const state=element('p');
    const check=element('input');check.type='checkbox';
    const ul=element('ul');
    const prompts=()=>{
      const {issues}=inspectLink(app,a,b,selected);
      ul.replaceChildren(...issues.map(issue=>element('li',issue)));
    };
    const refresh=()=>{
      prompts();
      dirty=true;check.checked=false;
      state.textContent='草案 · 拟带入 '+selected.size+' 项。未勾选的字段不会从上游复制。';
    };
    label.oninput=()=>{dirty=true;check.checked=false;};
    for(const r of rows){
      const row=element('div');
      const caption=r.from.label+' → '+r.to.label;
      if(r.canChoose&&!existing&&!blocked){
        const c=element('input');c.type='checkbox';
        c.onchange=()=>{if(c.checked)selected.add(r.to.id);else selected.delete(r.to.id);refresh();};
        row.append(field(caption,c));
      }else row.append(element('strong',caption));
      row.append(element('p',r.reason));list.append(row);
    }
    if(!rows.length)list.append(element('p','没有同名字段。可先核对业务关系，再到「配置关联与资料带入」指定异名字段。'));
    panel.append(list);
    if(blocked)panel.append(element('p','此方向将形成循环，请交换方向或另选单据。'));
    else if(!existing){refresh();dirty=false;panel.append(state);}
    else panel.append(element('p','此处只读。调整已有关系请使用「配置关联与资料带入」。'));
    panel.append(element('h3','待确认的问题'));
    prompts();
    const notes=element('textarea');notes.rows=3;notes.maxLength=12000;
    notes.placeholder='例如：回复单的主送单位由现场重新选择。';
    notes.oninput=()=>{dirty=true;};
    panel.append(ul,field('讨论笔记（仅随评审稿下载，不写入应用）',notes));
    const exportButton=button('下载跨表评审稿',()=>download('FlowLens-跨表评审.txt',
      linkReport(app,a,b,reason,label.value,selected,notes.value),'text/plain;charset=utf-8'));
    panel.append(exportButton);
    if(existing||blocked)return;
    const message=element('p');message.setAttribute('role','status');
    const ack=field('确认这两张表有先后顺序，并已核对字段和笔记',check);
    const routeNotice=element('p','保存后仅新增这一条关系。历史单据及来源快照不变。');
    const save=button('保存这条关系',async()=>{
      message.textContent='';
      if(!check.checked){message.textContent='请先核对上游、下游和带入项，并勾选确认。';return;}
      if(notes.value.trim()&&!confirm('保存关系不会保存讨论笔记。已下载或不需要保留笔记，继续保存吗？'))return;
      try{
        const relation=linkDraft(app,a,b,label.value,selected,crypto.randomUUID());
        saving=true;dialog.inert=true;
        await mutate(w=>{w.applications.find(x=>x.id===app.id).relations.push(relation);});
        dirty=false;dialog.close();say('已保存「'+relation.label+'」，仅影响后续发起的单据。');
      }catch(error){message.textContent=error.message;}
      finally{dialog.inert=false;saving=false;}
    },'primary');
    panel.append(routeNotice,ack,message,save);
  }
  selectPair();
}

export function transferPanel(record,cases,node,translate=x=>x,english=false){
  const tr=(zh,en)=>english?en:zh;
  const rows=transferHistory(record,cases,translate,english);
  const panel=node('details',undefined,'transfer-panel');
  const changed=rows.filter(r=>r.state==='changed').length;
  const summary=tr('查看自动带入的来源','Where did these values come from?');
  panel.append(node('summary',changed?summary+tr(' · 已改动 ',' · Changed ')+changed:summary));
  panel.append(node('p',tr('只对比已保存的内容。','Compares saved values only.')));
  for(const row of rows){
    const item=node('div');
    item.append(node('strong',row.from+' → '+row.to));
    const blank=tr('（空）','(empty)');
    item.append(node('p',tr('带入时值 ','Copied value ')+(row.initial||blank)));
    if(row.state==='overridden')item.append(node('p',tr('已被后续带入值覆盖','Overridden by a later transfer.')));
    if(row.state==='changed')item.append(node('p',tr('现已保存为 ','Now saved as ')+(row.current||blank)));
    panel.append(item);
  }
  return panel;
}
