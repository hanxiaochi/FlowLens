import test from 'node:test';
import assert from 'node:assert/strict';
import {access, readFile, readdir} from 'node:fs/promises';
import {resolve, dirname} from 'node:path';
import {createServer} from '../server.mjs';
import {browserAssets} from '../src/browser-assets.mjs';

test('relative documentation links and embedded previews resolve in the repository', async () => {
  const pages = ['README.md','README.en.md','CHANGELOG.md',
    ...(await readdir('docs',{recursive:true})).filter(name=>name.endsWith('.md')).map(name=>'docs/'+name)];
  for (const page of pages) {
    const markdown = await readFile(page,'utf8');
    for (const match of markdown.matchAll(/(?:\]\(|(?:src|href)=")([^"#)\s]+)/g)) {
      if (/^(https?:|mailto:|\/)/.test(match[1])) continue;
      const target = resolve(dirname(page),decodeURIComponent(match[1]));
      await assert.doesNotReject(access(target),page+' links to '+match[1]);
    }
  }
});

test('the studio still serves the documented public URLs after moving source files', async t => {
  const server=createServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base='http://127.0.0.1:'+server.address().port;
  for(const path of ['',...browserAssets.keys(),'forms-vendor/fflate.js']){
    const r=await fetch(base+'/'+path);
    assert.equal(r.status,200,path);
    assert.ok((await r.text()).length>0,path);
  }
  for(const path of ['src/team/team-store.mjs','tests/demo.test.mjs','server.mjs','package.json']){
    assert.equal((await fetch(base+'/'+path)).status,404,path);
  }
});
