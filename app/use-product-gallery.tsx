"use client";

import { useEffect, useRef, useState } from 'react';
import { useCommerceDemo } from './CommerceDemoContext';
import { uid, type Association, type Media, type Product } from './commerce-demo-data';
import { addScopedProductImages, currentProductImageDraft, removeScopedProductMaterial, replaceScopedProductImage, scopedProductMaterials, type ProductImageDraft, type ScopedProductMaterial } from './scoped-product-materials';
import { readMaterialUploads, selectMaterialFiles, productImageUploadAccept } from './product-material-upload';
import { FormDialog, FormDialogFooter, formDialogClasses as f } from '@/components/hero-ui/form-dialog';
import { StudioButton as Button } from './StudioControls';
import s from './product-workspace.module.css';

export function useProductGallery(product: Product, skuId: string | undefined, isNew: boolean, onReference: (mediaId: string, skuId?: string) => void) {
  const d = useCommerceDemo();
  const [draft, setDraft] = useState<ProductImageDraft | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [deleting, setDeleting] = useState<ScopedProductMaterial | null>(null);
  const uploadInput = useRef<HTMLInputElement>(null), replaceInput = useRef<HTMLInputElement>(null);
  const skuUploadInput = useRef<HTMLInputElement>(null), skuUploadTarget = useRef('');
  const replacing = useRef<ScopedProductMaterial | null>(null);
  const mounted = useRef(true);
  const live = useRef({ d, product, draft });
  useEffect(() => { live.current = { d, product, draft }; });
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const current = (): ProductImageDraft => {
    const latest = live.current;
    if (isNew) return currentProductImageDraft(latest.product, latest.draft);
    const row = latest.d.products.find(item => item.id === product.id && !item.deleted_at);
    if (!row) throw new Error('商品已不可用，请返回列表刷新。');
    return { product: row, links: latest.d.links, media: latest.d.media.filter(item => !item.placeholder && item.url && !latest.d.materialLibrary.metadata[item.id]?.deletedAt && !latest.d.materialLibrary.metadata[item.id]?.purgedAt) };
  };
  const available = isNew ? draft?.media || [] : d.media.filter(item => !item.placeholder && item.url && !d.materialLibrary.metadata[item.id]?.deletedAt && !d.materialLibrary.metadata[item.id]?.purgedAt);
  const staged = isNew ? currentProductImageDraft(product, draft) : null;
  const row = staged?.product || product;
  const links = staged?.links || d.links;
  const items = (!skuId || row.skus.some(item => item.id === skuId && !item.deleted_at)) ? scopedProductMaterials(row, links, available, skuId).filter(item => item.media.type === 'image') : [];
  const images = items.filter((item, index) => items.findIndex(other => other.media.url === item.media.url) === index).map(item => ({ url: item.media.url, name: item.name, id: item.media.id }));
  const commit = (result: { product: Product; links: Association[] }, files: Media[] = []) => {
    if (isNew) {
      const previous = current();
      setDraft({ ...result, media: [...previous.media, ...files] });
    } else {
      const context = live.current.d;
      context.setProducts(old => old.map(item => item.id === result.product.id ? result.product : item));
      context.setLinks(result.links);
      if (files.length) {
        context.setMedia(old => [...files, ...old]);
        context.setMaterialLibrary(old => ({ ...old, metadata: { ...old.metadata, ...Object.fromEntries(files.map(file => [file.id, { collection: true }])) } }));
      }
    }
  };
  async function choose(files: File[], target?: ScopedProductMaterial, targetSkuId = skuId) {
    if (busy || !d.collectionReady || !files.length) return;
    setError(''); setBusy(true);
    try {
      const { accepted, errors } = selectMaterialFiles(files, []);
      if (errors.length) throw new Error(errors.join('\n'));
      if (target && accepted.length !== 1) throw new Error('替换主图时请选择一张图片。');
      const uploads = accepted.map(file => ({ id: uid('media'), file, name: file.name.slice(0, 150), previewUrl: '' }));
      const newFiles = await readMaterialUploads(uploads, file => new Promise<string>((resolve, reject) => {
        const reader = new FileReader(); reader.onload = () => resolve(String(reader.result));
        reader.onerror = reader.onabort = () => reject(new Error(`${file.name}：图片读取失败。`)); reader.readAsDataURL(file);
      }));
      if (!mounted.current) return;
      const latest = current();
      const additions = newFiles.map(media => ({ media, linkId: uid('link') }));
      const result = target ? replaceScopedProductImage(latest.product, latest.links, latest.media, target, additions[0], targetSkuId) : addScopedProductImages(latest.product, latest.links, latest.media, additions, targetSkuId);
      commit(result, newFiles);
      if (!isNew) live.current.d.setNotice(target ? '主图已替换。' : '图片已添加。');
    } catch (cause) { if (mounted.current) setError(cause instanceof Error ? cause.message : '图片处理失败，请重试。'); }
    finally { if (mounted.current) setBusy(false); }
  }
  const find = (id: string) => items.find(item => item.media.id === id);
  return {
    images, row, busy, error, dirty: !!draft, draft: draft ? staged : null,
    onUpload: () => { if (!busy) uploadInput.current?.click(); },
    onUploadSku: (id: string) => { if (isNew && !busy && row.skus.some(sku => sku.id === id)) { skuUploadTarget.current = id; skuUploadInput.current?.click(); } },
    onReplace: (id: string) => { const item = find(id); if (item && !busy) { replacing.current = item; replaceInput.current?.click(); } },
    onDelete: (id: string) => { const item = find(id); if (item && !busy) setDeleting(item); },
    onReference: (id: string) => { if (!isNew) onReference(id, skuId); },
    controls: <>
      <input ref={uploadInput} hidden type="file" accept={productImageUploadAccept} multiple aria-label="上传商品图片" onChange={event => { const files = Array.from(event.target.files || []); event.target.value = ''; void choose(files); }}/>
      <input ref={replaceInput} hidden type="file" accept={productImageUploadAccept} aria-label="替换商品主图" onChange={event => { const files = Array.from(event.target.files || []); const target = replacing.current; event.target.value = ''; if (target) void choose(files, target); }}/>
      <input ref={skuUploadInput} hidden type="file" accept={productImageUploadAccept} aria-label="上传 SKU 主图文件" onChange={event => {
        const files = Array.from(event.target.files || []), id = skuUploadTarget.current; event.target.value = '';
        if (!files.length || !id) return;
        try { const latest = current(); const target = scopedProductMaterials(latest.product, latest.links, latest.media, id).find(item => item.media.type === 'image'); void choose(files, target, id); }
        catch (cause) { setError(cause instanceof Error ? cause.message : 'SKU 已不可用，请重新选择。'); }
      }}/>
      {deleting && <FormDialog title="删除图片" onClose={() => setDeleting(null)}><div className={f.body}><p>确认删除当前{skuId ? ' SKU' : '主商品'}的「{deleting.name}」？素材库文件及其他对象的图片会保留。</p></div><FormDialogFooter><Button onClick={() => setDeleting(null)}>取消</Button><Button className={s.primary} disabled={busy || !d.collectionReady} onClick={() => {
        try { const latest = current(); commit(removeScopedProductMaterial(latest.product, latest.links, latest.media, deleting, skuId)); setError(''); setDeleting(null); if (!isNew) d.setNotice('图片已删除。'); }
        catch (cause) { setError(cause instanceof Error ? cause.message : '删除失败，请重试。'); setDeleting(null); }
      }}>确认删除</Button></FormDialogFooter></FormDialog>}
    </>,
  };
}
