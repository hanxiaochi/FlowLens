import test from 'node:test';
import assert from 'node:assert/strict';
import {cardDate,cardSummary,fitPhoto,wrapNote} from '../src/card.mjs';

test('card highlights only literal site details, never an invented deadline or recipient',()=>{
  const summary=cardSummary('三号楼二层，临边护栏松了两处，让木工班明天下午五点前修好。');
  assert.deepEqual(summary,[
    {id:'位置',value:'三号楼二层'},
    {id:'负责人',value:'木工班'},
    {id:'整改期限',value:'明天下午五点前'}
  ]);
  assert.deepEqual(cardSummary('护栏松了两处，负责人待定。'),[]);
  assert.deepEqual(cardSummary('漏水，张师傅不负责，改成水电组。'),[]);
  assert.deepEqual(cardSummary('没看清。'),[]);
  assert.deepEqual(cardSummary('两处积水，张师傅负责。'),[{id:'负责人',value:'张师傅'}]);
});

test('card uses local creation time and keeps the whole picture in view',()=>{
  assert.equal(cardDate(new Date(2027,0,3,7,2)),'2027-01-03 07:02');
  for(const [w,h] of [[1,1],[1920,1080],[1080,1920],[1000,6000],[720,960],[3840,2160]]){
    const box=fitPhoto(w,h);
    assert.ok(box.x>=0&&box.x+box.width<=1080&&box.height<=1420);
    assert.ok(Math.abs(box.width-box.height*w/h)<=Math.max(1,w/h));
  }
});

test('long descriptions wrap intact, preserving newlines, Chinese, emoji and literal markup',()=>{
  const measure=text=>Array.from(text).length;
  const text='东侧🔧栏杆松动，2号楼'.repeat(10)+'<script>';
  const lines=wrapNote(text,8,measure);
  assert.equal(lines.join(''),text);
  assert.ok(lines.every(line=>line.isWellFormed()&&measure(line)<=8));
  assert.deepEqual(wrapNote('  西侧\r\n\n需修补。 ',10,measure),['西侧','','需修补。']);
  assert.deepEqual(wrapNote('甲👷🏽‍♀️乙',1,measure),['甲','👷🏽‍♀️','乙']);
});
