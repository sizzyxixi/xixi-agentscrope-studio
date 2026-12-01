import assert from 'node:assert/strict';
import test from 'node:test';
import { collectionMockVersion, createCollectionTaskMocks, initializeCollectionTaskMocks } from '../app/product-collection-mocks.ts';
import { linkCollectionResults } from '../app/link-collection-results.ts';

test('record examples cover complete success, partial failures, complete failures and import sources', () => {
  const tasks = createCollectionTaskMocks();
  assert.equal(new Set(tasks.map(task => task.id)).size, tasks.length);
  assert.ok(['1688', 'Excel', '识图'].every(source => tasks.some(task => task.source === source)));
  const results = tasks.map(linkCollectionResults);
  assert.ok(results.some(result => result.success > 0 && result.failed === 0));
  assert.ok(results.some(result => result.success > 0 && result.failed > 0));
  assert.ok(results.some(result => result.success === 0 && result.failed > 0));
  for (const task of tasks) {
    assert.equal(task.phase, 'done');
    assert.ok(Number.isFinite(Date.parse(task.createdAt)));
    assert.equal(linkCollectionResults(task).total, task.results.length);
    for (const row of task.results) if (row.status === '失败') {
      assert.ok(row.input && row.code && row.message);
      assert.equal(row.productId, undefined); assert.equal(row.title, undefined); assert.equal(row.thumbnail, undefined);
    }
  }
});

test('record initialization preserves existing tasks and dismissed failures without duplicates or resurrection', () => {
  const initial = initializeCollectionTaskMocks();
  const custom = { ...initial[0], id: 'user-task', createdAt: '2026-11-19T05:00:00Z' };
  const dismissed = { ...initial[0], results: initial[0].results.map(row => ({ ...row, dismissed: true })) };
  const migrated = initializeCollectionTaskMocks({ collectionTasks: [custom, dismissed] });
  assert.equal(migrated.length, initial.length + 1);
  assert.strictEqual(migrated[0], custom);
  assert.strictEqual(migrated.find(task => task.id === dismissed.id), dismissed);
  const saved = { collectionMockVersion, collectionTasks: migrated.slice(1) };
  assert.strictEqual(initializeCollectionTaskMocks(saved), saved.collectionTasks);
  assert.deepEqual(initializeCollectionTaskMocks({ collectionMockVersion, collectionTasks: [] }), []);
  initial[0].results[0].message = 'local change';
  assert.notEqual(createCollectionTaskMocks()[0].results[0].message, 'local change');
});
