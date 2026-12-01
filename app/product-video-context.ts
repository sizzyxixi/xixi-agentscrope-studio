import type { Association, Media, Product } from './commerce-demo-data';
import { productTitle } from './product-fields';
import { skuCode } from './sku-fields';
import { scopedProductMaterials } from './scoped-product-materials';

export const videoProductKey = (productId: string, skuId?: string) => JSON.stringify([productId, skuId || 'spu']);
export type VideoProductCard = { key: string; productId: string; skuId?: string; label: string; image: string };

/** SPU cards use titles; SKU cards use codes and their own pictures. */
export function videoProductCards(products: Product[], productIds: string[], skuIds: string[], links: Association[], media: Media[]): VideoProductCard[] {
  return products.filter(product => productIds.includes(product.id) && !product.deleted_at).flatMap(product => {
    const selected = product.skus.filter(sku => skuIds.includes(sku.id) && !sku.deleted_at);
    const scopes = selected.length ? selected.map(sku => ({ skuId: sku.id, label: skuCode(sku) })) : skuIds.length ? [] : [{ skuId: undefined, label: productTitle(product) }];
    return scopes.map(scope => ({ ...scope, key: videoProductKey(product.id, scope.skuId), productId: product.id, image: scopedProductMaterials(product, links, media, scope.skuId).find(item => item.media.type === 'image')?.media.url || '' }));
  });
}

/** Carry product components and scoped picture context without exposing every image as an attachment. */
export function productVideoContext(product: Product, skuIds: string[], links: Association[], availableMedia: Media[]) {
  if (product.deleted_at) throw new Error('商品已不可用，请返回采集箱刷新。');
  if (skuIds.some(id => !product.skus.some(sku => sku.id === id && !sku.deleted_at))) throw new Error('SKU 已变更，请刷新后重试。');
  const selected = [...new Set(skuIds)];
  const productImages = Object.fromEntries((selected.length ? selected : [undefined]).map(skuId => [videoProductKey(product.id, skuId), scopedProductMaterials(product, links, availableMedia, skuId).filter(item => item.media.type === 'image' && availableMedia.some(file => file.id === item.media.id)).map(item => item.media.id)]));
  return {
    productIds: [product.id], skuIds: selected, mediaIds: [...new Set(Object.values(productImages).flat())], productImages,
    prompt: `为「${productTitle(product)}」创作商品展示视频，保留商品外观、颜色和规格，突出使用场景与细节。`,
  };
}
