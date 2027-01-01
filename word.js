import {parseWordXML,extractDocumentXML} from './forms-docx.mjs';
import {tableCoordinates,headerNames} from './forms-field-names.mjs';
import {unzipSync} from './forms-vendor/fflate.js';
import {trialConsent,countTrial} from './trial-metrics.js';
import {mountCollection} from './word-collect-ui.js';
import {sheet} from './word-sheet.mjs';
import {openTrialFeedback} from './trial-feedback-ui.js';

const $=id=>document.getElementById(id);
const en=new URLSearchParams(location.search).get('lang')==='en';
const t=(zh,eng)=>en?eng:zh;
if(en){
  document.documentElement.lang='en';
  document.title='Word to offline form · FlowLens';
  $('lang').href='?lang=zh';
  for(const [id,value] of Object.entries({
    brand:'OnePage',lang:'中文',headline:'Turn a Word table into a fillable file.',
    intro:'Pick a .docx with blank cells. Download a form you can send to a colleague. No account, no document upload.',
    pick:'Choose Word file',demo:'Try an example',limits:'Or drop a file here · Up to 25 MB · Body text and tables only',
    example:'Equipment loan',who:'Name',person:'Alex',what:'Equipment',device:'Camera × 1',when:'Due',feedback:'Feedback',
    privacy:'Use redacted documents. Check images, revisions and complex layouts against the original.'
  }))$(id).textContent=value;
}
if(en){
  $('site-link').textContent='On site? Try voice input →';
  $('site-link').href='?example=site&lang=en';
}
mountCollection($('collection'),en);
const leave=()=>!window.onbeforeunload||confirm(t('放弃未下载的修改？','Discard unsaved changes?'));
function show(xml,name){
  const parsed=parseWordXML(xml,{name});
  const forms=parsed.templates.filter(f=>f.fields.length);
  if(!forms.length)throw Error();
  if(!leave())return false;
  window.onbeforeunload=null;
  const picker=document.createElement('select');
  picker.id='picker';picker.setAttribute('aria-label',t('选择表单','Choose form'));
  for(const [i,form] of forms.entries()){
    picker.add(new Option((i+1)+' · '+form.title+' ('+form.fields.length+')',i));
    const byId=new Map(form.fields.map(f=>[f.id,f]));
    for(const b of form.blocks.filter(x=>x.type==='table')){
      const grid=tableCoordinates(b);
      const first=grid.findIndex(row=>row.some(({cell})=>byId.has(cell.id)));
      if(first>0)for(const c of headerNames(grid,form.fields,first-1,grid.length-1)){
        if(c.suggested)byId.get(c.id).label=en?c.name.split(' · 第')[0]+' '+c.row:c.name;
      }
    }
    for(const f of form.fields){
      if(en)f.label=f.label.replace(/^填写区 /,'Field ');
      f.value='';
    }
  }
  const area=document.createElement('article');
  $('result').replaceChildren(...(forms.length>1?[picker]:[]),area);
  const draw=()=>{
    const form=forms[picker.selectedIndex];
    $('status').textContent=(en?form.fields.length+' editable cells. Review before sharing.':'识别出 '+form.fields.length+' 个填写区，分享前请核对。')+
      (parsed.warnings.length?t(' 原文有图片、修订或特殊元素，可能缺失。',' Some drawings, revisions or special elements may be missing.'):'');
    sheet(area,form.state??={en,title:form.title,blocks:form.blocks,fields:form.fields,events:[],stage:0},true);
  };
  picker.onchange=()=>{if(window.onbeforeunload){alert(t('请先下载当前表单。','Download the current form first.'));picker.value=picker.dataset.prev;return;}picker.dataset.prev=picker.value;draw();};
  picker.dataset.prev='0';
  draw();$('status').scrollIntoView({block:'start'});return true;
}
function example(){
  const rows=en?[['Borrower','','Department',''],['Equipment','','Quantity',''],['Loan date','','Return date',''],['Purpose','','Contact','']]:
    [['借用人','','部门',''],['设备名称','','数量',''],['借用日期','','归还日期',''],['用途','','联系方式','']];
  const p=s=>'<w:p><w:r><w:t>'+s+'</w:t></w:r></w:p>';
  const table=rows.map(row=>'<w:tr>'+row.map(v=>'<w:tc>'+p(v)+'</w:tc>').join('')+'</w:tr>').join('');
  show('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+p($('example').textContent)+'<w:tbl>'+table+'</w:tbl></w:body></w:document>','sample.docx');
}
async function load(file){
  if(!file||$('pick').disabled)return;
  $('pick').disabled=$('demo').disabled=true;
  try{
    if(!/\.docx$/i.test(file.name)||file.size>25*1024*1024)throw Error();
    if(show(extractDocumentXML(new Uint8Array(await file.arrayBuffer()),unzipSync),file.name))countTrial('import');
  }catch{
    $('status').textContent=t('没能转换。请使用 25 MB 以内、未加密且有空白表格单元格的 .docx。原预览未替换。','Could not convert. Choose an unencrypted .docx up to 25 MB with blank table cells. The previous preview stays open.');
    $('status').scrollIntoView({block:'nearest'});
  }finally{$('pick').disabled=$('demo').disabled=false;}
}
$('pick').disabled=$('demo').disabled=false;
$('pick').onclick=()=>$('file').click();
$('file').onchange=()=>{load($('file').files[0]);$('file').value='';};
$('demo').onclick=example;
document.querySelector('footer').append(trialConsent(en));
$('feedback').onclick=()=>openTrialFeedback(en);
document.ondragover=e=>{e.preventDefault();$('drop').classList.add('over');};
document.ondragleave=()=>$('drop').classList.remove('over');
document.ondrop=e=>{e.preventDefault();$('drop').classList.remove('over');load(e.dataTransfer.files[0]);};
// Short field form for a link shared in a work group. No Word upload needed.
function siteForm(){
  const title=t('现场整改记录','Site issue report');
  document.title=title+' · '+$('brand').textContent;
  document.body.classList.add('site-page');
  $('lang').href+='&example=site';
  $('privacy').textContent=t('请先到安全处操作。关闭前记得复制消息或下载副本。','Move somewhere safe before using the form. Copy the message or download your work before closing.');
  const home=document.createElement('a');
  home.href=en?'?lang=en':'word.html';
  home.textContent=t('‹ 一页表','‹ OnePage');
  document.querySelector('header b').replaceWith(home);
  document.ondrop=document.ondragover=document.ondragleave=null;
  const fields=(en?['Location','Issue','Quantity','Assigned to','Deadline']:['位置','问题','数量','负责人','整改期限'])
    .map((label,i)=>({id:'v'+i,label,value:'',required:i<2,...(i===2?{kind:'integer'}:{})}));
  const rows=fields.map((f,i)=>[
    {id:'k'+i,text:f.label,colspan:1,rowspan:1,blocks:[{type:'paragraph',text:f.label}]},
    {id:f.id,text:'',colspan:1,rowspan:1,blocks:[]}
  ]);
  const area=document.createElement('article');
  $('result').replaceChildren(area);
  sheet(area,{en,mode:'site',title,blocks:[{type:'table',rows,grid:[30,70]}],fields,events:[],stage:0});
}
const entry=new URLSearchParams(location.search).get('example');
if(entry==='site')siteForm();
else if(entry==='1')example();
