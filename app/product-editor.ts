import type { Association, Product, Sku } from './commerce-demo-data';
import { applyProductFields, productCode, type ProductFieldValues } from './product-fields';
import { applySkuFields, skuCode, skuFieldErrors, skuFieldValues } from './sku-fields';
import { claimSkuIds } from './product-management';
import { reconcileProductSkus } from './product-preparation';

/** Remove exactly one SKU and prune only its claim/material scopes. Shared assets remain intact. */
export function removeProductSku(product: Product, skuId: string, links: Association[]) {
  if (!product.skus.some(sku => sku.id === skuId)) throw new Error('SKU 已不存在，请刷新后重试。');
  const listingClaims = product.listingClaims?.flatMap(claim => {
    const skuIds = claimSkuIds(product, claim).filter(id => id !== skuId);
    return skuIds.length ? [{ ...claim, skuIds }] : [];
  });
  return reconcileProductSkus({ ...product, skus: product.skus.filter(sku => sku.id !== skuId), listingClaims }, links);
}

export type ProductDeletionScope = { productId: string; skuIds: string[]; full: boolean };

/** Validate the entire confirmed snapshot before deleting whole products or selected SKUs. */
export function deleteProductScopes(products: Product[], links: Association[], scopes: ProductDeletionScope[]) {
  if (!scopes.length) throw new Error('请先选择要删除的商品或 SKU。');
  const seen = new Set<string>();
  const resolved = scopes.map(scope => {
    const product = products.find(product => product.id === scope.productId && !product.deleted_at);
    const skuIds = [...new Set(scope.skuIds)];
    if (!product || seen.has(scope.productId) || (!scope.full && !skuIds.length) || skuIds.some(id => !product.skus.some(sku => sku.id === id && !sku.deleted_at)) || scope.full && (skuIds.length !== product.skus.length || product.skus.some(sku => !skuIds.includes(sku.id)))) {
      throw new Error('所选商品或 SKU 已变化，请取消后重新选择。');
    }
    seen.add(scope.productId);
    return { product, skuIds, full: scope.full };
  });
  const deletedProductIds = resolved.filter(scope => scope.full).map(scope => scope.product.id);
  const deletedSkuIds = resolved.flatMap(scope => scope.skuIds);
  let remainingLinks = links.filter(link => !deletedProductIds.includes(link.productId));
  const updates = new Map<string, Product>();
  for (const scope of resolved.filter(scope => !scope.full)) {
    let product = scope.product;
    for (const skuId of scope.skuIds) {
      const removed = removeProductSku(product, skuId, remainingLinks);
      product = removed.product; remainingLinks = removed.links;
    }
    updates.set(product.id, product);
  }
  return { products: products.filter(product => !deletedProductIds.includes(product.id)).map(product => updates.get(product.id) || product), links: remainingLinks, deletedProductIds, deletedSkuIds };
}

/** Only existing SPU/SKU fields are editable; keep the latest workflow and ownership metadata. */
export function saveProductDraft(product: Product, skus: Sku[], values: ProductFieldValues, products: Product[], now: string, isNew = false) {
  if (!(values.cn_title.trim() || values.title.trim()) || !values.spu_code.trim() || (isNew && !skus.length) || skus.some(sku => !skuCode(sku).trim())) throw new Error('请补齐商品标题、父商品编码和每个 SKU 货号。');
  const codes = skus.map(sku => skuCode(sku).trim());
  if (new Set(codes).size !== codes.length || products.some(p => p.id !== product.id && !p.deleted_at && (productCode(p) === values.spu_code.trim() || p.skus.some(sku => !sku.deleted_at && codes.includes(skuCode(sku).trim()))))) throw new Error('父商品编码或 SKU 货号重复，请检查。');
  for (const sku of skus) {
    const errors = skuFieldErrors(skuFieldValues(sku));
    if (errors.length) throw new Error(`${skuCode(sku)}：${errors.join('；')}`);
  }
  const saved = applyProductFields(product, values);
  return { ...saved, updatedAt: now, updated_at: now, ...(isNew ? { created_at: now } : {}),
    skus: skus.map(sku => ({ ...applySkuFields(product.skus.find(current => current.id === sku.id) || sku, skuFieldValues(sku)), updated_at: now })),
    activity: [{ id: `save-${now}`, at: now, title: '保存商品资料', detail: '商品资料已更新' }, ...(product.activity || [])],
  };
}

/** Saving a parent must preserve current SKU records, including concurrent child edits. */
export function saveSpuInformation(product: Product, values: ProductFieldValues, products: Product[], now: string) {
  if (product.deleted_at) throw new Error('商品已不可用，请刷新后重试。');
  if (!(values.cn_title.trim() || values.title.trim()) || !values.spu_code.trim()) throw new Error('请补齐商品标题和父商品编码。');
  if (products.some(item => item.id !== product.id && !item.deleted_at && productCode(item) === values.spu_code.trim())) throw new Error('父商品编码重复，请检查。');
  return { ...applyProductFields(product, values), updatedAt: now, updated_at: now };
}

/** A SKU detail only updates the selected child, using the latest parent and siblings. */
export function saveSkuInformation(product: Product, draft: Sku, products: Product[], now: string) {
  const current = product.skus.find(sku => sku.id === draft.id && !sku.deleted_at);
  if (product.deleted_at || !current) throw new Error('SKU 已不可用，请返回列表重新选择。');
  const values = skuFieldValues(draft);
  if (!values.sku_code.trim()) throw new Error('请填写 SKU 货号。');
  const errors = skuFieldErrors(values);
  if (errors.length) throw new Error(errors.join('；'));
  if (products.some(item => !item.deleted_at && item.skus.some(sku => !sku.deleted_at && !(item.id === product.id && sku.id === draft.id) && skuCode(sku).trim() === values.sku_code.trim()))) throw new Error('SKU 货号重复，请检查。');
  return { ...product, updatedAt: now, updated_at: now, skus: product.skus.map(sku => sku.id === draft.id ? { ...applySkuFields(current, values), updated_at: now } : sku) };
}
