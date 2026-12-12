// Derive discussion prompts from a template snapshot. Never read record values.
export function reviewBrief(t, english=false, translate=x=>x) {
  const tr=(zh,en)=>english?en:zh;
  const author=t.submitterRole || tr('填报人','Submitter');
  const stages=[{id:'draft',role:author,label:tr('填报','Draft')},...t.workflow];
  const role=s=>translate(s.role);
  const step=s=>translate(s.label);
  const owner=id=>stages.find(s=>s.id===id);
  const lines=[], questions=[];
  const ask=(evidence,question)=>questions.push({evidence,question});
  const fields=t.fields;
  const pending=fields.filter(f=>f.confirmation!=='confirmed');
  const unnamed=fields.filter(f=>/^填写区 \d+$/.test(f.label));
  const exemplar=list=>list.slice(0,3).map(f=>translate(f.label)).join(' / ')+(list.length>3?' …':'');
  lines.push(tr('业务评审草案 · 待核对','Workflow review · Draft'),[t.code,translate(t.title),'v'+t.version].filter(Boolean).join(' · '));
  lines.push(tr('依据为当前模板，未读取业务填报值。角色由本地模拟，会议记录不代表签署。',
    'Based on the template only. Roles are simulated. Notes do not constitute sign-off.'));
  lines.push('',tr('一、办理路径和责任','1. Route and responsibilities'));
  for(const s of stages){
    const assigned=fields.filter(f=>f.owner===s.id);
    const required=assigned.filter(f=>f.required);
    const title=step(s)+' · '+role(s);
    lines.push(title+' — '+tr('填写 '+assigned.length+' 项，必填 '+required.length+' 项','Fields '+assigned.length+', required '+required.length)
      +(assigned.length?' ('+exemplar(assigned)+')':''));
    if(s.kind==='receipt'){
      lines.push(tr('签收节点不支持直接退回。','Receipt does not support return.'));
      ask(title,tr('收件人发现缺件时，谁补齐、怎样重新签收？','If something is missing, who resolves it and how is receipt retried?'));
    }else if(s.id!=='draft'){
      const dest=step(owner(s.returnTo||'draft'));
      lines.push(tr('手动退回 → ','Manual return → ')+dest);
      const rules=(t.decisionRules??[]).filter(r=>r.stageId===s.id);
      for(const r of rules)lines.push(tr('条件退回 · ','Conditional return · ')+translate(fields.find(f=>f.id===r.fieldId).label)+' = '+r.equals+' → '+step(owner(r.returnTo)));
      if(!rules.length)ask(title+tr('仅配置了手动退回',' has manual return only'),
        tr('哪些情况必须退回？谁核对修改结果？','What must trigger a return? Who checks the correction?'));
      if(!required.length)ask(title+tr('没有必填项',' has no mandatory fields'),
        tr('允许不留意见直接通过吗？如需留痕，应填写哪一项？','Can approval proceed without a comment? What evidence is needed?'));
    }
    const earlier=stages.slice(0,stages.indexOf(s)).filter(other=>other.role.trim()===s.role.trim());
    if(earlier.length)ask(role(s)+' · '+[...earlier,s].map(step).join(' → '),
      tr('这些步骤能由同一个人办理吗？如需分开，谁复核？','May the same person handle these steps? Who independently checks them?'));
  }
  if(!fields.length)ask(tr('没有填写区','No fields'),tr('这是附件还是需要手工标记填写区？','Is this an attachment or should fields be marked manually?'));
  if(unnamed.length)ask(tr(unnamed.length+' 个默认名称','Default names: '+unnamed.length)+' · '+exemplar(unnamed),
    tr('哪些空格真正需要填写？对照表头核对名称和单位。','Which blanks need input? Check names and units against the headings.'));
  if(pending.length)ask(tr(pending.length+' 项未确认','Unconfirmed fields: '+pending.length)+' · '+exemplar(pending),
    tr('请业务负责人核对填写人、必填条件和原表位置。','Ask the process owner to check field ownership, requirements and placement.'));
  if(t.warnings?.length)ask(tr('导入提醒 ','Import warnings ')+t.warnings.length,
    tr('对照原件核对图形、符号和修订内容。','Compare graphics, symbols and revisions with the source.'));
  lines.push('',tr('二、待确认问题（自动提示）','2. Questions suggested by the template'));
  questions.forEach(({evidence,question},i)=>lines.push((i+1)+'. '+evidence+' — '+question));
  if(!questions.length)lines.push(tr('未触发上述检查，仍需现场核对。','No prompts triggered. A review is still required.'));
  lines.push('',tr('三、现场验收建议','3. Acceptance exercise'),
    tr('按上述路径逐步提交，确认每一步可填写的内容和最终归档记录。','Walk the route above. Check editable fields and the archived record.'));
  const review=stages.find(s=>s.kind==='review'||s.kind==='issue');
  if(review)lines.push(tr('在「'+step(review)+'」填写原因并退回到「'+step(owner(review.returnTo||'draft'))+'」，修改后重提，核对历史中的原因与修改记录。',
    'At '+step(review)+', give a reason and return to '+step(owner(review.returnTo||'draft'))+'. Correct and resubmit. Check the reason and changes in history.'));
  return {text:lines.join('\n'),questions};
}

export function storeMeeting(workspace,t,text) {
  const current=workspace.templates.find(x=>x.id===t.id);
  if(!current||current.version!==t.version||typeof text!=='string'||text.length>12000)
    throw Error('模板版本已变化或记录超长，请下载当前草稿后重新打开。');
  workspace.meetingNotes??=[];
  const previous=workspace.meetingNotes.find(x=>x.templateId===t.id);
  if(previous)Object.assign(previous,{version:t.version,text});
  else workspace.meetingNotes.push({templateId:t.id,version:t.version,text});
}
