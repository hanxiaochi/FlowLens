import {zipSync} from './forms-vendor/fflate.js';
import {collectReturns,eligible,selectRow,returnWorkbook} from './word-collect.mjs';

export function mountCollection(host,en){
  const t=(zh,eng)=>en?eng:zh;
  const el=(tag,text)=>{
    const n=document.createElement(tag);
    if(text!=null)n.textContent=text;
    return n;
  };
  const picker=el('input'),choose=el('button',t('选择回收文件','Choose returned files'));
  picker.type='file';picker.accept='.html';picker.multiple=true;picker.hidden=true;
  const report=el('div'),notice=el('p'),details=el('details');
  notice.setAttribute('role','status');
  const title=el('summary',t('已收回多份网页？汇总成 Excel','Collect returned forms in Excel'));
  details.append(title,el('p',t('从电脑多选一页表下载的 HTML 副本。只在本机读取数据，不运行文件。每次选择会替换当前清单。','Select HTML copies downloaded from OnePage. Files are read locally without running them. A new selection replaces the list.')),
    choose,picker,notice,report);
  host.append(details);
  choose.onclick=()=>picker.click();
  const reasons={
    format:t('无法识别或记录损坏','Unknown or damaged file'),
    invalidValue:t('填写格式错误','Invalid field format'),
    length:t('内容超过 Excel 长度限制','Excel length limit exceeded'),
    missing:t('缺少必填内容','Incomplete response'),
    draft:t('草稿或已退回','Draft or returned'),
    older:t('已有后续版本','Superseded'),
    duplicate:t('重复副本','Duplicate copy'),
    conflict:t('版本冲突，请核对后选一份','Conflicting versions. Choose one.')
  };
  const stages=[t('填写中','Draft'),t('待复核','In review'),t('已复核','Reviewed')];
  function preview(group,area){
    const status=el('strong'),download=el('button',t('导出 Excel','Download Excel'));
    const wrap=el('div'),table=el('table'),checks=[];
    wrap.className='response-scroll';wrap.tabIndex=0;
    status.setAttribute('role','status');
    const head=table.createTHead().insertRow();
    for(const name of [t('选用','Use'),t('来源文件','File'),t('状态与版本','Status and version'),...group.labels.slice(0,40)]){
      head.append(el('th',name));
    }
    const body=table.createTBody();
    function refresh(){
      for(const [r,box] of checks)box.checked=r.selected;
      const n=group.rows.filter(r=>r.selected).length;
      download.disabled=!n;
      status.textContent=t('已选 ','Selected ')+n+' / '+group.rows.length;
    }
    for(const r of group.rows){
      const tr=body.insertRow(),box=el('input');
      box.type='checkbox';box.setAttribute('aria-label',r.name);box.disabled=!eligible(r);
      box.onchange=()=>{selectRow(group,r,box.checked);refresh();};
      checks.push([r,box]);tr.insertCell().append(box);
      tr.insertCell().textContent=r.name;
      const state=tr.insertCell();
      state.textContent=stages[r.stage]+' · v'+(r.history.length+1);
      if(r.reason)state.append(el('br'),el('strong',reasons[r.reason]));
      for(const value of r.values.slice(0,40))tr.insertCell().textContent=value;
    }
    wrap.append(table);
    const controls=el('div');controls.className='response-controls';
    const error=el('p');error.setAttribute('role','alert');
    download.onclick=()=>{
      try{
        const bytes=zipSync(returnWorkbook(group,en),{level:3});
        const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
        const link=el('a');link.href=url;link.download=group.title.replace(/[\\/:*?"<>|]/g,'_').slice(0,70)+t('-汇总','-responses')+'.xlsx';
        link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);error.textContent='';
      }catch{error.textContent=t('无法导出。请减少选中份数，并检查超长内容。','Cannot export. Try fewer files and check long values.');}
    };
    controls.append(status,download);
    area.replaceChildren(el('p',t('默认选中已复核的最新副本。待复核可手选，草稿、重复和旧版不导出。按回执历史识别版本，请另行核对重复填报。','Only the latest reviewed copies are preselected. Pending reviews are optional. Drafts, duplicates and older copies are excluded. Check independent submissions for repeat entries.')),wrap,controls,error);
    if(group.labels.length>40)area.insertBefore(el('p',t('仅预览前 40 个填写区，导出包含所有填写区。','Preview shows the first 40 fields. Export includes all fields.')),wrap);
    refresh();
  }
  picker.onchange=async()=>{
    const files=[...picker.files];picker.value='';
    if(!files.length)return;
    report.replaceChildren();
    if(files.length>200||files.reduce((s,f)=>s+f.size,0)>32*1024*1024){
      notice.textContent=t('请分批选择，每次不超过 200 份、共 32 MB。','Choose up to 200 files and 32 MB in total.');return;
    }
    choose.disabled=true;
    notice.textContent=t('正在核对文件…','Checking files…');
    try{
      const items=[];
      for(const file of files){
        try{items.push({name:file.name,html:await file.text()});}
        catch{items.push({name:file.name,html:''});}
      }
      const {groups,invalid}=collectReturns(items);
      notice.textContent=t('已检查 '+files.length+' 份，分为 '+groups.length+' 组，无法使用 '+invalid.length+' 份。不同表式分开导出。',
        files.length+' files checked. '+groups.length+' groups, '+invalid.length+' unusable. Export each layout separately.');
      for(const item of invalid)report.append(el('p',item.name+' · '+reasons[item.reason]));
      if(!groups.length)return;
      const select=el('select'),area=el('div');
      select.setAttribute('aria-label',t('选择汇总表式','Select form layout'));
      groups.forEach((g,i)=>select.add(new Option((i+1)+' · '+g.title+' ('+g.rows.length+')',i)));
      select.onchange=()=>preview(groups[select.selectedIndex],area);
      report.append(select,area);select.onchange();
    }catch{
      report.replaceChildren();notice.textContent=t('无法预览，请减少文件数量后重试。','Preview failed. Try fewer files.');
    }finally{choose.disabled=false;}
  };
}
