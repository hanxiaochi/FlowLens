import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {feedbackServer} from './trial-feedback-server.mjs';

test('public feedback allows an explicit private submission and idempotent retry', async t => {
  const server = feedbackServer(':memory:');
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = 'http://127.0.0.1:' + server.address().port + '/public/trial-feedback';
  const headers = {Origin:'https://hanxiaochi.github.io','Content-Type':'application/json'};
  const payload = {id:randomUUID(), message:'试用留言'};
  const send = (body, override={}) => fetch(url,{method:'POST',headers:{...headers,...override},body:JSON.stringify(body)});
  assert.equal((await fetch(url,{method:'OPTIONS',headers})).headers.get('access-control-allow-origin'), headers.Origin);
  assert.equal((await fetch(url,{headers})).status,405);
  assert.equal((await send(payload,{Origin:'https://example.org'})).status,403);
  for (const body of [{...payload,workspace:{}},{...payload,message:'  '},{...payload,message:'x'.repeat(801)}]) assert.equal((await send(body)).status,400);
  const result = await send(payload);
  assert.equal(result.status,201); assert.deepEqual(await result.json(),{receipt:payload.id});
  assert.equal((await send(payload)).status,200);
  assert.equal((await send({...payload,message:'不同内容'})).status,409);
  assert.equal((await send({...payload,id:randomUUID()})).status,429);
});
