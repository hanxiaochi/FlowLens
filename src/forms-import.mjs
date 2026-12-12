import {createApplication,createProject} from './apps-model.mjs';

const normalized=text=>text.normalize('NFKC').toLowerCase().replace(/[\s·_-]/g,'');

export function filterImport(templates,{query='',source='',mode='all',selected=new Set(),linked=new Set()}={}){
  const tokens=query.split(/[,，、;；]+/).map(normalized).filter(Boolean);
  return templates.filter(t=>{
    if(source&&source!==t.source)return false;
    if(mode==='chosen'&&!selected.has(t.id))return false;
    if(mode==='linked'&&!linked.has(t.id))return false;
    if(mode==='empty'&&t.fields.length)return false;
    return !tokens.length||tokens.some(token=>[t.code,t.title,t.source].some(value=>normalized(value??'').includes(token)));
  });
}

// Operate only on the candidate passed to commitWorkspace. Importing never creates a relation.
export function importSelection(workspace,templates,selected,{destination,name,projectName,appId}){
  const chosen=templates.filter(t=>selected.has(t.id));
  if(!chosen.length||chosen.length!==selected.size)throw Error('请先选择要导入的表。');
  if(workspace.templates.length+chosen.length>2000)throw Error('本次选择超过工作区的 2000 份模板上限，请减少数量。');
  const ids=chosen.map(t=>t.id);
  const existing=new Set(workspace.templates.map(t=>t.id));
  if(new Set(ids).size!==ids.length||ids.some(id=>existing.has(id)))throw Error('模板编号重复，请重新选择文件。');
  let app,project;
  if(destination==='new'){
    if(workspace.applications.some(a=>a.name.trim()===name.trim()))throw Error('已有同名应用，请换个名称或选择追加到当前应用。');
    app=createApplication(name,ids);
    project=createProject(app.id,projectName);
    workspace.applications.push(app);
    workspace.projects.push(project);
  }else if(destination==='current'){
    app=workspace.applications.find(a=>a.id===appId);
    if(!app)throw Error('当前应用不存在。');
    app.templateIds.push(...ids);
  }else if(destination!=='library')throw Error('请选择导入位置。');
  workspace.templates.push(...chosen);
  return {appId:app?.id??'',projectId:project?.id,first:ids[0],count:ids.length};
}
