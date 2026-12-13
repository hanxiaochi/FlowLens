import {validateApplicationScenarios} from './apps-scenarios.mjs';
import {createCase, applyOperation, uid} from './forms-model.mjs';
import {validateFieldValue} from './forms-schema.mjs';
import {validateRequirements} from './apps-requirements.mjs';

export const discoveryFields = [
  ['problem', '谁遇到了什么问题'],
  ['currentProcess', '现在怎样处理'],
  ['baseline', '当前耗时、单量与遗漏情况及依据'],
  ['outcome', '预期结果与验收方式'],
  ['scope', '本次范围及暂缓事项'],
  ['sources', '材料名称、版本与来源位置'],
  ['owner', '拟请谁确认业务'],
  ['openQuestions', '待确认问题'],
  ['deployment', '设备、网络与维护条件']
];

export const implementationFields = [
  ['firstRelease', '首期交付范围'],
  ['milestones', '阶段任务、负责人和完成时间'],
  ['integrations', '对接系统、数据和依赖'],
  ['pilot', '试点项目、参与人和观察期'],
  ['acceptance', '验收指标、目标值和取数方法']
];

function validateImplementation(value) {
  if (value === undefined) return;
  const keys = implementationFields.map(([key]) => key);
  if (!value || value.version !== 1 || Object.keys(value).some(key => key !== 'version' && !keys.includes(key))) {
    throw Error('实施计划格式无效');
  }
  for (const [key, label] of implementationFields) {
    if (typeof value[key] !== 'string' || value[key].length > 8000) throw Error(label + '需为不超过 8000 字符的文字');
  }
}

export function validateDiscovery(value) {
  if (value === undefined) return;
  if (!value || typeof value !== 'object' || Array.isArray(value) || value.version !== 1) throw Error('需求工作单版本或格式无效');
  const allowed = new Set(['version', ...discoveryFields.map(([key]) => key)]);
  if (Object.keys(value).some(key => !allowed.has(key))) throw Error('需求工作单包含无法识别的字段');
  for (const [key, label] of discoveryFields) {
    if (typeof value[key] !== 'string' || value[key].length > 8000) throw Error(label + '需为不超过 8000 字符的文字');
  }
}

export function discoveryText(app) {
  validateDiscovery(app.discovery);
  return [app.name + ' · 需求工作单', '记录供业务讨论使用，确认结论与规则版本请另行核对。',
    ...discoveryFields.map(([key, label]) => label + '\n' + (app.discovery?.[key]?.trim() || '待确认'))].join('\n\n');
}

export function createApplication(name, templateIds) {
  if (!name?.trim() || name.length > 200 || !templateIds.length) throw Error('请填写应用名称并选择至少一份模板');
  return {id: uid(), name: name.trim(), templateIds: [...new Set(templateIds)], relations: [], bindings: []};
}

export function createProject(appId, name, contractor = '') {
  if (!name?.trim() || name.length > 200 || contractor.length > 500) throw Error('请填写有效项目名称和施工单位');
  return {id: uid(), appId, name: name.trim(), contractor};
}

function application(workspace, appId) {
  const app = workspace.applications?.find(item => item.id === appId);
  if (!app) throw Error('应用不存在');
  return app;
}

export function projectRoles(workspace, projectId) {
  const project = workspace.projects.find(item => item.id === projectId);
  if (!project) throw Error('项目不存在');
  const app = application(workspace, project.appId);
  const records = workspace.cases.filter(item => item.projectId === projectId);
  const templates = [...workspace.templates.filter(item => app.templateIds.includes(item.id)), ...records.map(item => item.template)];
  return [...new Set([...templates.flatMap(item => [item.submitterRole || '填报人', ...item.workflow.map(stage => stage.role)]), ...records.map(item => item.submitter)])];
}

// Batches are opt-in. Each request retains its policy even after template edits.
function batchField(template,id,kind){
  const f=template.fields.find(x=>x.id===id);
  if(!f||f.owner!=='draft'||!f.required||(f.type??'text')!==kind)
    throw Error('分批收货需要必填的订购数量、实收数量和到货单号，请核对字段。');
  return f;
}

function validateBatchDefinition(app,relation,source,target){
  const policy=relation.batches;
  if(!policy||typeof policy!=='object'||typeof policy.ticket!=='string'||
    typeof policy.ordered!=='string'||typeof policy.received!=='string')throw Error('分批收货配置无效');
  const order=batchField(source,policy.ordered,'number');
  const receipt=batchField(target,policy.received,'number');
  batchField(target,policy.ticket,'text');
  if((order.unit??'')!==(receipt.unit??''))throw Error('订购与收货数量单位必须相同');
  if(relation.mappings.some(m=>[policy.received,policy.ticket].includes(m.to))||
    app.bindings.some(b=>b.templateId===target.id&&[policy.ticket,policy.received].includes(b.fieldId)))
    throw Error('每批数量和到货单号需单独填写');
  if(app.relations.some(r=>r.id!==relation.id&&((r.batches&&r.from===source.id)||r.to===target.id)))
    throw Error('同一申请只支持一条分批关系，收货单不能另设入口');
}

function whole(value,optional,english){
  const text=String(value??'').trim();
  if(!text&&optional)return 0;
  if(!/^\d+$/.test(text)||!Number.isSafeInteger(Number(text))||Number(text)<1)
    throw Error(english?'Please enter a positive whole quantity.':'请填写大于零的整数数量。');
  return Number(text);
}

export function batchStatus(order,cases,english=false){
  const plan=order?.batchPlan;
  if(!plan)return null;
  const total=whole(order.values[plan.ordered],order.status==='draft',english);
  const deliveries=cases.filter(r=>r.link?.sourceId===order.id&&r.link.relationId===plan.relationId);
  let accepted=0,pending=0,active=null;
  const tickets=new Set();
  for(const r of deliveries){
    if(order.status!=='complete'||r.relatedId!==order.id||r.projectId!==order.projectId||
       r.appId!==order.appId||r.link.sourceRevision!==order.revision)throw Error('收货单与已完成的来源修订不符');
    batchField(r.template,plan.received,'number');
    batchField(r.template,plan.ticket,'text');
    const count=whole(r.values[plan.received],r.status==='draft',english);
    const ticket=(r.values[plan.ticket]??'').normalize('NFKC').trim().toUpperCase();
    if(!ticket&&r.status!=='draft')throw Error(english?'Please enter the delivery ID.':'请填写到货单号。');
    if(ticket&&tickets.has(ticket))throw Error(english?'Please use a different delivery ID. This one is already recorded.':'此申请已使用该到货单号，请核对是否重复收货。');
    if(ticket)tickets.add(ticket);
    if(r.status==='complete')accepted+=count;
    else{
      if(active)throw Error('同一申请已有在办收货单，请先完成这一批。');
      active=r;pending=count;
    }
  }
  if(accepted>total||pending>total-accepted||(active&&total===accepted))
    throw Error(english?'Please check the quantity. Quantity still to accept: '+Math.max(total-accepted,0)+'.':
      '收货数量超过待验余量，当前还可验收 '+Math.max(total-accepted,0)+' 件。');
  return {total,accepted,pending,remaining:total-accepted,active,deliveries,closed:total>0&&accepted===total};
}

function validateBatchRecords(workspace){
  if(!workspace.applications?.some(a=>a.relations.some(r=>r.batches))&&!workspace.cases.some(r=>r.batchPlan))return;
  const orders=new Map(),bySource=new Map();
  for(const r of workspace.cases){
    if(r.batchPlan)orders.set(r.id,r);
    if(r.link){
      if(!bySource.has(r.link.sourceId))bySource.set(r.link.sourceId,[]);
      bySource.get(r.link.sourceId).push(r);
    }
  }
  for(const order of orders.values()){
    const plan=order.batchPlan;
    const rel=workspace.applications?.find(a=>a.id===order.appId)?.relations.find(r=>r.id===plan.relationId);
    if(!rel?.batches||rel.from!==order.template.id||
       ['ordered','received','ticket'].some(k=>plan[k]!==rel.batches[k]))
      throw Error('已有分批申请使用这条关系，不能移除或更改计量字段。');
    batchField(order.template,plan.ordered,'number');
    batchStatus(order,bySource.get(order.id)??[]);
  }
  for(const r of workspace.cases){
    const app=workspace.applications?.find(a=>a.id===r.appId);
    if(!r.batchPlan&&app?.relations.some(x=>x.batches&&x.from===r.template.id))throw Error('分批申请缺少计量规则。');
    const inbound=app?.relations.find(x=>x.batches&&x.to===r.template.id);
    if(inbound&&(!orders.has(r.relatedId)||r.link?.relationId!==inbound.id||orders.get(r.relatedId).template.id!==inbound.from))
      throw Error('分批收货单缺少有效的来源申请。');
    if(r.link){
      const source=orders.get(r.link.sourceId);
      if(source?.batchPlan.relationId===r.link.relationId&&!inbound)throw Error('收货单类型与申请不一致。');
    }
  }
}

export function validateRelation(app, relation, templates) {
  const source = templates.find(item => item.id === relation.from);
  const target = templates.find(item => item.id === relation.to);
  if (!relation.id || !relation.label?.trim() || relation.label.length > 200 || !source || !target || source.id === target.id) throw Error('请选择不同的上游、下游模板并填写关系名称');
  if (![source.id, target.id].every(id => app.templateIds.includes(id))) throw Error('关联模板必须属于同一应用');
  if (!Array.isArray(relation.mappings) || relation.mappings.length > 100) throw Error('字段映射无效');
  if(relation.batches!==undefined)validateBatchDefinition(app,relation,source,target);
  const seen = new Set();
  for (const mapping of relation.mappings) {
    const from = source.fields.find(field => field.id === mapping.from);
    const to = target.fields.find(field => field.id === mapping.to);
    if (!from || !to || to.owner !== 'draft' || seen.has(to.id)) throw Error('每个下游填报字段只能映射一次');
    if ((from.type ?? 'text') !== (to.type ?? 'text')) throw Error('映射字段需使用相同类型');
    seen.add(to.id);
  }
  // Relations form a directed acyclic graph. Historical records keep their own link snapshot.
  const edges = [...app.relations.filter(item => item.id !== relation.id), relation];
  function visit(id, path) {
    if (path.has(id)) throw Error('业务关系不能形成循环');
    const next = new Set([...path, id]);
    for (const edge of edges.filter(item => item.from === id)) visit(edge.to, next);
  }
  visit(relation.from, new Set());
  return structuredClone(relation);
}

export function startProjectCase(workspace, {appId, projectId, templateId, sourceId, relationId, role}) {
  const app = application(workspace, appId);
  const project = workspace.projects?.find(item => item.id === projectId && item.appId === appId);
  const template = workspace.templates.find(item => item.id === templateId);
  if (!project || !template || !app.templateIds.includes(templateId)) throw Error('请选择当前应用中的项目和模板');
  let source, relation;
  if (sourceId || relationId) {
    relation = app.relations.find(item => item.id === relationId && item.to === templateId);
    source = workspace.cases.find(item => item.id === sourceId);
    if (!relation || !source || source.appId !== appId || source.projectId !== projectId || source.template.id !== relation.from) throw Error('上游业务与当前项目或关系不一致');
    if (source.status !== 'complete') throw Error('请先完成上游单据的办理，再发起下游');
    const existing = workspace.cases.find(item => item.projectId === projectId && item.link?.sourceId === sourceId && item.link.relationId === relationId);
    if(relation.batches){
      const status=batchStatus(source,workspace.cases);
      if(!status||source.batchPlan.relationId!==relation.id)throw Error('此申请未使用分批收货规则，请从新版申请开始。');
      const reopen=status.active??(status.closed?existing:null);
      if(reopen)return {record:structuredClone(reopen),existing:true};
    }else if(existing)return {record:structuredClone(existing),existing:true};
  } else if (app.relations.some(item => item.to === templateId)) {
    throw Error('请从关联的上游单据发起这份业务');
  }
  let record = createCase(template, {project: project.name, role: role || template.submitterRole || '填报人', relatedId: source?.id ?? null});
  const outgoing=app.relations.find(r=>r.from===templateId&&r.batches);
  if(outgoing)record.batchPlan={...outgoing.batches,relationId:outgoing.id};
  record.appId = appId;
  record.projectId = projectId;
  record.provenance = [];
  const values = Object.create(null);
  for (const binding of app.bindings.filter(item => item.templateId === templateId)) {
    const field = template.fields.find(item => item.id === binding.fieldId);
    const value = project[binding.key] ?? '';
    if (!field || field.owner !== 'draft') throw Error('项目资料映射已经变化，请重新确认');
    validateFieldValue(field, value);
    values[field.id] = value;
    record.provenance.push({fieldId: field.id, source: 'project', sourceId: project.id, key: binding.key, value});
  }
  if (relation) {
    for (const mapping of relation.mappings) {
      const field = template.fields.find(item => item.id === mapping.to);
      const sourceField = source.template.fields.find(item => item.id === mapping.from);
      if (!sourceField || !field || field.owner !== 'draft') throw Error('历史上游与当前字段映射不兼容，请核对模板');
      const value = source.values[mapping.from] ?? '';
      validateFieldValue(field, value);
      values[field.id] = value;
      record.provenance.push({fieldId: field.id, source: 'record', sourceId: source.id, sourceRevision: source.revision, sourceFieldId: mapping.from, value});
    }
    record.link = {relationId: relation.id, sourceId: source.id, sourceRevision: source.revision, label: relation.label, mappings: structuredClone(relation.mappings)};
  }
  if (Object.keys(values).length) record = applyOperation(record, {type: 'save', role: record.submitter, values, note: '带入项目资料与上游已保存字段，请核对后提交'});
  return {record, existing: false};
}

export function validateApplications(workspace) {
  const apps = workspace.applications ?? [];
  const projects = workspace.projects ?? [];
  if (!Array.isArray(apps) || apps.length > 100 || !Array.isArray(projects) || projects.length > 1000) throw Error('应用或项目数量无效');
  const appIds = new Set();
  for (const app of apps) {
    validateDiscovery(app.discovery);
    validateImplementation(app.implementation);
    validateApplicationScenarios(app.scenarioRuns);
    validateRequirements(app.requirements);
    if (typeof app.id !== 'string' || app.id.length > 200 || !app.id || appIds.has(app.id) || !app.name?.trim() || app.name.length > 200 || !Array.isArray(app.templateIds) || !app.templateIds.length || new Set(app.templateIds).size !== app.templateIds.length) throw Error('应用定义无效');
    appIds.add(app.id);
    if (!app.templateIds.every(id => workspace.templates.some(item => item.id === id))) throw Error('应用引用的模板不存在');
    if (!Array.isArray(app.relations) || !Array.isArray(app.bindings) || app.relations.length > 200 || app.bindings.length > 2000) throw Error('应用关系或映射无效');
    const relationIds = new Set();
    for (const relation of app.relations) {
      if (relationIds.has(relation.id)) throw Error('关系编号重复');
      relationIds.add(relation.id);
      validateRelation(app, relation, workspace.templates);
    }
    const bound = new Set();
    for (const binding of app.bindings) {
      const field = workspace.templates.find(item => item.id === binding.templateId)?.fields.find(item => item.id === binding.fieldId);
      const key = binding.templateId + '/' + binding.fieldId;
      if (!app.templateIds.includes(binding.templateId) || !field || field.owner !== 'draft' || !['name', 'contractor'].includes(binding.key) || bound.has(key)) throw Error('项目资料映射无效');
      if ((field.type ?? 'text') !== 'text') throw Error('项目名称和施工单位需映射到文字字段');
      bound.add(key);
    }
  }
  const projectIds = new Set();
  for (const project of projects) {
    if (!project.id || projectIds.has(project.id) || !appIds.has(project.appId)) throw Error('项目归属无效');
    createProject(project.appId, project.name, project.contractor);
    projectIds.add(project.id);
  }
  for (const record of workspace.cases) {
    if (!record.appId && !record.projectId) continue;
    const app = apps.find(item => item.id === record.appId);
    if (!app || !app.templateIds.includes(record.template.id) || !projects.some(item => item.id === record.projectId && item.appId === app.id)) throw Error('业务的应用与项目归属无效');
    if (record.relatedId) {
      const source = workspace.cases.find(item => item.id === record.relatedId);
      if (!source || source.appId !== record.appId || source.projectId !== record.projectId) throw Error('关联业务必须属于同一项目');
    }
    if (record.link && (!record.relatedId || record.link.sourceId !== record.relatedId || !Number.isSafeInteger(record.link.sourceRevision) || record.link.sourceRevision < 0 || typeof record.link.relationId !== 'string' || typeof record.link.label !== 'string' || !Array.isArray(record.link.mappings))) throw Error('关联来源快照无效');
    if (record.provenance !== undefined) {
      if (!Array.isArray(record.provenance) || record.provenance.length > 1000) throw Error('字段来源快照无效');
      for (const entry of record.provenance) {
        if (!entry || !record.template.fields.some(field => field.id === entry.fieldId) || typeof entry.value !== 'string' || !['project', 'record'].includes(entry.source)) throw Error('字段来源快照无效');
        if (entry.source === 'project' && entry.sourceId !== record.projectId) throw Error('字段项目来源无效');
        if (entry.source === 'record' && (typeof entry.sourceId !== 'string' || !record.relatedId || entry.sourceId !== record.relatedId || !Number.isSafeInteger(entry.sourceRevision))) throw Error('字段上游来源无效');
      }
    }
  }
  validateBatchRecords(workspace);
}

export function applicationPackage(workspace, appId) {
  const app = application(workspace, appId);
  const cases = workspace.cases.filter(item => item.appId === appId);
  const ids = new Set(cases.map(item => item.id));
  if (cases.some(item => item.relatedId && !ids.has(item.relatedId))) throw Error('存在应用外关联，请导出完整工作区');
  return {
    format: 'flowlens-forms', version: 3,
    applications: [structuredClone(app)],
    projects: structuredClone(workspace.projects.filter(item => item.appId === appId)),
    templates: structuredClone(workspace.templates.filter(item => app.templateIds.includes(item.id))),
    cases: structuredClone(cases)
  };
}
