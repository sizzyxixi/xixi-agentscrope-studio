import type { Association, Media, Product } from './commerce-demo-data';

/** Source pictures first, then available linked pictures, without repeating the cover. */
export function productDetailGalleryImages(product: Product, links: Association[], media: Media[], skuId?: string) {
  const result: { url: string; name: string }[] = [];
  const seen = new Set<string>();
  const add = (url: unknown, name: unknown) => {
    if (typeof url !== 'string') return;
    const value = url.trim();
    if (!/^(?:https?:\/\/|data:image\/|\/(?!\/))/i.test(value) || seen.has(value)) return;
    seen.add(value);
    result.push({ url: value, name: typeof name === 'string' ? name.trim() : '' });
  };
  const sku = skuId ? product.skus.find(item => item.id === skuId && !item.deleted_at) : undefined;
  if (skuId && !sku) return [];
  let source: unknown = sku ? sku.images : product.images;
  if (typeof source === 'string') {
    try { source = JSON.parse(source); } catch { /* Historical single-image URL. */ }
  }
  for (const item of Array.isArray(source) ? source : [source]) {
    if (item && typeof item === 'object' && 'url' in item) add(item.url, 'image_name' in item ? item.image_name : '');
    else add(item, '');
  }
  if (!skuId && product.main_image) {
    const cover = product.main_image.trim();
    const existing = result.find(item => item.url === cover);
    if (existing) result.splice(result.indexOf(existing), 1);
    const rest = result.splice(0);
    if (existing) result.push(existing);
    else add(cover, '商品主图');
    result.push(...rest);
  }
  const applicable = links.filter(link => skuId ? link.skuIds.includes(skuId) : !link.skuIds.length);
  for (const item of productImages(product.id, applicable, media)) add(item.media.url, item.name);
  return result;
}

export const imageScenes = ['主图', '详情图', '平铺图', '细节图', '成份图', '其他图片'] as const;
export type ImageScene = typeof imageScenes[number];

export function imageScene(link: Association): ImageScene {
  if (/成[份分]/.test(link.usage)) return '成份图';
  if (/平铺/.test(link.usage)) return '平铺图';
  if (/细节/.test(link.usage)) return '细节图';
  if (/详情/.test(link.usage)) return '详情图';
  if (/主图|主视图|主视觉/.test(link.usage)) return '主图';
  return '其他图片';
}

/** Keep image-only, available associations in the selected product/SKU scope. */
export function productImages(productId: string, links: Association[], media: Media[], skuId = '', scene = '全部') {
  const images = new Map(media.filter(item => item.type === 'image' && !item.placeholder && item.url).map(item => [item.id, item]));
  const seen = new Set<string>();
  return links.flatMap(link => {
    const item = images.get(link.mediaId);
    if (link.productId !== productId || link.status === '已归档' || !item || skuId && link.skuIds.length && !link.skuIds.includes(skuId) || scene !== '全部' && imageScene(link) !== scene || seen.has(link.mediaId)) return [];
    seen.add(link.mediaId);
    return [{ link, media: item, name: link.displayName?.trim() || item.name, scene: imageScene(link) }];
  });
}

export const materialScenes = [...imageScenes, '视频'] as const;
export type MaterialScene = typeof materialScenes[number];

/** The product gallery includes linked videos as well as images, using the same SKU scope. */
export function productAssets(productId: string, links: Association[], media: Media[], skuId = '', scene = '全部') {
  const assets = new Map(media.filter(item => ['image', 'video'].includes(item.type) && !item.placeholder && item.url).map(item => [item.id, item]));
  const seen = new Set<string>();
  return links.flatMap(link => {
    const item = assets.get(link.mediaId);
    const category: MaterialScene = item?.type === 'video' ? '视频' : imageScene(link);
    if (link.productId !== productId || link.status === '已归档' || !item || skuId && link.skuIds.length && !link.skuIds.includes(skuId) || scene !== '全部' && category !== scene || seen.has(link.mediaId)) return [];
    seen.add(link.mediaId);
    return [{ link, media: item, name: link.displayName?.trim() || item.name, scene: category }];
  });
}

export type ProductMaterialKind = 'all' | 'image' | 'video';
export type ProductMaterialItem = { link: Association; media: Media; name: string };
export type ProductMaterialGroup = { id: string; skuId?: string; items: ProductMaterialItem[] };

/** Only available, populated groups are shown; common files appear once in SPU. */
export function productMaterialGroups(product: { id: string; skus: { id: string }[] }, links: Association[], media: Media[], kind: ProductMaterialKind = 'all', scope = 'all'): ProductMaterialGroup[] {
  const available = new Map(media.filter(item => !item.placeholder && item.url && ['image', 'video'].includes(item.type) && (kind === 'all' || item.type === kind)).map(item => [item.id, item]));
  return [{ id: 'spu' }, ...product.skus.map(sku => ({ id: `sku:${sku.id}`, skuId: sku.id }))]
    .filter(group => scope === 'all' || group.id === scope)
    .map(group => {
      const seen = new Set<string>();
      const items = links.flatMap(link => {
        const item = available.get(link.mediaId);
        if (!item || link.productId !== product.id || link.status === '已归档' || ('skuId' in group ? !link.skuIds.includes(group.skuId) : !!link.skuIds.length) || seen.has(item.id)) return [];
        seen.add(item.id);
        return [{ link, media: item, name: link.displayName?.trim() || item.name }];
      });
      return { ...group, items };
    }).filter(group => group.items.length > 0);
}

/** Remove an image/video from one gallery group, preserving shared files and other scopes. */
export function removeProductMaterial(links: Association[], productId: string, mediaId: string, skuId?: string) {
  return links.flatMap(link => {
    if (link.productId !== productId || link.mediaId !== mediaId || link.status === '已归档') return [link];
    if (!skuId) return link.skuIds.length ? [link] : [];
    if (!link.skuIds.includes(skuId)) return [link];
    const skuIds = link.skuIds.filter(id => id !== skuId);
    return skuIds.length ? [{ ...link, skuIds }] : [];
  });
}
