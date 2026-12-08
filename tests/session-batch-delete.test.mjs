import assert from 'node:assert/strict';
import test from 'node:test';
import { deleteSessionBatch } from '../app/session-batch-delete.ts';
const ready = id => ({id,status:'ready'});

test('partial failure only removes successful sessions and keeps failed and busy items', async () => {
  const requested = [], removed = [];
  const result = await deleteSessionBatch({
    sessions:[ready('ok'),ready('error'),{id:'running',status:'streaming'},{id:'approval',status:'waiting_approval'}],
    assertScope:() => {},
    deleteOne:async item => { requested.push(item.id); if (item.id === 'error') throw new Error('offline'); },
    onDeleted:ids => removed.push(...ids),
  });
  assert.deepEqual(requested,['ok','error']);
  assert.deepEqual(removed,['ok']);
  assert.deepEqual(result,{deleted:['ok'],failed:['error','running','approval']});
});

test('never launches more than five delete requests at once', async () => {
  let active = 0, peak = 0;
  const removed = [];
  const result = await deleteSessionBatch({
    sessions:Array.from({length:12},(_,i) => ready(String(i))),
    assertScope:() => {},
    deleteOne:async () => { active++; peak = Math.max(peak,active); await new Promise(resolve => setImmediate(resolve)); active--; },
    onDeleted:ids => removed.push(ids.length),
  });
  assert.equal(peak,5);
  assert.deepEqual(removed,[5,5,2]);
  assert.equal(result.deleted.length,12);
});

test('account switch stops later requests and prevents updates to the new account', async () => {
  let current = true;
  const requested = [], removed = [];
  await assert.rejects(deleteSessionBatch({
    sessions:Array.from({length:8},(_,i) => ready(String(i))),
    assertScope:() => { if (!current) throw new Error('account changed'); },
    deleteOne:async item => { requested.push(item.id); current = false; },
    onDeleted:ids => removed.push(...ids),
  }),/account changed/);
  assert.equal(requested.length,5);
  assert.deepEqual(removed,[]);
});
