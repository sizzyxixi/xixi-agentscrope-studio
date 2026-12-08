import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../public/operations-demo/feedback-remarks.js', import.meta.url), 'utf8');
function fixture(entries = new Map(), overrides = {}) {
  const sandbox = { Date, URLSearchParams, AbortSignal, window: {}, localStorage: { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) }, ...overrides };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  return sandbox.window.operationFeedbackRemarks;
}

test('remarks overwrite rather than append, stay isolated, persist, and can be cleared', async () => {
  const entries = new Map();
  const api = fixture(entries);
  assert.equal((await api.get('FB1')).remark, '');
  await api.update('FB1', '  首次跟进  ');
  await api.update('FB2', '另外一条');
  await api.update('FB1', '最新备注');
  const reloaded = fixture(entries);
  assert.equal((await reloaded.get('FB1')).remark, '最新备注');
  assert.equal((await reloaded.get('FB2')).remark, '另外一条');
  await reloaded.update('FB1', '   ');
  assert.equal((await reloaded.get('FB1')).remark, '');
  assert.equal((await reloaded.get('FB3')).remark, '');
});

test('unavailable or corrupt browser storage still allows the demo to edit and save', () => {
  const storageKey = 'moonclaw-feedback-remarks-v1';
  for (const raw of ['broken json', 'null', '[]', '{"FB1":null}']) {
    const api = fixture(new Map([[storageKey, raw]]));
    assert.equal(api.get('FB1').remark, '');
    api.update('FB1', '已跟进');
    assert.equal(api.get('FB1').remark, '已跟进');
  }
  const api = fixture(new Map(), { localStorage: {
    getItem: () => { throw new Error('unavailable'); },
    setItem: () => { throw new Error('quota'); },
  } });
  api.update('FB1', '当前页面备注');
  assert.equal(api.get('FB1').remark, '当前页面备注');
  api.update('FB1', '');
  assert.equal(api.get('FB1').remark, '');
  assert.throws(() => api.update('FB1', 'x'.repeat(2001)), /2000/);
});

test('signed-in accounts also use local demo remarks without making API requests', () => {
  const entries = new Map([['agentscope-studio-auth-mode-v1', 'real'], ['agentscope-studio-auth-v1', JSON.stringify({ token: 'fixture-token' })]]);
  const api = fixture(entries, { fetch: () => { assert.fail('The frontend demo must not call an API'); } });
  assert.equal(api.get('FB1').remark, '');
  api.update('FB1', '已联系用户');
  assert.equal(api.get('FB1').remark, '已联系用户');
  assert.equal(fixture(entries).get('FB1').remark, '已联系用户');
});
