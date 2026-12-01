import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { extname } from 'node:path';
import test from 'node:test';
registerHooks({ resolve(specifier, context, next) { return next(specifier.startsWith('.') && !extname(specifier) && context.parentURL?.includes('/app/') ? `${specifier}.ts` : specifier, context); } });
const { createPublicationSession } = await import('../app/product-publication-session.ts');
const { createProductPublicationContext } = await import('../app/product-publication.ts');
const { readPublicationMessage } = await import('../app/product-publication-message.ts');
const product = { id: 'p', name: '陶瓷杯', code: 'CUP', skus: [{ id: 'w', code: 'CUP-W', spec: '白色' }, { id: 'b', code: 'CUP-B', spec: '黑色' }] };
const shop = { id: 'sg', name: '家居旗舰店', platform: 'Shopee', site: 'SG', currency: 'SGD', active: true, authorized: true };

test('confirming publication creates only a user message with independent SKU cards in a platform conversation', () => {
  const context = createProductPublicationContext([product], [{ productId: 'p', skuIds: ['w', 'b'] }], shop, (_p, id) => `/${id}.jpg`);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = () => { throw new Error('Confirmation must remain local'); };
  try {
    const session = createPublicationSession(context, 'publication-1', '2026-11-19T08:00:00Z');
    assert.equal(session.agentId, 'official-shopee'); assert.equal(session.productPublication, true); assert.equal(session.demo, true);
    assert.equal(session.status, 'ready'); assert.equal(session.messages.length, 1); assert.equal(session.messages[0].role, 'user');
    assert.equal(session.title, '家居旗舰店 · 商品刊登'); assert.deepEqual(session.events, []);
    const preview = readPublicationMessage(session.messages[0].content);
    assert.equal(preview.text, '将这批商品刊登到「家居旗舰店」店铺。');
    assert.deepEqual(preview.products.map(item => [item.codes[0], item.image]), [['CUP-W', '/w.jpg'], ['CUP-B', '/b.jpg']]);
    const restored = JSON.parse(JSON.stringify(session));
    assert.deepEqual(restored, session);
    context.products[0].skus[0].sku_code = 'later edit';
    assert.equal(readPublicationMessage(restored.messages[0].content).products[0].codes[0], 'CUP-W');
  } finally { globalThis.fetch = originalFetch; }
});

test('empty and oversized confirmation cannot create a publication conversation', () => {
  const context = createProductPublicationContext([product], [{ productId: 'p', skuIds: ['w'] }], shop);
  assert.throws(() => createPublicationSession({ ...context, products: [] }, 'empty', ''), /选择/);
  const batch = { ...context, products: [{ ...context.products[0], skus: Array.from({ length: 100 }, (_, i) => ({ ...context.products[0].skus[0], id: String(i), sku_code: `CUP-${i}` })) }] };
  const session = createPublicationSession(batch, 'hundred', '2026-11-20T08:00:00Z');
  assert.equal(readPublicationMessage(session.messages[0].content).products.length, 100);
  const large = { ...batch, products: [{ ...batch.products[0], skus: [...batch.products[0].skus, { ...batch.products[0].skus[0], id: '100' }] }] };
  assert.throws(() => createPublicationSession(large, 'oversized', ''), /最多选择 100 个 SKU/);
});
