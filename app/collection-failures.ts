import { sourceIdentity, type CollectionTask } from './collection-service';

export function unresolvedCollectionFailures(tasks: CollectionTask[]) {
  const seen = new Set<string>();
  return tasks.flatMap(task => task.results.flatMap(result => {
    const key = sourceIdentity(task.source, result);
    if (seen.has(key)) return [];
    seen.add(key);
    return result.status === '失败' && !result.dismissed && !result.resolved ? [{ task, result, key }] : [];
  }));
}

export function collectionFailurePage(tasks: CollectionTask[], query: string, page: number, pageSize: number) {
  const keyword = query.trim().toLowerCase();
  const filtered = unresolvedCollectionFailures(tasks).filter(({ result, task }) =>
    `${result.input} ${result.code} ${result.message} ${task.source}`.toLowerCase().includes(keyword));
  const size = [10, 20, 50].includes(pageSize) ? pageSize : 10;
  const pageCount = Math.max(1, Math.ceil(filtered.length / size));
  const currentPage = Math.max(1, Math.min(pageCount, Math.floor(page) || 1));
  const start = (currentPage - 1) * size;
  return { filtered, items: filtered.slice(start, start + size), total: filtered.length, page: currentPage, pageSize: size, pageCount, start: filtered.length ? start + 1 : 0, end: Math.min(start + size, filtered.length) };
}
