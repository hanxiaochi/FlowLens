import {test} from 'node:test';
import assert from 'node:assert/strict';
import {listenOnce} from '../src/word-voice.mjs';
import {offlineFile} from '../src/word-sheet.mjs';
import {readReturn} from '../src/word-collect.mjs';

const result=(transcript,isFinal)=>Object.assign([{transcript}],{isFinal});
function setup(){
  let recognizer;
  class Engine{
    start(){recognizer=this;}
    stop(){this.stops=(this.stops||0)+1;}
    abort(){this.aborted=true;this.onend();}
  }
  const preview=[],out=[];
  const controls=listenOnce(Engine,'zh-CN',text=>preview.push(text),(...args)=>out.push(args));
  return {recognizer,controls,preview,out};
}

test('dictation replaces provisional words and only accepts final results once',()=>{
  const {recognizer:r,preview,out}=setup();
  assert.equal(r.lang,'zh-CN');
  assert.equal(r.continuous,false);
  r.onresult({results:[result('三楼',false)]});
  assert.deepEqual(out,[]);
  r.onresult({results:[result('三号楼',true),result('护栏松了',false)]});
  assert.deepEqual(out,[]);
  r.onresult({results:[result('三号楼',true),result('护栏松了两处',true)]});
  r.onresult({results:[result('迟到的结果',true)]});r.onend();
  assert.deepEqual(out,[['','三号楼护栏松了两处']]);
  assert.equal(preview.length,3);assert.ok(r.aborted);
});
test('stop, cancel, permission failure and silent end cannot replay a stale transcript',()=>{
  const first=setup();
  first.controls.stop();first.controls.stop();
  assert.equal(first.recognizer.stops,1);
  first.controls.cancel();
  first.recognizer.onresult({results:[result('提交',true)]});
  assert.deepEqual(first.out,[]);
  for(const code of ['not-allowed','network','audio-capture','no-speech']){
    const {recognizer:r,out}=setup();
    if(code!=='no-speech')r.onerror({error:code});
    r.onend();
    assert.deepEqual(out,[[code,'']]);assert.ok(r.aborted);
  }
  let status;
  listenOnce(class{start(){throw Error('unsupported');}},'zh-CN',()=>{},e=>status=e);
  assert.equal(status,'unavailable');
});
test('downloaded form embeds voice helpers and preserves only the form payload',()=>{
  const data={mode:'site',title:'Site',en:true,stage:0,events:[],
    blocks:[{type:'table',rows:[[{id:'a',blocks:[]}]]}],fields:[{id:'a',label:'Location',value:'Block 3'}]};
  const html=offlineFile(data);
  const helpers=html.slice(html.indexOf('<script>')+8,html.lastIndexOf('sheet(document.querySelector'));
  const [suggest,start,panel]=Function(helpers+'return [suggestFields,listenOnce,voicePanel];')();
  assert.equal(typeof start,'function');assert.equal(typeof panel,'function');
  assert.deepEqual(suggest('Location Block 5',data.fields),[{id:'a',value:'Block 5'}]);
  assert.deepEqual(readReturn(html),data);
});
