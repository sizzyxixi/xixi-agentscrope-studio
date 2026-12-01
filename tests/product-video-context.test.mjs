import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { extname } from 'node:path';
import test from 'node:test';
registerHooks({ resolve(specifier, context, next) { return next(specifier.startsWith('.') && !extname(specifier) && context.parentURL?.includes('/app/') ? `${specifier}.ts` : specifier, context); } });
const { productVideoContext, videoProductCards, videoProductKey } = await import('../app/product-video-context.ts');
const product = { id: 'p', name: '马克杯', cn_title: '陶瓷杯', skus: [{ id: 'white', code: 'CUP-W' }, { id: 'black', code: 'CUP-B' }] };
const media = ['shared', 'white', 'black', 'archived', 'other', 'placeholder', 'empty', 'video'].map(id => ({ id, name: id, type: id === 'video' ? 'video' : 'image', url: id === 'empty' ? '' : `/${id}.jpg`, placeholder: id === 'placeholder' }));
const links = media.map(item => ({ productId: item.id === 'other' ? 'other' : 'p', mediaId: item.id, skuIds: ['white', 'black'].includes(item.id) ? [item.id] : [], status: item.id === 'archived' ? '已归档' : '草稿' }));

test('video entry carries current product, selected SKUs and only applicable available images', () => {
  const before = structuredClone({ product, media, links });
  const context = productVideoContext(product, ['white', 'white'], links, media);
  assert.deepEqual(context.productIds, ['p']); assert.deepEqual(context.skuIds, ['white']);
  assert.deepEqual(context.mediaIds, ['white']); assert.match(context.prompt, /陶瓷杯/);
  assert.deepEqual(context.productImages, { [videoProductKey('p', 'white')]: ['white'] });
  assert.deepEqual({ product, media, links }, before);
  assert.deepEqual(productVideoContext(product, ['white', 'black'], links, media).mediaIds, ['white', 'black']);
  assert.deepEqual(productVideoContext(product, [], links, media).mediaIds, ['shared']);
});

test('video product components show a title for SPU, a code for each SKU and only their own thumbnail', () => {
  const spu = videoProductCards([product], ['p'], [], links, media);
  assert.deepEqual(spu.map(card => [card.label, card.image, card.skuId]), [['陶瓷杯', '/shared.jpg', undefined]]);
  const skus = videoProductCards([product], ['p'], ['white', 'black'], links, media);
  assert.deepEqual(skus.map(card => [card.label, card.image]), [['CUP-W', '/white.jpg'], ['CUP-B', '/black.jpg']]);
  assert.equal(new Set(skus.map(card => card.key)).size, 2);
  assert.equal(videoProductCards([product], ['p'], ['white'], links, []).length, 1);
  assert.equal(videoProductCards([product], ['p'], ['white'], links, [])[0].image, '');
  const deleted = { ...product, skus: [{ ...product.skus[0], deleted_at: 'now' }, product.skus[1]] };
  assert.deepEqual(videoProductCards([deleted], ['p'], ['white'], links, media), []);
  assert.throws(() => productVideoContext(deleted, ['white'], links, media), /已变更/);
});

test('video samples are independent playable references and never mutate product storage', async () => {
  const { createProductVideoSamples } = await import('../app/product-video-mocks.ts');
  const before = structuredClone({ product, links, media });
  const samples = createProductVideoSamples('p', 'white');
  assert.equal(samples.length, 2);
  assert.equal(new Set(samples.map(item => item.id)).size, 2);
  assert.ok(samples.every(item => item.type === 'video' && item.url.startsWith('/materials/garden.mp4') && item.poster));
  assert.notEqual(samples[0].id, createProductVideoSamples('p', 'black')[0].id);
  samples[0].name = '修改名称';
  assert.notEqual(createProductVideoSamples('p', 'white')[0].name, samples[0].name);
  assert.deepEqual({ product, links, media }, before);
});

test('multiple saved videos can be renamed or removed independently within one SKU', async () => {
  const { associateScopedMaterial, scopedProductMaterials, renameScopedProductMaterial, removeScopedProductMaterial } = await import('../app/scoped-product-materials.ts');
  const first = { id: 'clip-1', name: '展示视频', type: 'video', url: '/materials/garden.mp4#t=0,4', createdAt: '' };
  const second = { ...first, id: 'clip-2', name: '细节视频', url: '/materials/garden.mp4#t=4,8' };
  const files = [first, second];
  let associations = associateScopedMaterial([], product, first, 'white', 'one');
  associations = associateScopedMaterial(associations, product, second, 'white', 'two');
  associations = associateScopedMaterial(associations, product, first, 'black', 'sibling');
  const rows = scopedProductMaterials(product, associations, files, 'white');
  assert.equal(rows.filter(item => item.media.type === 'video').length, 2);
  const renamed = renameScopedProductMaterial(product, associations, files, rows[0], '新的展示名称', 'white');
  assert.equal(scopedProductMaterials(product, renamed.links, files, 'white')[0].name, '新的展示名称');
  assert.equal(scopedProductMaterials(product, renamed.links, files, 'black')[0].name, '展示视频');
  const removed = removeScopedProductMaterial(product, renamed.links, files, rows[1], 'white');
  assert.equal(scopedProductMaterials(product, removed.links, files, 'white').length, 1);
  assert.equal(files.length, 2);
});

test('deleted products and stale SKUs cannot be carried into creation; products without images still open a draft', () => {
  assert.throws(() => productVideoContext({ ...product, deleted_at: 'now' }, ['white'], links, media), /不可用/);
  assert.throws(() => productVideoContext(product, ['missing'], links, media), /已变更/);
  const context = productVideoContext(product, ['white'], links, []);
  assert.deepEqual(context.mediaIds, []); assert.deepEqual(context.productIds, ['p']);
});
