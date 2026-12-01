import assert from 'node:assert/strict';
import test from 'node:test';
import { imageScene, productDetailGalleryImages, productImages } from '../app/product-images.ts';

const media = [
  { id: 'shared', type: 'image', name: '共用图片', url: '/shared.jpg' },
  { id: 'white', type: 'image', name: '白色细节', url: '/white.jpg' },
  { id: 'black', type: 'image', name: '黑色', url: '/black.jpg' },
  { id: 'video', type: 'video', name: '视频', url: '/video.mp4' },
  { id: 'placeholder', type: 'image', name: '占位图', url: '/mock.jpg', placeholder: true },
];
const link = (id, skuIds = [], usage = '主图') => ({ id, productId: 'p', mediaId: id, skuIds, usage, status: '草稿' });
const links = [link('shared'), link('white', ['white'], '细节参考'), link('black', ['black']), link('video'), link('placeholder'), link('missing')];

test('detail gallery keeps the cover first and combines source and linked pictures without duplicates', () => {
  const product = { id: 'p', main_image: ' /shared.jpg ', images: JSON.stringify([{ image_name: '重复主图', url: '/shared.jpg' }, { image_name: '包装', url: '/package.jpg' }, '/white.jpg']), skus: [{ id: 'white' }] };
  const before = JSON.stringify({ product, links, media });
  assert.deepEqual(productDetailGalleryImages(product, links, media), [
    { url: '/shared.jpg', name: '重复主图' }, { url: '/package.jpg', name: '包装' }, { url: '/white.jpg', name: '' },
  ]);
  assert.equal(JSON.stringify({ product, links, media }), before);
});

test('detail gallery accepts historical source URLs and excludes invalid values and unavailable links', () => {
  const product = { id: 'p', main_image: 'javascript:alert(1)', images: '/legacy.jpg', skus: [{ id: 'white' }] };
  assert.deepEqual(productDetailGalleryImages(product, [], []), [{ url: '/legacy.jpg', name: '' }]);
  assert.deepEqual(productDetailGalleryImages({ ...product, images: '{broken' }, [], []), []);
  const archived = { ...link('shared'), status: '已归档' };
  assert.deepEqual(productDetailGalleryImages({ ...product, images: null }, [archived, link('black', ['removed']), link('video'), link('placeholder')], media), []);
});

test('image gallery respects SKU scope and excludes videos, unavailable assets and archived relations', () => {
  const items = productImages('p', links, media, 'white');
  assert.deepEqual(items.map(item => item.media.id), ['shared', 'white']);
  assert.equal(productImages('other', links, media).length, 0);
  assert.equal(productImages('p', links.map(item => ({ ...item, status: '已归档' })), media).length, 0);
});

test('scene filters match explicit usages and keep unknown references unclassified', () => {
  for (const [usage, expected] of [['商品主视图', '主图'], ['主视觉', '主图'], ['详情图', '详情图'], ['平铺图', '平铺图'], ['细节参考', '细节图'], ['成分图', '成份图'], ['成份图', '成份图'], ['商品外观参考', '其他图片']]) assert.equal(imageScene({ usage }), expected);
  assert.deepEqual(productImages('p', links, media, '', '细节图').map(item => item.media.id), ['white']);
});

test('product-specific names preserve library names and duplicate images remain unique per scene', () => {
  const renamed = { ...links[0], displayName: '商品主图' };
  const duplicate = { ...renamed, id: 'second-link', usage: '细节图' };
  assert.equal(productImages('p', [renamed, duplicate], media).length, 1);
  assert.equal(productImages('p', [renamed], media)[0].name, '商品主图');
  assert.equal(media[0].name, '共用图片');
  assert.equal(productImages('p', [renamed, duplicate], media, '', '细节图')[0].link.id, 'second-link');
  assert.equal(productImages('p', [{ ...renamed, displayName: '  ' }], media)[0].name, '共用图片');
});

test('material groups separate SPU ownership from each explicit SKU without shared duplication', async () => {
  const { productMaterialGroups } = await import('../app/product-images.ts');
  const product = { id: 'p', skus: [{ id: 'white' }, { id: 'black' }] };
  const grouped = productMaterialGroups(product, links, media);
  assert.deepEqual(grouped.map(group => [group.id, group.items.map(item => item.media.id)]), [
    ['spu', ['shared', 'video']], ['sku:white', ['white']], ['sku:black', ['black']],
  ]);
  assert.equal(productMaterialGroups(product, links, media, 'image', 'spu')[0].items.length, 1);
  assert.deepEqual(productMaterialGroups(product, links, media, 'video').map(group => group.items.length), [1]);
  assert.deepEqual(productMaterialGroups(product, links, media, 'all', 'sku:white')[0].items.map(item => item.media.id), ['white']);
  assert.deepEqual(productMaterialGroups(product, links, media, 'all', 'sku:deleted'), []);
});

test('grouping deduplicates within a partition, preserves local names and excludes deleted SKU/archived links', async () => {
  const { productMaterialGroups } = await import('../app/product-images.ts');
  const product = { id: 'p', skus: [{ id: 'white' }, { id: 'black' }] };
  const source = [
    { ...link('white', ['white', 'black']), displayName: '共用细节名称' },
    { ...link('white', ['white']), id: 'duplicate' },
    link('shared', ['deleted']), { ...link('black', ['black']), status: '已归档' },
    { ...link('shared'), productId: 'other' },
  ];
  const grouped = productMaterialGroups(product, source, media);
  assert.deepEqual(grouped.map(group => group.items.map(item => item.name)), [['共用细节名称'], ['共用细节名称']]);
  assert.equal(media.find(item => item.id === 'white').name, '白色细节');
});

 test('empty material scopes disappear, including filters with no available files', async () => {
  const { productMaterialGroups } = await import('../app/product-images.ts');
  const product = { id: 'p', skus: [{ id: 'white' }, { id: 'empty' }] };
  assert.deepEqual(productMaterialGroups(product, [link('white', ['white'])], media).map(group => group.id), ['sku:white']);
  assert.deepEqual(productMaterialGroups(product, links, media, 'all', 'sku:empty'), []);
  assert.deepEqual(productMaterialGroups(product, links, media, 'video', 'sku:white'), []);
  assert.deepEqual(productMaterialGroups(product, links, []), []);
});

test('deleting a gallery material removes only the current SKU association and keeps shared files and other products', async () => {
  const { removeProductMaterial, productMaterialGroups } = await import('../app/product-images.ts');
  const source = [link('white', ['white', 'black']), { ...link('white', ['white']), id: 'duplicate' }, { ...link('white'), id: 'common' }, { ...link('white', ['white']), id: 'other-product', productId: 'other' }];
  const before = structuredClone(source);
  const result = removeProductMaterial(source, 'p', 'white', 'white');
  assert.deepEqual(result.map(item => [item.id, item.skuIds]), [['white', ['black']], ['common', []], ['other-product', ['white']]]);
  assert.equal(productMaterialGroups({ id: 'p', skus: [{ id: 'white' }, { id: 'black' }] }, result, media, 'image', 'sku:white').length, 0);
  assert.deepEqual(source, before); assert.equal(media.find(item => item.id === 'white').url, '/white.jpg');
  const commonDeleted = removeProductMaterial(source, 'p', 'white');
  assert.ok(!commonDeleted.some(item => item.id === 'common'));
  assert.ok(commonDeleted.some(item => item.id === 'white'));
  assert.deepEqual(removeProductMaterial(source, 'p', 'missing'), source);
});
