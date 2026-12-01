import type { CollectionTask } from './collection-service';

export const collectionMockVersion = 2;

/** Completed fixed examples never enter the collection worker or create catalog products. */
export function createCollectionTaskMocks(): CollectionTask[] {
  return [
    { id: 'LC-20261119-0004', source: '1688', createdAt: '2026-11-19T04:30:00Z', phase: 'done', duplicates: 0, results: Array.from({ length: 12 }, (_, index) => {
      const sourceId = String(8250196301 + index);
      const reasons = [
        { code: 'TIMEOUT', message: '采集超时，请稍后重试。' },
        { code: 'IMG_FAIL', message: '商品图片转存失败，请重新采集。' },
        { code: 'NOT_FOUND', message: '来源商品不存在或已下架，请核对链接。' },
      ];
      return { input: `https://detail.1688.com/offer/${sourceId}.html`, inputLine: index + 1, sourceId, sourceSite: '1688.com', status: '失败' as const, ...reasons[index % reasons.length], retries: index % 3 === 2 ? 0 : 1 };
    }) },
    { id: 'LC-20261119-0003', source: '1688', createdAt: '2026-11-19T03:20:00Z', phase: 'done', duplicates: 1, results: [
      { input: 'https://detail.1688.com/offer/840020550702.html', inputLine: 1, sourceId: '840020550702', sourceSite: '1688.com', status: '成功', code: '', message: '商品资料与图片已入库' },
      { input: 'https://detail.1688.com/offer/7284162059.html', inputLine: 2, sourceId: '7284162059', sourceSite: '1688.com', status: '失败', code: 'TIMEOUT', message: '采集超时，请稍后重试。', retries: 1 },
      { input: 'https://detail.1688.com/offer/7638091452.html', inputLine: 3, sourceId: '7638091452', sourceSite: '1688.com', status: '失败', code: 'NOT_FOUND', message: '来源商品不存在或已下架，请核对链接。', retries: 0 },
    ] },
    { id: 'EX-20261119-0002', source: 'Excel', createdAt: '2026-11-19T02:40:00Z', phase: 'done', duplicates: 0, results: [
      { input: '秋季商品导入.xlsx · 第 2 行', inputLine: 2, sourceId: 'EX-20261119-0002:2', status: '成功', code: '', message: '商品已入库' },
      { input: '秋季商品导入.xlsx · 第 3 行', inputLine: 3, sourceId: 'EX-20261119-0002:3', status: '成功', code: '', message: '商品已入库' },
      { input: '秋季商品导入.xlsx · 第 4 行', inputLine: 4, sourceId: 'EX-20261119-0002:4', status: '失败', code: 'IMG_FAIL', message: '主图链接无法访问，请更新图片链接后重新导入。', retries: 1 },
      { input: '秋季商品导入.xlsx · 第 5 行', inputLine: 5, sourceId: 'EX-20261119-0002:5', status: '失败', code: 'DATA_INCOMPLETE', message: 'SKU 货号为空，请补充后重新导入。' },
    ] },
    { id: 'IC-20261118-0004', source: '识图', createdAt: '2026-11-18T08:10:00Z', phase: 'done', duplicates: 0, results: [
      { input: '陶瓷杯主图.jpg', sourceId: 'IC-20261118-0004:1', status: '成功', code: '', message: '已确认资料并保存商品' },
    ] },
    { id: 'LC-20261118-0002', source: '1688', createdAt: '2026-11-18T07:30:00Z', phase: 'done', duplicates: 0, results: [
      { input: 'https://example.com/product/123', inputLine: 1, sourceId: '', status: '失败', code: 'LINK_INVALID', message: '无法识别商品链接，请使用标准 1688 商品链接或商品编号。' },
      { input: 'https://detail.1688.com/offer/8165074291.html', inputLine: 2, sourceId: '8165074291', sourceSite: '1688.com', status: '失败', code: 'IMG_FAIL', message: '商品图片转存失败，请重新采集。', retries: 1 },
    ] },
    { id: 'LC-20261118-0001', source: '1688', createdAt: '2026-11-18T02:15:00Z', phase: 'done', duplicates: 2, results: [
      { input: 'https://detail.1688.com/offer/6945218330.html', inputLine: 1, sourceId: '6945218330', sourceSite: '1688.com', status: '成功', code: '', message: '商品资料与图片已入库' },
      { input: 'https://detail.1688.com/offer/7135602849.html', inputLine: 2, sourceId: '7135602849', sourceSite: '1688.com', status: '成功', code: '', message: '商品资料与图片已入库' },
    ] },
  ];
}

/** Seed records once, retaining real tasks, dismissed failures and deliberate later removals. */
export function initializeCollectionTaskMocks(saved?: { collectionMockVersion?: number; collectionTasks?: CollectionTask[] } | null): CollectionTask[] {
  const existing = saved?.collectionTasks ?? [];
  if ((saved?.collectionMockVersion ?? 0) >= collectionMockVersion) return existing;
  const ids = new Set(existing.map(task => task.id));
  return [...existing, ...createCollectionTaskMocks().filter(task => !ids.has(task.id))].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
