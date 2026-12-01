import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { extname } from 'node:path';
registerHooks({ resolve(specifier, context, next) { return next(specifier.startsWith('.') && !extname(specifier) && context.parentURL?.includes('/app/') ? `${specifier}.ts` : specifier, context); } });
const { productLibraryPictures, productPictureAlreadyAdded, addProductLibraryPictures } = await import('../app/product-material-library.ts');
const picture = (id, patch = {}) => ({ id, name: id, url: `/${id}.jpg`, type: 'image', source: '用户上传', space: 'personal', createdAt: '2026-11-20T00:00:00Z', ...patch });
const library = { metadata: { first: { folder: 'p-folder' }, team: { folder: 'team-folder' }, deleted: { deletedAt: 'now' }, purged: { purgedAt: 'now' }, saved: { collection: true }, orphan: { folder: 'removed-folder' } }, folders: [{ id: 'p-folder', name: '商品图', space: 'personal' }, { id: 'team-folder', name: '团队图', space: 'enterprise' }, { id: 'removed-folder', name: '旧图', space: 'personal', deletedAt: 'now' }], brands: [], models: [] };
const media = [picture('first', { name: 'White Cup.JPG' }), picture('team', { name: '企业图片', space: 'enterprise' }), picture('video', { type: 'video' }), picture('document', { type: 'document' }), picture('deleted'), picture('purged'), picture('placeholder', { placeholder: true }), picture('empty', { url: '' }), picture('history', { source: '历史创作', jobId: 'job' }), picture('saved', { source: '历史创作', jobId: 'saved-job' }), picture('orphan')];
const product = { id: 'p', name: '杯子', main_image: '/main.jpg', images: '[{"image_name":"主图","url":"/main.jpg"}]', skus: [{ id: 'one', code: 'ONE', images: null }, { id: 'two', code: 'TWO', images: null }] };

test('the picker contains only available library pictures and combines name, space and folder filters', () => {
  assert.deepEqual(productLibraryPictures(media, library, 'personal').map(file => file.id), ['first', 'saved', 'orphan']);
  assert.deepEqual(productLibraryPictures(media, library, 'enterprise').map(file => file.id), ['team']);
  assert.deepEqual(productLibraryPictures(media, library, 'personal', ' white cup ', 'p-folder').map(file => file.id), ['first']);
  assert.deepEqual(productLibraryPictures(media, library, 'personal', '', 'root').map(file => file.id), ['saved', 'orphan']);
  assert.deepEqual(productLibraryPictures(media, library, 'personal', '', 'team-folder'), []);
  assert.deepEqual(productLibraryPictures(media, library, 'personal', 'absent'), []);
});

test('multi-selection reuses original files across spaces and updates only the chosen SKU', () => {
  const before = structuredClone({ product, media, library });
  const result = addProductLibraryPictures(product, [], media, library, ['first', 'team', 'first'], 'one');
  assert.deepEqual(result.links.map(link => [link.mediaId, link.productId, link.skuIds]), [['first', 'p', ['one']], ['team', 'p', ['one']]]);
  assert.deepEqual(JSON.parse(result.product.skus[0].images).map(item => item.url), ['/first.jpg', '/team.jpg']);
  assert.equal(result.product.main_image, '/main.jpg');
  assert.strictEqual(result.product.skus[1], product.skus[1]);
  assert.equal(productPictureAlreadyAdded(result.product, result.links, media, media[0], 'one'), true);
  assert.equal(productPictureAlreadyAdded(result.product, result.links, media, media[0], 'two'), false);
  assert.deepEqual({ product, media, library }, before);
});

test('the first selected parent image becomes its primary and keeps child pictures intact', () => {
  const empty = { ...product, main_image: null, images: null };
  const result = addProductLibraryPictures(empty, [], media, library, ['first']);
  assert.equal(result.product.main_image, '/first.jpg');
  assert.strictEqual(result.product.skus, product.skus);
  assert.equal(result.links[0].skuIds.length, 0);
});

test('invalid or stale selections fail as a whole and cannot duplicate current-scope pictures', () => {
  const before = structuredClone({ product, media, library });
  for (const id of ['missing', 'deleted', 'purged', 'video', 'document', 'history', 'placeholder', 'empty']) assert.throws(() => addProductLibraryPictures(product, [], media, library, ['first', id], 'one'), /已失效/);
  assert.throws(() => addProductLibraryPictures(product, [], media, library, [], 'one'), /请选择/);
  assert.throws(() => addProductLibraryPictures(product, [], media, library, ['first'], 'gone'), /SKU/);
  assert.throws(() => addProductLibraryPictures({ ...product, deleted_at: 'now' }, [], media, library, ['first']), /商品/);
  const added = addProductLibraryPictures(product, [], media, library, ['first'], 'one');
  assert.throws(() => addProductLibraryPictures(added.product, added.links, media, library, ['first'], 'one'), /已添加/);
  assert.deepEqual({ product, media, library }, before);
});
