import type { Association, Media, Product } from './commerce-demo-data';
import { productDetailGalleryImages, productMaterialGroups, removeProductMaterial } from './product-images';

export type ScopedProductMaterial = { media: Media; name: string; source: boolean };
const isUrl = (value: unknown): value is string => typeof value === 'string' && /^(?:https?:\/\/|data:image\/|\/(?!\/))/i.test(value.trim());
const sourceUrl = (item: unknown) => typeof item === 'string' ? item.trim() : item && typeof item === 'object' && 'url' in item && typeof item.url === 'string' ? item.url.trim() : '';
function scopeSku(product: Product, skuId?: string) {
  if (product.deleted_at) throw new Error('商品已不可用，请刷新后重试。');
  const sku = skuId ? product.skus.find(item => item.id === skuId && !item.deleted_at) : undefined;
  if (skuId && !sku) throw new Error('SKU 已不可用，请返回列表重新选择。');
  return sku;
}

/** Each detail owns one scope. Source pictures and library associations form one editable list. */
export function scopedProductMaterials(product: Product, links: Association[], media: Media[], skuId?: string): ScopedProductMaterial[] {
  scopeSku(product, skuId);
  const items: ScopedProductMaterial[] = productDetailGalleryImages(product, [], [], skuId).map(image => ({
    source: true, name: image.name || '商品图片', media: { id: `source:${product.id}:${skuId || 'spu'}:${image.url}`, name: image.name || '商品图片', url: image.url, type: 'image', source: '商品资料', createdAt: product.created_at || '' },
  }));
  if (!skuId && isUrl(product.video)) items.push({ source: true, name: '商品视频', media: { id: `source:${product.id}:spu:${product.video}`, name: '商品视频', url: product.video.trim(), type: 'video', source: '商品资料', createdAt: product.created_at || '' } });
  for (const item of productMaterialGroups(product, links, media, 'all', skuId ? `sku:${skuId}` : 'spu').flatMap(group => group.items)) {
    const existing = items.find(entry => entry.source && entry.media.id.startsWith('source:') && entry.media.type === item.media.type && entry.media.url === item.media.url);
    if (existing) { existing.media = item.media; existing.name = item.name; }
    else items.push({ media: item.media, name: item.name, source: false });
  }
  return items;
}

/** Adding to one scope must not promote, merge or replace a sibling's association. */
export function associateScopedMaterial(links: Association[], product: Product, media: Media, skuId: string | undefined, id: string, displayName = media.name) {
  scopeSku(product, skuId);
  if (!media.url || media.placeholder || !['image', 'video'].includes(media.type)) throw new Error('素材已不可用，请重新选择。');
  if (!displayName.trim() || displayName.trim().length > 150) throw new Error('素材名称须为 1–150 字。');
  if (links.some(link => link.productId === product.id && link.mediaId === media.id && link.status !== '已归档' && (skuId ? link.skuIds.includes(skuId) : !link.skuIds.length))) return links;
  const next: Association = { id, productId: product.id, mediaId: media.id, skuIds: skuId ? [skuId] : [], displayName: displayName.trim(), usage: media.type === 'video' ? '商品视频' : '商品图片', location: media.type === 'video' ? '视频' : '商品图', platform: '通用', site: '通用', language: '无文字', collection: '', status: '草稿', version: 1 };
  return [...links, next];
}

function sourceEntries(value: string | null | undefined): unknown[] {
  if (!value?.trim()) return [];
  try { const parsed: unknown = JSON.parse(value); return Array.isArray(parsed) ? parsed : [parsed]; }
  catch { if (isUrl(value)) return [value.trim()]; throw new Error('原图片资料格式无法识别，请核实后再编辑。'); }
}
function updateSource(product: Product, item: ScopedProductMaterial, skuId: string | undefined, name: string | null, nextCover?: string) {
  if (!item.source) return product;
  const now = new Date().toISOString();
  if (item.media.type === 'video') return name === null ? { ...product, video: null, updatedAt: now, updated_at: now } : product;
  const sku = scopeSku(product, skuId);
  const entries = sourceEntries(sku ? sku.images : product.images);
  let found = false;
  const images = entries.flatMap(entry => {
    if (sourceUrl(entry) !== item.media.url) return [entry];
    found = true;
    return name === null ? [] : [{ ...(entry && typeof entry === 'object' ? entry : {}), image_name: name, url: item.media.url }];
  });
  if (name !== null && !found) images.push({ image_name: name, url: item.media.url });
  if (sku) return { ...product, skus: product.skus.map(current => current.id === sku.id ? { ...current, images: JSON.stringify(images), updated_at: now } : current) };
  return { ...product, updatedAt: now, updated_at: now, images: JSON.stringify(images), ...(name === null && product.main_image?.trim() === item.media.url ? { main_image: nextCover || null } : {}) };
}
function currentMaterial(product: Product, links: Association[], media: Media[], item: ScopedProductMaterial, skuId?: string) {
  const current = scopedProductMaterials(product, links, media, skuId).find(entry => entry.media.id === item.media.id && entry.media.url === item.media.url && entry.media.type === item.media.type);
  if (!current) throw new Error('素材已变更，请刷新后重试。');
  return current;
}

function removeMaterialAtScope(product: Product, links: Association[], media: Media[], item: ScopedProductMaterial, skuId?: string) {
  const current = currentMaterial(product, links, media, item, skuId);
  const ids = current.media.id.startsWith('source:') ? [] : [current.media.id];
  const remainingLinks = ids.reduce((next, id) => removeProductMaterial(next, product.id, id, skuId), links);
  const nextCover = scopedProductMaterials(product, remainingLinks, media, skuId).find(entry => entry.media.type === 'image' && entry.media.url !== item.media.url)?.media.url;
  return { product: updateSource(product, current, skuId, null, nextCover), links: remainingLinks };
}

export function removeScopedProductMaterial(product: Product, links: Association[], media: Media[], item: ScopedProductMaterial, skuId?: string) {
  const current = currentMaterial(product, links, media, item, skuId);
  const primary = scopedProductMaterials(product, links, media, skuId).find(entry => entry.media.type === 'image');
  if (current.media.type === 'image' && current.media.id === primary?.media.id) throw new Error('主图不支持删除，请使用替换。');
  return removeMaterialAtScope(product, links, media, current, skuId);
}

export type ScopedImageUpload = { media: Media; linkId: string };

export type ProductImageDraft = { product: Product; links: Association[]; media: Media[] };

/** Merge staged pictures with current form fields, keeping only the SKUs still in the new product. */
export function currentProductImageDraft(product: Product, draft?: ProductImageDraft | null): ProductImageDraft {
  if (!draft) return { product, links: [], media: [] };
  const ids = new Set(product.skus.map(sku => sku.id));
  return {
    product: { ...product, main_image: draft.product.main_image, images: draft.product.images,
      skus: product.skus.map(sku => {
        const staged = draft.product.skus.find(item => item.id === sku.id);
        return staged ? { ...sku, images: staged.images } : sku;
      }),
    },
    links: draft.links.flatMap(link => {
      if (link.productId !== product.id) return [];
      const skuIds = link.skuIds.filter(id => ids.has(id));
      return link.skuIds.length && !skuIds.length ? [] : [{ ...link, skuIds }];
    }),
    media: draft.media,
  };
}

/** Validate the whole upload, preserve the existing cover, and bind every new image to one object. */
export function addScopedProductImages(product: Product, links: Association[], media: Media[], uploads: ScopedImageUpload[], skuId?: string) {
  const sku = scopeSku(product, skuId);
  if (!uploads.length) throw new Error('请先选择图片。');
  if (uploads.some(item => item.media.type !== 'image' || !isUrl(item.media.url) || item.media.placeholder)) throw new Error('请选择有效图片。');
  const oldImages = scopedProductMaterials(product, links, media, skuId).filter(item => item.media.type === 'image');
  const entries = sourceEntries(sku ? sku.images : product.images);
  const primary = oldImages[0];
  const primaryUrl = primary?.media.url || uploads[0].media.url;
  const nextEntries: unknown[] = [];
  const seen = new Set<string>();
  const push = (entry: unknown) => {
    const url = sourceUrl(entry);
    if (url && seen.has(url)) return;
    if (url) seen.add(url);
    nextEntries.push(entry);
  };
  if (primary) push(entries.find(entry => sourceUrl(entry) === primaryUrl) || { image_name: primary.name, url: primaryUrl });
  entries.forEach(push);
  uploads.forEach(item => push({ image_name: item.media.name, url: item.media.url }));
  const nextLinks = uploads.reduce((next, item) => associateScopedMaterial(next, product, item.media, skuId, item.linkId, item.media.name), links);
  const now = new Date().toISOString();
  const saved = sku ? { ...product, skus: product.skus.map(item => item.id === sku.id ? { ...item, images: JSON.stringify(nextEntries), updated_at: now } : item) } : { ...product, main_image: primaryUrl, images: JSON.stringify(nextEntries), updatedAt: now, updated_at: now };
  return { product: saved, links: nextLinks };
}

/** Replace the protected first image atomically; the original library file and other scopes survive. */
export function replaceScopedProductImage(product: Product, links: Association[], media: Media[], item: ScopedProductMaterial, upload: ScopedImageUpload, skuId?: string) {
  const current = currentMaterial(product, links, media, item, skuId);
  const primary = scopedProductMaterials(product, links, media, skuId).find(entry => entry.media.type === 'image');
  if (!primary || current.media.id !== primary.media.id) throw new Error('主图已变更，请重新选择要替换的主图。');
  if (upload.media.type !== 'image' || !isUrl(upload.media.url) || upload.media.placeholder) throw new Error('请选择有效图片。');
  const removed = removeMaterialAtScope(product, links, media, current, skuId);
  const added = addScopedProductImages(removed.product, removed.links, media, [upload], skuId);
  const sku = scopeSku(added.product, skuId);
  const entries = sourceEntries(sku ? sku.images : added.product.images);
  const first = entries.find(entry => sourceUrl(entry) === upload.media.url)!;
  const images = JSON.stringify([first, ...entries.filter(entry => sourceUrl(entry) !== upload.media.url)]);
  const saved = sku ? { ...added.product, skus: added.product.skus.map(item => item.id === sku.id ? { ...item, images } : item) } : { ...added.product, main_image: upload.media.url, images };
  return { product: saved, links: added.links };
}

export function renameScopedProductMaterial(product: Product, links: Association[], media: Media[], item: ScopedProductMaterial, value: string, skuId?: string) {
  const name = value.trim();
  if (!name || name.length > 150) throw new Error('素材名称须为 1–150 字。');
  const current = currentMaterial(product, links, media, item, skuId);
  const ids = new Set(current.media.id.startsWith('source:') ? [] : [current.media.id]);
  if (current.source && current.media.type === 'video') {
    const file = media.find(file => file.id === current.media.id) || media.find(file => file.type === 'video' && file.url === current.media.url) || current.media;
    const associated = associateScopedMaterial(links, product, file, skuId, `${file.id}:name`, name);
    const renamed = associated.map(link => link.productId === product.id && link.mediaId === file.id && link.status !== '已归档' && !link.skuIds.length ? { ...link, displayName: name, version: link.version + 1 } : link);
    return { product, links: renamed, addedMedia: media.some(item => item.id === file.id) ? undefined : file };
  }
  const used = new Set(links.map(link => link.id));
  const renamed = links.flatMap(link => {
    if (link.productId !== product.id || !ids.has(link.mediaId) || link.status === '已归档' || (skuId ? !link.skuIds.includes(skuId) : !!link.skuIds.length)) return [link];
    const updated = { ...link, displayName: name, version: link.version + 1 };
    if (!skuId || link.skuIds.length === 1) return [updated];
    let id = `${link.id}:name:${skuId}`;
    while (used.has(id)) id += ':next';
    used.add(id);
    return [{ ...link, skuIds: link.skuIds.filter(sku => sku !== skuId) }, { ...updated, id, skuIds: [skuId] }];
  });
  return { product: updateSource(product, current, skuId, name), links: renamed };
}

/** Source-only pictures acquire a file association when explicitly referenced to creation. */
export function prepareScopedImageReference(product: Product, links: Association[], media: Media[], mediaId: string, skuId: string | undefined, id: string, linkId: string) {
  const item = scopedProductMaterials(product, links, media, skuId).find(entry => entry.media.id === mediaId && entry.media.type === 'image');
  if (!item) throw new Error('图片已不可用或已解除关联，请刷新后重试。');
  const existing = media.find(file => file.id === mediaId) || media.find(file => file.type === 'image' && file.url === item.media.url);
  const file = existing || { ...item.media, id, createdAt: new Date().toISOString() };
  return { media: existing ? media : [...media, file], links: associateScopedMaterial(links, product, file, skuId, linkId, item.name), mediaId: file.id };
}
