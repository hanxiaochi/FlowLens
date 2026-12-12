import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const out=resolve(root,'dist');await mkdir(out,{recursive:true});
const files=['trial-en.js','trial-en.css','docs/examples/office-procurement.json','studio.js','studio.css','layout.css','forms.css','model.mjs','examples.mjs','scene.js','graph.js','export.mjs','deployment.mjs','layout.mjs','layout-ui.js','impact.mjs','diagrams.mjs','diagrams-ui.js','image-input.mjs','forms-ui.js','forms-docx.mjs','forms-field-names.mjs','forms-review.mjs','forms-review-ui.js','forms-model.mjs','forms-rules.mjs','forms-detail-ui.js','apps-handoff.mjs', 'apps-scenarios.mjs', 'apps-model.mjs', 'apps-requirements.mjs','trial-metrics.js','trial-feedback-ui.js','apps-ui.js','apps-delivery.js','apps-verify.mjs','apps-demo.mjs','forms-schema.mjs','forms-system.mjs','forms-delivery-ui.js','forms-acceptance.mjs','forms-verify.mjs','forms-store.mjs','forms-print.mjs','forms-demo.mjs'];
const write=async(name,text)=>{await mkdir(dirname(resolve(out,name)),{recursive:true});await writeFile(resolve(out,name),text);};
for(const name of files){let text=await readFile(resolve(root,name),'utf8');if(name==='forms-ui.js')text=text.replace("from '/forms-vendor/fflate.js'","from './forms-vendor/fflate.js'");await write(name,text);}
let html=await readFile(resolve(root,'studio.html'),'utf8');
html=html.replace('<head>','<head><meta name="flowlens-demo" content="public-offline"><meta name="description" content="从业务表单到审批流程，亲手体验一个系统如何工作。无需 API Key。">').replaceAll('href="/','href="./').replaceAll('src="/','src="./').replaceAll('"/vendor/','"./vendor/');
html=html.replace('所有业务运行均为可验证的本地模拟。','公开演示 · AI 已关闭 · 数据保存在当前浏览器，请导出备份。');
const preloads=['trial-en.js','trial-metrics.js','trial-feedback-ui.js','forms-review-ui.js','forms-review.mjs','forms-model.mjs','forms-store.mjs','forms-field-names.mjs','forms-docx.mjs','forms-rules.mjs','forms-schema.mjs','apps-model.mjs','apps-requirements.mjs','apps-scenarios.mjs','forms-acceptance.mjs','forms-vendor/fflate.js'];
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
  await copyFile(resolve(root,'docs',video),resolve(out,video));
}
const vendorFiles=['build/three.module.js','build/three.core.js','examples/jsm/controls/OrbitControls.js','examples/jsm/geometries/RoundedBoxGeometry.js','examples/jsm/environments/RoomEnvironment.js'];
for(const name of vendorFiles){await mkdir(dirname(resolve(out,'vendor',name)),{recursive:true});await copyFile(resolve(root,'node_modules/three',name),resolve(out,'vendor',name));}
await write('forms-vendor/fflate.js',await readFile(resolve(root,'node_modules/fflate/esm/browser.js'),'utf8'));
await write('THIRD_PARTY_NOTICES.md',await readFile(resolve(root,'THIRD_PARTY_NOTICES.md'),'utf8'));
await write('vendor/THREE-LICENSE.txt',await readFile(resolve(root,'node_modules/three/LICENSE'),'utf8'));
await write('forms-vendor/FFLATE-LICENSE.txt',await readFile(resolve(root,'node_modules/fflate/LICENSE'),'utf8'));
console.log('Public demo built in dist. No server, credentials, customer documents, or model endpoint included.');
