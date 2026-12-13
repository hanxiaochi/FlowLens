import {validateRelation} from './apps-model.mjs';

// Only use template metadata. A shared title or identifier is a discussion prompt.
const norm = s => s.normalize('NFKC').replace(/\s+/g,'').toLowerCase();
const key = f => norm(f.label).replace(/·\d+$/,'').replace(/:$/,'');
const ignored = k => !k || /^(填写区\d+|field\d+|填写内容)$|·第\d+行第\d+列$/.test(k);
// Match a named enclosure in a cell or a numbered checklist, never free-text substrings.
function referencedTitles(blocks,visit){
  for(const block of blocks??[]){
    if(block.type==='paragraph'){
      for(const part of block.text.split(/[；;\n]/)){
        const name=norm(part).replace(/^附件:?/,'').replace(/^[□☑]?\d{1,3}[、.]/,'');
        if(name.length>=5&&name.length<=80)visit(name);
      }
    }else if(block.type==='table'){
      for(const row of block.rows)for(const c of row)referencedTitles(c.blocks,visit);
    }
  }
}
const identity = k => /^(?:.*(?:编号|单号|编码|批号|序列号|代码)|合同段|项目名称|工程名称|施工单位|工程部位|requestid|orderid|projectid)$/.test(k);
const specific = k => identity(k) && !/^(编号|单号|编码|批号|代码|合同段|项目名称|工程名称|施工单位|工程部位)$/.test(k);
const title = t => norm(t.title).replace(/(?:单|表|书)$/,'');
const base = t => title(t).replace(/(?:回复|答复|回执|回单|反馈|复查|验收)$/,'');
const type = f => f.type ?? 'text';
const group = fields => {
  const map = new Map();
  for(const f of fields){
    const k=key(f);
    if(ignored(k))continue;
    if(!map.has(k))map.set(k,[]);
    map.get(k).push(f);
  }
  return map;
};
export const templateName = t => [t.code,t.title].filter(Boolean).join(' · ');

// parseWordXML gives each part of one imported file the same UUID prefix.
// File names alone cannot distinguish two imports of different revisions.
function uniqueSource(items,target){
  if(!items?.length)return;
  if(items.length===1)return items[0];
  const batch=/^([a-f0-9-]{36})-\d+$/i.exec(target.id)?.[1];
  if(!batch||!target.source)return;
  const local=items.filter(t=>t.source===target.source&&t.id.startsWith(batch+'-'));
  if(local.length===1)return local[0];
}

export function linkCandidates(templates,app){
  const titles=new Map(),keys=new Map(),pairs=new Map();
  const add=(index,k,t)=>{
    if(!index.has(k))index.set(k,[]);
    index.get(k).push(t);
  };
  for(const t of templates){
    add(titles,title(t),t);
    for(const k of new Set(t.fields.map(key).filter(specific)))add(keys,k,t);
  }
  const existing=new Set(app.relations.flatMap(r=>[JSON.stringify([r.from,r.to]),JSON.stringify([r.to,r.from])]));
  function propose(a,b,reason,directed){
    const id=JSON.stringify([a.id,b.id].sort());
    if(a===b||existing.has(id)||pairs.has(id))return;
    pairs.set(id,{from:a.id,to:b.id,reason,directed});
  }
  for(const t of templates){
    const root=base(t);
    if(root.length<2||root===title(t))continue;
    const sources=titles.get(root),source=uniqueSource(sources,t);
    if(source)propose(source,t,(sources.length>1?'同一份 Word · ':'')+'表名含「'+root+'」，下游名称带有后续办理动作',true);
  }
  const fullTitles=new Map();
  for(const t of templates)add(fullTitles,norm(t.title),t);
  for(const t of templates){
    const cited=new Set();
    referencedTitles(t.blocks,k=>{
      const match=uniqueSource(fullTitles.get(k),t);
      if(match&&match!==t)cited.add(match);
    });
    // Suppress catalogues and long indexes. Individual pairs remain selectable.
    if(cited.size>8||/目录|索引/.test(norm(t.title)))continue;
    for(const source of cited)propose(source,t,'原表列有「'+source.title+'」。请区分附件引用与前置审批',false);
  }
  // A common number across many forms cannot identify a specific pair.
  for(const [k,items] of keys)if(items.length===2)
    propose(items[0],items[1],'仅这两张表有「'+k+'」，先后顺序待确认',false);
  return [...pairs.values()];
}

function risk(a,b){
  if(type(a)!==type(b))return '类型不同，需确认转换方式';
  if(['reference','table'].includes(type(a)))return '引用或明细需单独核对结构';
  if((a.unit??'')!==(b.unit??''))return '单位不同，需确认换算';
  if(type(a)==='select' && a.options.some(x=>!b.options.includes(x)))return '下游选项不覆盖上游';
  if(type(a)==='number' && ((a.min??-Infinity)<(b.min??-Infinity)||(a.max??Infinity)>(b.max??Infinity)))
    return '下游取值范围更窄';
  return '';
}

// Find a shortest existing route without expanding every possible path.
function pathBetween(edges,start,end){
  const seen=new Set([start]),queue=[{node:start,steps:[]}];
  for(const {node,steps} of queue){
    for(const edge of edges){
      if(edge.from!==node||seen.has(edge.to))continue;
      const next=[...steps,edge.label];
      if(edge.to===end)return next;
      seen.add(edge.to);
      queue.push({node:edge.to,steps:next});
    }
  }
  return [];
}

export function inspectLink(app,source,target,selected=new Set()){
  const upstream=group(source.fields);
  const downstream=group(target.fields.filter(f=>f.owner==='draft'));
  const bound=new Set(app.bindings.filter(b=>b.templateId===target.id).map(b=>b.fieldId));
  const existing=app.relations.find(r=>r.from===source.id&&r.to===target.id);
  const mapped=new Map((existing?.mappings??[]).map(m=>[m.to,m.from]));
  const rows=[];
  for(const f of target.fields){
    if(f.owner!=='draft')continue;
    const k=key(f), matches=upstream.get(k)??[];
    const via=mapped.get(f.id);
    const a=via?source.fields.find(x=>x.id===via):matches[0];
    if(!a)continue;
    let reason='',canChoose=false;
    if(bound.has(f.id))reason=via?'单据带入会覆盖项目资料，需核对优先级':'由项目资料填写，无需重复带入';
    else if(!via&&(matches.length!==1||downstream.get(k)?.length!==1))reason='同名字段不唯一，请核对原表位置';
    else if(risk(a,f))reason=risk(a,f);
    else if(via)reason='已配置带入';
    else if(!identity(k))reason='同名不一定同义，请分别核对填写人和内容';
    else {reason='同名且类型相符，核对后可减少重复录入';canChoose=true;}
    rows.push({from:a,to:f,reason,canChoose,via:!!via});
  }
  const issues=[];
  const route=pathBetween(app.relations.filter(r=>r!==existing),source.id,target.id);
  const reverse=pathBetween(app.relations,target.id,source.id);
  if(reverse.length)issues.push('方向冲突。反向已有「'+reverse.join(' → ')+'」，不能形成循环。');
  if(route.length)issues.push('已有路径「'+route.join(' → ')+'」。直接发起将绕过中间办理步骤，请确认是否允许。');
  const alerts=issues.splice(0);
  const manual=target.fields.filter(f=>f.owner==='draft'&&f.required&&!bound.has(f.id)&&!mapped.has(f.id)&&!selected.has(f.id));
  if(manual.length)issues.push('下游仍需填写的必填项共 '+manual.length+' 项，包括「'+manual.slice(0,3).map(f=>f.label).join('、')+'」。核对哪些需要重新填写。');
  if(!rows.some(r=>r.via||r.canChoose))issues.push('没有可直接复用的字段。如何从下游找到原单？是否需要独立的来源编号？');
  if(!existing&&!app.relations.some(r=>r.to===target.id))
    issues.push('保存后，下游须从已完成的上游发起，不能再单独新建。');
  if(app.relations.some(r=>r.to===target.id&&r.from!==source.id))
    issues.push('下游还有其他入口。当前每次只关联一份来源单，是否需要同时核对多张单据？');
  issues.push(existing?.batches?'逐批验收，退回的批次需原单修改。未交付余量由谁跟进？':'一份上游单据在同一关系下只能发起一份下游单据。分批办理或多次回复时由谁跟进？');
  return {existing,rows,alerts,issues,blocked:reverse.length>0};
}

export function linkDraft(app,source,target,label,selected,id){
  const {rows,existing}=inspectLink(app,source,target);
  if(existing)throw Error('该方向已有关系，请在原配置中核对。');
  const mappings=rows.filter(r=>r.canChoose&&selected.has(r.to.id)).map(r=>({from:r.from.id,to:r.to.id}));
  if(mappings.length!==selected.size)throw Error('带入项已变化，请重新核对。');
  if(app.relations.length>=200)throw Error('应用关系已达上限。');
  return validateRelation(app,{id,from:source.id,to:target.id,label:label.trim(),mappings},[source,target]);
}

export function linkReport(app,source,target,reason,label,selected,notes){
  const {existing,rows,issues,alerts}=inspectLink(app,source,target,selected);
  const lines=['跨表评审 · '+app.name,existing?'当前配置快照':'讨论草案 · 尚未保存关系',
    templateName(source)+' v'+source.version+' → '+templateName(target)+' v'+target.version,
    '依据 · '+reason,'操作 · '+label,
    '交接 · '+(source.workflow.at(-1)?.role||'上游经办人')+' 办结 → '+(target.submitterRole||'填报人')+' 发起','','字段核对'];
  for(const r of rows){
    const state=r.via?'已带入':r.canChoose&&selected.has(r.to.id)?'拟带入':'不带入';
    lines.push('['+state+'] '+r.from.label+' → '+r.to.label+' · '+r.reason);
  }
  if(!rows.length)lines.push('未发现同名字段或现有带入项。');
  lines.push('','待确认',...alerts,...issues,'','会议记录',notes.trim()||'暂无记录',
    '','验收建议','先尝试从未完成的单据发起，再办完上游并发起下游，核对来源、带入值和再次点击时打开的记录。');
  return lines.join('\n');
}

// Compare against the recorded transfer, not the current template or unsaved input.
export function transferHistory(record,cases,translate=x=>x,english=false){
  const entries=record.provenance??[];
  const source=cases.find(r=>r.id===record.relatedId&&r.projectId===record.projectId&&r.appId===record.appId);
  const last=new Map(entries.map((entry,index)=>[entry.fieldId,index]));
  return entries.map((entry,i)=>{
    const f=record.template.fields.find(f=>f.id===entry.fieldId);
    const origin=source?.template.fields.find(f=>f.id===entry.sourceFieldId);
    const projectName=entry.key==='name'?'项目名称':entry.key==='contractor'?'施工单位':'项目资料';
    const from=entry.source==='project'?translate(projectName):
      [source?translate(source.template.title):(english?'Source record':'上游单据'),
        (english?'rev. ':'修订 ')+entry.sourceRevision,origin?translate(origin.label):''].filter(Boolean).join(' · ');
    const value=Object.hasOwn(record.values,entry.fieldId)?record.values[entry.fieldId]:'';
    const state=last.get(entry.fieldId)!==i?'overridden':value===entry.value?'same':'changed';
    return {from,to:translate(f?.label??entry.fieldId),state,initial:entry.value,current:value};
  });
}
