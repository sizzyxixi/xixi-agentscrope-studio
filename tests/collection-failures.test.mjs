import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
registerHooks({ resolve(specifier, context, next) { return next(specifier.startsWith('.') && !/\.[a-z]+$/.test(specifier) && context.parentURL?.includes('/app/') ? `${specifier}.ts` : specifier, context); } });
const { collectionFailurePage, unresolvedCollectionFailures } = await import('../app/collection-failures.ts');
const { createCollectionTaskMocks } = await import('../app/product-collection-mocks.ts');

test('failure pagination shows disjoint pages and retains all matching records for export', () => {
  const tasks = createCollectionTaskMocks();
  const first = collectionFailurePage(tasks, '', 1, 10), second = collectionFailurePage(tasks, '', 2, 10);
  assert.equal(first.total, 18); assert.equal(first.pageCount, 2);
  assert.equal(first.items.length, 10); assert.equal(second.items.length, 8);
  assert.equal(first.start, 1); assert.equal(first.end, 10); assert.equal(second.start, 11); assert.equal(second.end, 18);
  assert.equal(first.filtered.length, 18);
  assert.equal(new Set([...first.items, ...second.items].map(row => row.key)).size, 18);
  assert.equal(collectionFailurePage(tasks, '', 1, 20).items.length, 18);
});

test('search, deletion and page size changes clamp the page and handle empty results', () => {
  const tasks = createCollectionTaskMocks();
  const search = collectionFailurePage(tasks, '  图片转存  ', 2, 10);
  assert.equal(search.page, 1); assert.equal(search.total, 5);
  const last = collectionFailurePage(tasks, '', 2, 10).items.map(row => row.key);
  const deleted = tasks.map(task => ({ ...task, results: task.results.map(result => ({ ...result, dismissed: last.some(key => key.endsWith(result.sourceId || result.input)) })) }));
  assert.equal(collectionFailurePage(deleted, '', 2, 10).page, 1);
  const empty = collectionFailurePage(tasks, '不存在的原因', 5, 10);
  assert.deepEqual([empty.start, empty.end, empty.page, empty.pageCount, empty.total], [0, 0, 1, 1, 0]);
  assert.equal(collectionFailurePage(tasks, '', -2, 0).page, 1);
});

test('latest successful or dismissed attempt suppresses stale failures for the same source', () => {
  const old = { id: 'old', source: '1688', createdAt: '2026-11-18T00:00:00Z', phase: 'done', duplicates: 0, results: [{ input: 'url', sourceId: '123', status: '失败', code: 'TIMEOUT', message: '超时' }] };
  const recent = { ...old, id: 'new', results: [{ ...old.results[0], status: '成功' }] };
  assert.equal(unresolvedCollectionFailures([recent, old]).length, 0);
  assert.equal(unresolvedCollectionFailures([{ ...old, results: [{ ...old.results[0], dismissed: true }] }, old]).length, 0);
  assert.equal(unresolvedCollectionFailures([{ ...old, results: [{ ...old.results[0], resolved: true }] }]).length, 0);
});
