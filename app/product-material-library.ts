import { uid, type Association, type Media, type Product } from './commerce-demo-data';
import { isCreation, mediaSpace, type MaterialLibraryState, type MaterialSpace } from './material-library-data';
import { addScopedProductImages, scopedProductMaterials } from './scoped-product-materials';

function availablePicture(file: Media, library: MaterialLibraryState) {
  const meta = library.metadata[file.id];
  return file.type === 'image' && !!file.url && !file.placeholder && !meta?.deletedAt && !meta?.purgedAt && (!isCreation(file) || meta?.collection === true);
}

export function productLibraryPictures(media: Media[], library: MaterialLibraryState, space: MaterialSpace, query = '', folder = 'all') {
  const folders = library.folders.filter(item => item.space === space && !item.deletedAt);
  const search = query.trim().toLocaleLowerCase();
  return [...new Map(media.filter(file => availablePicture(file, library) && mediaSpace(file) === space && file.name.toLocaleLowerCase().includes(search) && (
    folder === 'all' || (folder === 'root' ? !folders.some(item => item.id === library.metadata[file.id]?.folder) : folders.some(item => item.id === folder) && library.metadata[file.id]?.folder === folder)
  )).map(file => [file.id, file])).values()].sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
}

export function productPictureAlreadyAdded(product: Product, links: Association[], media: Media[], file: Media, skuId?: string) {
  return scopedProductMaterials(product, links, media, skuId).some(item => item.media.id === file.id || item.media.id.startsWith('source:') && item.media.url === file.url);
}

/** Revalidate the whole selection and reuse original files in exactly one SPU or SKU scope. */
export function addProductLibraryPictures(product: Product, links: Association[], media: Media[], library: MaterialLibraryState, ids: string[], skuId?: string) {
  const unique = [...new Set(ids)];
  if (!unique.length) throw new Error('请选择图片。');
  const available = media.filter(file => availablePicture(file, library));
  const files = unique.map(id => available.find(file => file.id === id));
  if (files.some(file => !file)) throw new Error('所选图片已失效，请重新选择。');
  const selected = files as Media[];
  if (selected.some(file => productPictureAlreadyAdded(product, links, available, file, skuId))) throw new Error('所选图片已添加，请重新选择。');
  return addScopedProductImages(product, links, available, selected.map(file => ({ media: file, linkId: uid('link') })), skuId);
}
