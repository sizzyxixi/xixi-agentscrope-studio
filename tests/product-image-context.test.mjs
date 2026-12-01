import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { extname } from 'node:path';
import test from 'node:test';
registerHooks({ resolve(specifier, context, next) { return next(specifier.startsWith('.') && !extname(specifier) && context.parentURL?.includes('/app/') ? `${specifier}.ts` : specifier, context); } });
const { productImageContext } = await import('../app/product-image-context.ts');
const product = { id: 'p', skus: [{ id: 'one' }, { id: 'two' }] };
const media = [{ id: 'common', type: 'image', url: '/common.jpg' }, { id: 'one', type: 'image', url: '/one.jpg' }, { id: 'video', type: 'video', url: '/video.mp4' }];
const links = [{ productId: 'p', mediaId: 'common', skuIds: [] }, { productId: 'p', mediaId: 'one', skuIds: ['one'] }, { productId: 'p', mediaId: 'video', skuIds: [] }];

test('quoting a product image keeps its exact group and selected image, without broadening to sibling SKUs', () => {
  const before = structuredClone({ product, media, links });
  assert.deepEqual(productImageContext(product, 'one', 'one', links, media), { productIds: ['p'], skuIds: ['one'], mediaIds: ['one'] });
  assert.deepEqual(productImageContext(product, 'common', undefined, links, media), { productIds: ['p'], skuIds: ['one', 'two'], mediaIds: ['common'] });
  assert.deepEqual({ product, media, links }, before);
});

test('unavailable, unlinked, wrong-scope and video references cannot enter the image composer', () => {
  for (const run of [
    () => productImageContext(product, 'one', 'two', links, media),
    () => productImageContext(product, 'one', undefined, links, media),
    () => productImageContext(product, 'video', undefined, links, media),
    () => productImageContext(product, 'common', undefined, [], media),
    () => productImageContext(product, 'common', undefined, links, []),
    () => productImageContext(product, 'common', undefined, links, media.map(item => ({ ...item, placeholder: true }))),
    () => productImageContext({ ...product, deleted_at: 'now' }, 'common', undefined, links, media),
    () => productImageContext(product, 'one', 'deleted', links, media),
    () => productImageContext(product, 'one', 'one', links.map(item => ({ ...item, status: '已归档' })), media),
  ]) assert.throws(run);
});
