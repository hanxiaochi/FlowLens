import {initCard,renderCard,fitPhoto,wrapNote,cardDate,cardSummary} from '../src/card.mjs';
import {suggestFields} from '../src/word-dictation.mjs';
import {listenOnce} from '../src/word-voice.mjs';
import {browserAssets} from '../src/browser-assets.mjs';
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const out=resolve(root,'dist');await mkdir(out,{recursive:true});
const files = new Map([
  ...browserAssets,
  ...['word.html','word.css','word.js','word-sheet.mjs','word-voice.mjs','word-dictation.mjs','word-collect.mjs','word-collect-ui.js','workbook.mjs'].map(name=>[name,'src/'+name]),
  ['trial-en.js','src/trial-en.js'],
  ['trial-en.css','src/trial-en.css'],
  ['docs/examples/office-procurement.json','docs/examples/office-procurement.json']
]);
const write=async(name,text)=>{await mkdir(dirname(resolve(out,name)),{recursive:true});await writeFile(resolve(out,name),text);};
// Embed only the functions needed by the pocket card. The same file runs from disk.
const card=await readFile(resolve(root,'src/card.html'),'utf8');
const helpers=[suggestFields,listenOnce,cardSummary,cardDate,wrapNote,fitPhoto,renderCard,initCard].map(f=>f.toString()).join('\n');
await write('card.html',card.replace('<!-- card-script -->',()=>'<script>\n'+helpers+'\ninitCard();\n</script>'));
for (const [name,source] of files) {
  let text = await readFile(resolve(root,source),'utf8');
  // The public distribution is flat and may be hosted under a project subpath.
  if (name==='studio.js') text=text.replace("from '../forms-ui.js'","from './forms-ui.js'");
  if (name==='forms-ui.js') text=text.replace("from '/forms-vendor/fflate.js'","from './forms-vendor/fflate.js'");
  await write(name,text);
}
let html=await readFile(resolve(root,'src/studio/studio.html'),'utf8');
html=html.replace('<head>','<head><meta name="flowlens-demo" content="public-offline"><meta name="description" content="从业务表单到审批流程，亲手体验一个系统如何工作。无需 API Key。">').replaceAll('href="/','href="./').replaceAll('src="/','src="./').replaceAll('"/vendor/','"./vendor/');
html=html.replace('所有业务运行均为可验证的本地模拟。','公开演示 · AI 已关闭 · 数据保存在当前浏览器，请导出备份。');
const preloads=['apps-batch-ui.js','apps-links.mjs','apps-links-ui.js','trial-en.js','trial-metrics.js','trial-feedback-ui.js','forms-review-ui.js','forms-review.mjs','forms-model.mjs','forms-store.mjs','forms-field-names.mjs','forms-docx.mjs','forms-rules.mjs','forms-schema.mjs','apps-model.mjs','apps-requirements.mjs','apps-scenarios.mjs','forms-acceptance.mjs','forms-vendor/fflate.js'];
html=html.replace('<head>',`<head><script>
if(new URLSearchParams(location.search).get('lang')==='en'){
  for(const file of ${JSON.stringify(preloads)}){
    const hint=document.createElement('link');hint.rel='modulepreload';hint.href='./'+file;document.head.append(hint);
  }
}
</script>`);
html=html.replace('<body>', `<body><script>if(new URLSearchParams(location.search).get('lang')==='en')document.body.hidden=true;</script>`);
html=html.replace('<script type="module" src="./studio.js"></script>',`<script type="module">
if(new URLSearchParams(location.search).get('lang')==='en'){
  document.body.replaceChildren();document.body.hidden=false;
  document.querySelectorAll('link[rel=stylesheet]').forEach(link=>link.remove());
  const style=document.createElement('link');style.rel='stylesheet';style.href='./trial-en.css';document.head.append(style);
  document.documentElement.lang='en';
  const loading=document.createElement('p');loading.setAttribute('role','status');
  loading.textContent='FlowLens · Opening the workflow lab…';
  const retry=document.createElement('button');retry.textContent='Reload';retry.onclick=()=>location.reload();
  document.body.append(loading,retry);
  try{await import('./trial-en.js');}
  catch{loading.textContent='Could not load the workflow lab. Check your connection and retry.';document.body.replaceChildren(loading,retry);}
}else await import('./studio.js');
</script>`);
await write('index.html',html);await write('.nojekyll','');
for(const lang of ['en','zh']){
  const video='inspection-'+lang+'.mp4';
  await copyFile(resolve(root,'docs/videos',video),resolve(out,video));
}
const vendorFiles=['build/three.module.js','build/three.core.js','examples/jsm/controls/OrbitControls.js','examples/jsm/geometries/RoundedBoxGeometry.js','examples/jsm/environments/RoomEnvironment.js'];
for(const name of vendorFiles){await mkdir(dirname(resolve(out,'vendor',name)),{recursive:true});await copyFile(resolve(root,'node_modules/three',name),resolve(out,'vendor',name));}
await write('forms-vendor/fflate.js',await readFile(resolve(root,'node_modules/fflate/esm/browser.js'),'utf8'));
await write('THIRD_PARTY_NOTICES.md',await readFile(resolve(root,'THIRD_PARTY_NOTICES.md'),'utf8'));
await write('vendor/THREE-LICENSE.txt',await readFile(resolve(root,'node_modules/three/LICENSE'),'utf8'));
await write('forms-vendor/FFLATE-LICENSE.txt',await readFile(resolve(root,'node_modules/fflate/LICENSE'),'utf8'));
console.log('Public demo built in dist. No server, credentials, customer documents, or model endpoint included.');
