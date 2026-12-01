import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { extname } from 'node:path';
registerHooks({ resolve(specifier, context, next) { return next(specifier.startsWith('.') && !extname(specifier) && context.parentURL?.includes('/app/') ? `${specifier}.ts` : specifier, context); } });
const { initialLinkImportState, restoreLinkImportState, selectLinkImportScenario, changeLinkImportSource, startLinkImport, cancelLinkImport, openLinkImportRecord } = await import('../app/link-import-state.ts');
const { createLinkImportScenario } = await import('../app/product-link-import-demo.ts');
const { linkCollectionResults } = await import('../app/link-collection-results.ts');

test('running preview preserves source, task identity and progress across a stored close/reopen snapshot', () => {
  for (const source of ['1688', 'Amazon']) {
    const state = selectLinkImportScenario(changeLinkImportSource(initialLinkImportState(), source), 'running');
    const restored = restoreLinkImportState(JSON.parse(JSON.stringify(state)));
    assert.deepEqual(restored, state);
    assert.equal(restored.task.phase, 'running');
    assert.equal(restored.task.source, source);
    assert.deepEqual(restored.task.results.map(row => row.status), ['成功', '采集中', '待采集']);
    assert.deepEqual(linkCollectionResults(restored.task), { total: 3, success: 1, failed: 0, failures: [] });
    restored.task.results[0].message = 'changed';
    assert.notEqual(restored.task.results[0].message, state.task.results[0].message);
  }
});

test('starting link collection keeps canonical input scope and does not call the collection service', () => {
  const original = globalThis.fetch;
  globalThis.fetch = () => { throw new Error('No collection service should be called'); };
  try {
    const state = initialLinkImportState();
    const input = '\n6945218330\nhttps://detail.1688.com/offer/6945218330.htm\ninvalid\n7284162059';
    const running = startLinkImport(state, input, 'current-task', '2026-11-20T10:00:00Z');
    assert.equal(running.task.id, 'current-task');
    assert.equal(running.task.duplicates, 1);
    assert.equal(running.scenario, 'running');
    assert.equal(running.inputs['1688'], input);
    assert.deepEqual(running.task.results.map(row => [row.inputLine, row.status]), [[2, '采集中'], [4, '失败'], [5, '待采集']]);
    assert.ok(running.task.results.every(row => !row.productId && !row.thumbnail && !row.title));
    assert.equal(state.task, null);
  } finally { globalThis.fetch = original; }
});

test('a running task cannot be restarted, switched to another source or overridden by history', () => {
  const running = startLinkImport(initialLinkImportState(), '6945218330', 'active', 'now');
  assert.strictEqual(startLinkImport(running, '7284162059', 'duplicate', 'later'), running);
  assert.strictEqual(changeLinkImportSource(running, 'Amazon'), running);
  assert.strictEqual(openLinkImportRecord(running, createLinkImportScenario('failed', 'Amazon')), running);
});

test('presentation controls can leave running progress for every preview state and return to it', () => {
  const running = startLinkImport(initialLinkImportState(), '6945218330', 'active', 'now');
  for (const scenario of ['initial', 'failed', 'partial', 'success']) {
    const preview = selectLinkImportScenario(running, scenario);
    assert.equal(preview.scenario, scenario);
    assert.deepEqual(preview.task, createLinkImportScenario(scenario, running.source));
    assert.deepEqual(preview.inputs, running.inputs);
    const resumed = selectLinkImportScenario(preview, 'running');
    assert.equal(resumed.task.phase, 'running');
    assert.deepEqual(restoreLinkImportState(JSON.parse(JSON.stringify(resumed))), resumed);
  }
  assert.equal(running.task.id, 'active');
  assert.equal(running.task.phase, 'running');
});

test('explicit cancellation clears progress and keeps both input drafts, including after restoration', () => {
  const state = { ...initialLinkImportState(), inputs: { '1688': '6945218330', Amazon: 'B0C7XK2M1P' } };
  const running = startLinkImport(state, state.inputs['1688'], 'first', 'now');
  const cancelled = restoreLinkImportState(JSON.parse(JSON.stringify(cancelLinkImport(running))));
  assert.equal(cancelled.task, null);
  assert.equal(cancelled.scenario, 'initial');
  assert.deepEqual(cancelled.inputs, state.inputs);
  assert.equal(running.task.phase, 'running');
  const restarted = startLinkImport(changeLinkImportSource(cancelled, 'Amazon'), cancelled.inputs.Amazon, 'second', 'later');
  assert.equal(restarted.task.id, 'second');
  assert.equal(restarted.task.source, 'Amazon');
  assert.equal(restarted.task.results.length, 1);
});

test('opening an existing failure uses its source and preserves the original record', () => {
  const task = createLinkImportScenario('partial', 'Amazon');
  const state = openLinkImportRecord(initialLinkImportState(), task);
  assert.equal(state.source, 'Amazon');
  assert.equal(state.scenario, null);
  state.task.results[0].message = 'changed';
  assert.notEqual(state.task.results[0].message, task.results[0].message);
});

test('empty and oversized input do not create tasks; invalid-only input shows a completed failure', () => {
  const state = initialLinkImportState();
  assert.throws(() => startLinkImport(state, '\n', 'empty', 'now'), /请先输入/);
  assert.throws(() => startLinkImport(state, Array.from({ length: 51 }, (_, i) => String(6945218330 + i)).join('\n'), 'many', 'now'), /50/);
  const invalid = startLinkImport(state, 'https://example.com/product/123', 'invalid', 'now');
  assert.equal(invalid.task.phase, 'done');
  assert.equal(linkCollectionResults(invalid.task).failed, 1);
  assert.equal(state.task, null);
});

test('old workspaces and malformed saved states safely initialize an empty link form', () => {
  for (const value of [undefined, null, {}, { version: 1 }, { ...initialLinkImportState(), source: 'Excel' }, { ...initialLinkImportState(), task: {} }, { ...initialLinkImportState(), scenario: 'unknown' }]) assert.deepEqual(restoreLinkImportState(value), initialLinkImportState());
});
