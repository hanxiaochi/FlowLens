import {filterImport} from './forms-import.mjs';
import {linkCandidates,templateName} from './apps-links.mjs';

const el=(tag,text,cls)=>{
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  if(cls)node.className=cls;
  return node;
};
const action=(text,fn)=>{
  const b=el('button',text);b.type='button';b.onclick=fn;return b;
};
const select=(label,items)=>{
  const c=el('select');
  c.setAttribute('aria-label',label);
  for(const [id,name] of items)c.append(new Option(name,id));
  return c;
};

export function templatePicker(templates,{initial=[],onChange=()=>{}}={}){
  const selected=new Set(initial);
  const host=el('section',undefined,'template-picker');
  const byId=new Map(templates.map(t=>[t.id,t]));
  const candidates=linkCandidates(templates,{relations:[]});
  const linked=new Set(candidates.flatMap(c=>[c.from,c.to]));
  const sources=[...new Set(templates.map(t=>t.source).filter(Boolean))];
  const search=el('input');search.type='search';search.placeholder='表号、名称或文件名，多个关键词用逗号隔开';
  search.setAttribute('aria-label','搜索待选模板');
  const source=select('按文件筛选',[['','所有文件'],...sources.map(s=>[s,s])]);
  const mode=select('模板范围',[['all','全部模板'],['linked','有关联线索'],['empty','没有填写区'],['chosen','只看已选']]);
  const filters=el('div',undefined,'picker-filters');filters.append(search,source,mode);
  const results=el('div',undefined,'picker-results');
  const count=el('strong');count.setAttribute('aria-live','polite');
  const tools=el('div',undefined,'picker-tools');
  let visible=[];
  const bulk=add=>{
    for(const t of visible)if(add)selected.add(t.id);else selected.delete(t.id);
    render();
  };
  const add=action('选中筛选结果',()=>bulk(true)),remove=action('取消筛选结果',()=>bulk(false));
  tools.append(count,add,remove);
  if(candidates.length){
    const group=el('details',undefined,'picker-hints');
    group.append(el('summary','发现 '+candidates.length+' 对关联线索，可一起选入'));
    const hint=select('关联线索',candidates.map((c,i)=>[String(i),templateName(byId.get(c.from))+(c.directed?' → ':' ↔ ')+templateName(byId.get(c.to))]));
    const why=el('p');
    hint.onchange=()=>{why.textContent=candidates[Number(hint.value)].reason+'。仅选中模板，稍后再确认关系。';};
    hint.onchange();
    group.append(hint,why,action('选中这两张表',()=>{
      const pair=candidates[Number(hint.value)];
      selected.add(pair.from);selected.add(pair.to);
      search.value='';source.value='';mode.value='chosen';render();
    }));
    host.append(group);
  }
  const update=()=>{
    count.textContent='已选 '+selected.size+' / '+templates.length+' · 匹配 '+visible.length;
    add.disabled=!visible.some(t=>!selected.has(t.id));remove.disabled=!visible.some(t=>selected.has(t.id));
    onChange(selected);
  };
  function render(){
    visible=filterImport(templates,{query:search.value,source:source.value,mode:mode.value,selected,linked});
    results.replaceChildren();results.scrollTop=0;
    const fragment=document.createDocumentFragment();
    for(const t of visible){
      const line=el('div',undefined,'picker-line'),check=el('input');check.type='checkbox';check.checked=selected.has(t.id);
      const label=el('label');label.append(check,el('strong',templateName(t)));
      const detail=el('details');
      detail.append(el('summary',t.fields.length+' 个填写区 · '+t.source));
      detail.ontoggle=()=>{
        if(!detail.open||detail.childElementCount>1)return;
        detail.append(el('p',t.fields.length?t.fields.slice(0,12).map(f=>f.label).join(' / ')+(t.fields.length>12?' …':''):'未自动识别，请对照原件手工标记。'));
        for(const warning of t.warnings??[])detail.append(el('p',warning));
      };
      check.onchange=()=>{
        if(check.checked)selected.add(t.id);else selected.delete(t.id);
        if(mode.value==='chosen')render();else update();
      };
      line.append(label,detail);fragment.append(line);
    }
    if(!visible.length)fragment.append(el('p',templates.length?'当前条件没有匹配的模板。':'请先导入 Word。'));
    results.append(fragment);update();
  }
  search.oninput=source.onchange=mode.onchange=render;
  host.append(filters,tools,results);render();
  return {host,selected};
}

export function showImportPreview({templates,reports,app,applications,modal,save,cancel}){
  const dialog=modal('选择要导入的表');
  dialog.classList.add('import-preview');
  const report=el('details');
  report.append(el('summary','读取报告 · '+reports.length+' 个文件'));
  for(const line of reports)report.append(el('p',line));
  report.open=reports.some(r=>r.includes('：未导入'));
  const sample=app&&['demo-supervision','office-purchase','office-batches'].includes(app.id);
  const destination=select('导入位置',[['new','新建应用与项目'],['library','仅放入独立表单工作区'],
    ...(app?[['current','加入当前应用 · '+app.name]]:[])]);
  destination.value=sample?'new':app?'current':'library';
  const config=el('div',undefined,'picker-config');
  const name=el('input'),project=el('input');name.maxLength=project.maxLength=200;
  const base=(templates[0].source.replace(/\.docx$/i,'').trim()||'业务').slice(0,160)+' · 评审';
  let index=1;
  name.value=base;
  while(applications.some(a=>a.name===name.value))name.value=base+' '+(++index);
  project.value='首次试办';
  for(const [title,input] of [['新应用名称',name],['试办项目名称',project]]){
    const label=el('label',title);input.setAttribute('aria-label',title);label.append(input);config.append(label);
  }
  const warning=el('p');
  destination.onchange=()=>{
    config.hidden=destination.value!=='new';
    warning.textContent=destination.value==='new'?'将创建一套独立的模板和项目。现有应用保持不变。':
      destination.value==='current'?'选中的表将加入「'+app.name+'」，导出该应用时也会包含它们。':'本次只保存选中的模板，不加入应用。';
  };
  destination.onchange();
  const status=el('p');status.setAttribute('role','status');
  let committed=false,pending=false;
  const confirm=action('确认导入',async()=>{
    if(pending)return;
    pending=true;dialog.inert=true;
    try{
      await save(picker.selected,{destination:destination.value,name:name.value,projectName:project.value});
      committed=true;dialog.close();
    }catch(e){status.textContent=e.message;}
    finally{pending=false;dialog.inert=false;}
  });
  const picker=templatePicker(templates,{initial:templates.length===1?[templates[0].id]:[],onChange:selected=>{
    confirm.disabled=!selected.size;confirm.textContent='确认导入 '+selected.size+' 张表';status.textContent='';
  }});
  const location=el('label','导入位置');location.append(destination);
  dialog.append(report,location,config,warning,picker.host,status,confirm);
  dialog.oncancel=e=>{if(pending)e.preventDefault();};
  dialog.addEventListener('close',()=>{if(!committed)cancel();});
}
