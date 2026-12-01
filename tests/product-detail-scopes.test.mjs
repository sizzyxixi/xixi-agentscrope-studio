import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { extname } from 'node:path';
registerHooks({ resolve(specifier, context, next) { return next(specifier.startsWith('.') && !extname(specifier) && context.parentURL?.includes('/app/') ? `${specifier}.ts` : specifier, context); } });
const { scopedProductMaterials, associateScopedMaterial, renameScopedProductMaterial, removeScopedProductMaterial, prepareScopedImageReference, addScopedProductImages, replaceScopedProductImage, currentProductImageDraft } = await import('../app/scoped-product-materials.ts');
const { saveSpuInformation, saveSkuInformation, saveProductDraft } = await import('../app/product-editor.ts');
const { productFieldValues } = await import('../app/product-fields.ts');
const { productImageContext } = await import('../app/product-image-context.ts');
const image = (id, url = `/${id}.jpg`) => ({ id, url, name: id, type: 'image', source: '商品资料', createdAt: '' });
const media = [image('common'), image('both'), image('other')];
const relation = (id, mediaId, skuIds = []) => ({ id, mediaId, productId: 'p', skuIds, status: '草稿', usage: '商品图片', location: '商品图', version: 1 });
const links = [relation('common-link', 'common'), relation('both-link', 'both', ['one', 'two']), { ...relation('other-link', 'other'), productId: 'other' }];
const product = { id: 'p', name: '杯子', code: 'P', brand: '原品牌', category: '', audience: '', source: '', material: '', selling: '', packaging: '', dimensions: '', main_image: '/main.jpg', images: JSON.stringify([{ image_name: '主图', url: '/main.jpg' }, { image_name: '细节', url: '/detail.jpg' }]), skus: [
  { id: 'one', code: 'ONE', spec: '白色', color: '', price: '10', weight: '100', images: JSON.stringify([{ image_name: '单只图片', url: '/both.jpg' }]) },
  { id: 'two', code: 'TWO', spec: '黑色', color: '', price: '20', images: JSON.stringify([{ image_name: '套装图片', url: '/two.jpg' }]) },
] };

test('parent and SKU details expose only their own source files and associations', () => {
  assert.deepEqual(scopedProductMaterials(product, links, media).map(item => item.media.url), ['/main.jpg', '/detail.jpg', '/common.jpg']);
  assert.deepEqual(scopedProductMaterials(product, links, media, 'one').map(item => item.media.url), ['/both.jpg']);
  assert.deepEqual(scopedProductMaterials(product, links, media, 'two').map(item => item.media.url), ['/two.jpg', '/both.jpg']);
  assert.throws(() => scopedProductMaterials(product, links, media, 'removed'), /SKU/);
});

test('adding the same file to a parent and child preserves two independent scopes', () => {
  const next = associateScopedMaterial(links, product, media[0], 'one', 'new-link');
  assert.deepEqual(next.filter(link => link.mediaId === 'common').map(link => link.skuIds), [[], ['one']]);
  assert.strictEqual(associateScopedMaterial(next, product, media[0], 'one', 'again'), next);
  assert.strictEqual(next[0], links[0]);
});

test('renaming one child splits a shared relation and leaves siblings, source files and library names intact', () => {
  const before = structuredClone({ product, links, media });
  const item = scopedProductMaterials(product, links, media, 'one')[0];
  const result = renameScopedProductMaterial(product, links, media, item, '白色正面', 'one');
  assert.equal(scopedProductMaterials(result.product, result.links, media, 'one')[0].name, '白色正面');
  assert.equal(scopedProductMaterials(result.product, result.links, media, 'two').find(item => item.media.id === 'both').name, 'both');
  assert.equal(JSON.parse(result.product.skus[0].images)[0].image_name, '白色正面');
  assert.strictEqual(result.product.skus[1], product.skus[1]);
  assert.deepEqual({ product, links, media }, before);
  assert.throws(() => renameScopedProductMaterial(product, links, media, item, '  ', 'one'), /名称/);
});

test('deleting a secondary source picture updates only its object and leaves the primary intact', () => {
  const row = { ...product, skus: [{ ...product.skus[0], images: JSON.stringify([{ image_name: 'SKU 主图', url: '/one-main.jpg' }, { image_name: 'SKU 副图', url: '/both.jpg' }]) }, product.skus[1]] };
  const childItem = scopedProductMaterials(row, links, media, 'one').find(item => item.media.id === 'both');
  const child = removeScopedProductMaterial(row, links, media, childItem, 'one');
  assert.deepEqual(JSON.parse(child.product.skus[0].images).map(item => item.url), ['/one-main.jpg']);
  assert.deepEqual(child.links.find(link => link.id === 'both-link').skuIds, ['two']);
  assert.equal(child.product.main_image, product.main_image);
  assert.strictEqual(child.product.skus[1], product.skus[1]);
  const secondary = scopedProductMaterials(product, links, media).find(item => item.media.url === '/detail.jpg');
  const main = removeScopedProductMaterial(product, links, media, secondary);
  assert.equal(main.product.main_image, '/main.jpg');
  assert.deepEqual(JSON.parse(main.product.images).map(item => item.url), ['/main.jpg']);
  assert.strictEqual(main.product.skus, product.skus);
});

test('different file identities with the same URL remain independently editable', () => {
  const files = [image('a', '/same.jpg'), image('b', '/same.jpg')];
  const relations = [relation('a-link', 'a'), relation('b-link', 'b')];
  const list = scopedProductMaterials({ ...product, images: null, main_image: null }, relations, files);
  assert.equal(list.length, 2);
  const removed = removeScopedProductMaterial({ ...product, images: null, main_image: null }, relations, files, list[1]);
  assert.deepEqual(removed.links.map(link => link.mediaId), ['a']);
  const renamed = renameScopedProductMaterial({ ...product, images: null, main_image: null }, relations, files, list[0], '修改 A');
  assert.equal(renamed.links.find(link => link.mediaId === 'b').displayName, undefined);
});

test('source-only images can be referenced using a real scoped file without leaking child images', () => {
  const source = scopedProductMaterials(product, links, media)[0];
  const prepared = prepareScopedImageReference(product, links, media, source.media.id, undefined, 'registered-main', 'registered-link');
  const context = productImageContext(product, prepared.mediaId, undefined, prepared.links, prepared.media);
  assert.deepEqual(context.mediaIds, ['registered-main']);
  assert.equal(prepared.media.find(item => item.id === 'registered-main').url, '/main.jpg');
  assert.throws(() => prepareScopedImageReference(product, links, media, source.media.id, 'one', 'bad', 'bad'), /不可用/);
});

test('source videos support a local display name while preserving their source URL', () => {
  const row = { ...product, video: '/source.mp4' };
  const item = scopedProductMaterials(row, links, media).find(item => item.media.type === 'video');
  const renamed = renameScopedProductMaterial(row, links, media, item, '商品展示');
  assert.equal(renamed.product.video, '/source.mp4');
  assert.equal(scopedProductMaterials(renamed.product, renamed.links, [...media, renamed.addedMedia]).find(item => item.media.type === 'video').name, '商品展示');
});

test('saving parent information does not rewrite SKU facts or require child corrections', () => {
  const current = { ...product, skus: [{ ...product.skus[0], weight: '-1' }, product.skus[1]] };
  const saved = saveSpuInformation(current, { ...productFieldValues(current), cn_title: '新的主商品标题' }, [current], 'now');
  assert.strictEqual(saved.skus, current.skus);
  assert.equal(saved.cn_title, '新的主商品标题');
});

test('saving a SKU preserves latest parent facts and sibling records and rejects stale or duplicate targets', () => {
  const current = { ...product, brand_name: '已更新的品牌' };
  const saved = saveSkuInformation(current, { ...product.skus[0], price: '12.50' }, [current], 'now');
  assert.equal(saved.brand_name, '已更新的品牌');
  assert.equal(saved.skus[0].price, '12.50');
  assert.strictEqual(saved.skus[1], current.skus[1]);
  assert.throws(() => saveSkuInformation(current, { ...product.skus[0], sku_code: 'TWO' }, [current], 'now'), /重复/);
  assert.throws(() => saveSkuInformation(current, { ...product.skus[0], id: 'removed' }, [current], 'now'), /不可用/);
});

test('primary pictures cannot be deleted through either SPU or SKU material operations', () => {
  for (const skuId of [undefined, 'one']) {
    const primary = scopedProductMaterials(product, links, media, skuId).find(item => item.media.type === 'image');
    assert.throws(() => removeScopedProductMaterial(product, links, media, primary, skuId), /主图不支持删除/);
  }
});

test('adding the first batch creates a primary without mutating the new product or global workspace', () => {
  const empty = { ...product, id: 'new', main_image: null, images: null };
  const before = structuredClone({ empty, links, media });
  const files = [image('first'), image('second')];
  const result = addScopedProductImages(empty, [], [], files.map(file => ({ media: file, linkId: file.id })));
  assert.equal(result.product.main_image, '/first.jpg');
  assert.deepEqual(JSON.parse(result.product.images).map(item => item.url), ['/first.jpg', '/second.jpg']);
  assert.deepEqual(result.links.map(link => [link.productId, link.skuIds]), [['new', []], ['new', []]]);
  assert.deepEqual({ empty, links, media }, before);
});

test('adding pictures preserves a source-less linked primary and sibling data', () => {
  const row = { ...product, skus: [{ ...product.skus[0], images: null }, product.skus[1]] };
  const file = image('added');
  const result = addScopedProductImages(row, links, media, [{ media: file, linkId: 'added-link' }], 'one');
  const pictures = scopedProductMaterials(result.product, result.links, [...media, file], 'one');
  assert.deepEqual(pictures.map(item => item.media.url), ['/both.jpg', '/added.jpg']);
  assert.strictEqual(result.product.skus[1], product.skus[1]);
  assert.equal(result.product.main_image, product.main_image);
});

test('replacement changes only the selected object primary and retains old files and other relations', () => {
  const file = image('replacement');
  for (const skuId of [undefined, 'one']) {
    const before = structuredClone({ product, links, media });
    const current = scopedProductMaterials(product, links, media, skuId).find(item => item.media.type === 'image');
    const result = replaceScopedProductImage(product, links, media, current, { media: file, linkId: 'replacement-link' }, skuId);
    assert.equal(scopedProductMaterials(result.product, result.links, [...media, file], skuId)[0].media.url, '/replacement.jpg');
    assert.deepEqual({ product, links, media }, before);
    if (skuId) {
      assert.equal(result.product.main_image, product.main_image);
      assert.strictEqual(result.product.skus[1], product.skus[1]);
      assert.deepEqual(result.links.find(link => link.id === 'both-link').skuIds, ['two']);
    } else assert.strictEqual(result.product.skus, product.skus);
  }
});

test('invalid upload batches and stale replacement targets fail without partially changing images', () => {
  const before = structuredClone({ product, links, media });
  const files = [{ media: image('ok'), linkId: 'ok' }, { media: { ...image('bad'), type: 'video' }, linkId: 'bad' }];
  assert.throws(() => addScopedProductImages(product, links, media, files), /有效图片/);
  const secondary = scopedProductMaterials(product, links, media).find(item => item.media.url === '/detail.jpg');
  assert.throws(() => replaceScopedProductImage(product, links, media, secondary, files[0]), /主图已变更/);
  assert.deepEqual({ product, links, media }, before);
});

test('new SKU primary uploads and replacements survive form edits and save without changing parent or sibling pictures', () => {
  const blank = { ...product, main_image: null, images: null, skus: product.skus.map(sku => ({ ...sku, images: null })) };
  const before = structuredClone(blank);
  const parent = image('new-parent'), child = image('new-child'), replacement = image('new-child-replaced');
  const first = addScopedProductImages(blank, [], [], [{ media: parent, linkId: 'parent-link' }]);
  const second = addScopedProductImages(first.product, first.links, [parent], [{ media: child, linkId: 'child-link' }], 'one');
  const primary = scopedProductMaterials(second.product, second.links, [parent, child], 'one')[0];
  const replaced = replaceScopedProductImage(second.product, second.links, [parent, child], primary, { media: replacement, linkId: 'replacement-link' }, 'one');
  const inputs = { ...blank, skus: [{ ...blank.skus[0], sku_code: 'ONE-EDITED', price: '19.25' }, blank.skus[1]] };
  const draft = currentProductImageDraft(inputs, { ...replaced, media: [parent, child, replacement] });
  const saved = saveProductDraft(draft.product, inputs.skus, { ...productFieldValues(inputs), cn_title: '新建商品' }, [], 'now', true);
  assert.equal(saved.main_image, parent.url);
  assert.equal(JSON.parse(saved.skus[0].images)[0].url, replacement.url);
  assert.equal(saved.skus[0].sku_code, 'ONE-EDITED');
  assert.equal(saved.skus[0].price, '19.25');
  assert.equal(saved.skus[1].images, null);
  assert.deepEqual(draft.links.map(link => [link.mediaId, link.skuIds]), [[parent.id, []], [replacement.id, ['one']]]);
  assert.deepEqual(blank, before);
});

test('removing a new SKU drops its staged associations while keeping remaining and newly added SKUs', () => {
  const file = image('child-upload');
  const uploaded = addScopedProductImages(product, [], [], [{ media: file, linkId: 'upload-link' }], 'one');
  const latest = { ...product, skus: [product.skus[1], { id: 'added', code: 'NEW', spec: '', color: '' }] };
  const draft = currentProductImageDraft(latest, { ...uploaded, media: [file] });
  assert.deepEqual(draft.product.skus.map(sku => sku.id), ['two', 'added']);
  assert.equal(draft.product.skus[1].images, undefined);
  assert.deepEqual(draft.links, []);
  assert.deepEqual(draft.media.filter(file => draft.links.some(link => link.mediaId === file.id)), []);
  assert.throws(() => addScopedProductImages(draft.product, draft.links, draft.media, [{ media: file, linkId: 'late-upload' }], 'one'), /SKU/);
});
