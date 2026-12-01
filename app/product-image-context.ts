import type { Association, Media, Product } from './commerce-demo-data';
import { productMaterialGroups } from './product-images';

/** Quote the chosen available image with its exact product/SKU scope. */
export function productImageContext(product: Product, mediaId: string, skuId: string | undefined, links: Association[], media: Media[]) {
  if (product.deleted_at || skuId && !product.skus.some(sku => sku.id === skuId && !sku.deleted_at)) throw new Error('商品或 SKU 已不可用，请刷新后重试。');
  const items = productMaterialGroups(product, links, media, 'image', skuId ? `sku:${skuId}` : 'spu').flatMap(group => group.items);
  if (!items.some(item => item.media.id === mediaId)) throw new Error('图片已不可用或已解除关联，请刷新后重试。');
  return { productIds: [product.id], skuIds: skuId ? [skuId] : product.skus.filter(sku => !sku.deleted_at).map(sku => sku.id), mediaIds: [mediaId] };
}
