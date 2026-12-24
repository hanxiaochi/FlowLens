import {test} from 'node:test';
import assert from 'node:assert/strict';
import {offlineFile} from '../src/word-sheet.mjs';

test('export preserves Word text as data and keeps the offline renderer self-contained',()=>{
  const text='</script><b>林青 & "Alex"</b>\n📋';
  const data={title:text,fields:[{value:text}],events:[[text]],en:true};
  const html=offlineFile(data);
  assert.equal(html.match(/<\/script>/gi).length,1);
  assert.doesNotMatch(html,/<b>|https?:|fetch\(|localStorage|indexedDB|import\s/);
  const script=html.slice(html.indexOf('<script>')+8,html.indexOf('</script>'));
  const end=script.lastIndexOf('sheet(document.querySelector');
  const reExport=Function(script.slice(0,end)+'return offlineFile;')();
  assert.equal(reExport(data),html);
  const serialized=script.slice(end).split('("main"),')[1].slice(0,-2);
  assert.deepEqual(JSON.parse(serialized),data);
});
