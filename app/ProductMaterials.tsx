"use client";

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { Ellipsis, Pencil, Plus, Sparkles, Upload, Video } from 'lucide-react';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/hero-ui/dropdown-menu';
import { FormDialog, FormDialogFooter, formDialogClasses as f } from '@/components/hero-ui/form-dialog';
import { useCommerceDemo } from './CommerceDemoContext';
import { StudioButton as Button, StudioForm, StudioInput as Input } from './StudioControls';
import { uid, type Product } from './commerce-demo-data';
import { skuCode } from './sku-fields';
import { addScopedProductImages, scopedProductMaterials, renameScopedProductMaterial, removeScopedProductMaterial, type ScopedProductMaterial } from './scoped-product-materials';
import { readMaterialUploads, selectMaterialFiles, productImageUploadAccept, type MaterialUpload } from './product-material-upload';
import { useProductGallery } from './use-product-gallery';
import { addProductLibraryPictures } from './product-material-library';
import { ProductMaterialLibraryPicker } from './ProductMaterialLibraryPicker';
import { createProductVideoSamples } from './product-video-mocks';
import s from './product-materials.module.css';

type MaterialKind = 'image' | 'video';
const typeNames = { image: '图片', video: '视频' };

export function ProductMaterials({ product, initialSku, initialMediaId, onCreateVideo, onReferenceImage }: { product: Product; initialSku: string; initialMediaId?: string; onCreateVideo: (skuIds: string[]) => void; onReferenceImage: (mediaId: string, skuId?: string) => void }) {
  const d = useCommerceDemo();
  const skuId = initialSku || undefined;
  const media = d.media.filter(item => !d.materialLibrary.metadata[item.id]?.deletedAt && !d.materialLibrary.metadata[item.id]?.purgedAt);
  const all = scopedProductMaterials(product, d.links, media, skuId);
  const [kind, setKind] = useState<MaterialKind>(() => all.find(item => item.media.id === initialMediaId)?.media.type === 'video' ? 'video' : 'image');
  const [adding, setAdding] = useState(false);
  const [videoState, setVideoState] = useState<'actual' | 'data' | 'empty'>('actual');
  const [videoSamples, setVideoSamples] = useState(() => createProductVideoSamples(product.id, skuId));
  const [preview, setPreview] = useState<ScopedProductMaterial | null>(null);
  const [deleting, setDeleting] = useState<ScopedProductMaterial | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null), [name, setName] = useState(''), [error, setError] = useState('');
  const focus = useRef<HTMLElement>(null);
  const actualVideos = all.filter(item => item.media.type === 'video');
  const items: ScopedProductMaterial[] = kind === 'image' ? all.filter(item => item.media.type === 'image') : videoState === 'empty' ? [] : videoState === 'data' ? videoSamples.map(media => ({ media, name: media.name, source: false })) : actualVideos;
  const previewVideo = (item: ScopedProductMaterial) => videoState === 'data' && videoSamples.some(file => file.id === item.media.id);
  const galleryActions = useProductGallery(product, skuId, false, onReferenceImage);
  const primaryId = all.find(item => item.media.type === 'image')?.media.id;
  useEffect(() => { if (initialMediaId) focus.current?.scrollIntoView({ block: 'center' }); }, [initialMediaId]);
  const current = () => {
    const value = d.products.find(item => item.id === product.id && !item.deleted_at);
    if (!value) throw new Error('商品已不可用，请返回列表刷新。');
    return value;
  };
  const commit = (result: { product: Product; links: typeof d.links; addedMedia?: typeof d.media[number] }) => {
    d.setProducts(old => old.map(item => item.id === result.product.id ? result.product : item));
    d.setLinks(result.links);
    if (result.addedMedia) d.setMedia(old => old.some(file => file.id === result.addedMedia!.id) ? old : [...old, result.addedMedia!]);
  };
  const rename = (item: ScopedProductMaterial) => {
    if (!d.collectionReady) return;
    try {
      if (previewVideo(item)) {
        const value = name.trim(); if (!value || value.length > 150) throw new Error('素材名称须为 1–150 字。');
        setVideoSamples(old => old.map(file => file.id === item.media.id ? { ...file, name: value } : file));
      } else commit(renameScopedProductMaterial(current(), d.links, media, item, name, skuId));
      setRenaming(null); setError(''); d.setNotice('素材名称已更新。');
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : '修改失败，请重试。'); }
  };
  const beginRename = (item: ScopedProductMaterial) => { setName(item.name); setRenaming(item.media.id); setError(''); };
  return <>
    <div className={s.toolbar}>
      <div className={s.materialToolbarLeft}><div className={s.types} role="group" aria-label="素材类型">{(['image', 'video'] as const).map(value => <Button key={value} aria-pressed={kind === value} onClick={() => setKind(value)}>{typeNames[value]}</Button>)}</div>
      {kind === 'video' && <div className={s.videoStateSwitcher} role="group" aria-label="视频数据状态"><span>状态切换</span><Button aria-pressed={items.length > 0} onClick={() => { setVideoSamples(createProductVideoSamples(product.id, skuId)); setVideoState('data'); setRenaming(null); setError(''); }}>有数据</Button><Button aria-pressed={!items.length} onClick={() => { setVideoState('empty'); setRenaming(null); setError(''); }}>无数据</Button></div>}</div>
      {kind === 'image' && <Button className={s.primary} disabled={!d.collectionReady || galleryActions.busy} onClick={() => setAdding(true)}><Plus size={15}/>添加图片</Button>}
      {kind === 'video' && items.length > 0 && <Button className={s.primary} disabled={!d.collectionReady} onClick={() => onCreateVideo(skuId ? [skuId] : [])}><Sparkles size={15}/>AI 视频创作</Button>}
    </div>
    {(error || galleryActions.error) && <p className={s.error} role="alert">{error || galleryActions.error}</p>}
    {items.length ? <div className={s.grid}>{items.map(item => <article key={item.media.id} className={s.card} ref={item.media.id === initialMediaId ? focus : undefined} data-highlighted={item.media.id === initialMediaId || undefined}>
      <Button className={s.thumbnail} aria-label={`预览${item.name}`} onClick={() => setPreview(item)}>{item.media.type === 'video' && !item.media.poster ? <span className={s.placeholder}><Video size={30}/></span> : <Image src={item.media.type === 'video' ? item.media.poster! : item.media.url} alt={item.name} width={360} height={300} unoptimized/>}{item.media.type === 'video' && <span className={s.play}><Video size={21}/></span>}</Button>
      <div className={s.cardMenu}><DropdownMenu><DropdownMenuTrigger asChild><Button className={s.moreButton} aria-label={`素材操作 ${item.name}`}><Ellipsis size={18}/></Button></DropdownMenuTrigger><DropdownMenuContent align="end" aria-label={`${item.name}操作`}>
        {item.media.type === 'video' && <DropdownMenuItem key="rename" disabled={!d.collectionReady} onSelect={() => beginRename(item)}>修改名称</DropdownMenuItem>}
        {item.media.type === 'image' && <DropdownMenuItem key="reference" disabled={!d.collectionReady} onSelect={() => onReferenceImage(item.media.id, skuId)}>引用</DropdownMenuItem>}
        {item.media.type === 'image' && item.media.id === primaryId ? <DropdownMenuItem key="replace" disabled={!d.collectionReady || galleryActions.busy} onSelect={() => galleryActions.onReplace(item.media.id)}>替换</DropdownMenuItem> : <DropdownMenuItem key="delete" className={s.deleteMenuItem} disabled={!d.collectionReady || galleryActions.busy} onSelect={() => { setDeleting(item); setError(''); }}>删除</DropdownMenuItem>}
      </DropdownMenuContent></DropdownMenu></div>
      {item.media.type === 'image' && item.media.id === primaryId && <span className={s.primaryLabel}>主图</span>}
      {renaming === item.media.id ? <Input className={s.nameInput} aria-label="修改素材名称" autoFocus maxLength={150} value={name} onChange={event => setName(event.target.value)} onBlur={() => rename(item)} onKeyDown={event => { if (event.nativeEvent.isComposing) return; if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); } if (event.key === 'Escape') { event.preventDefault(); setRenaming(null); setError(''); } }}/> : <Button className={s.uploadName} aria-label={`修改名称 ${item.name}`} title={item.name} disabled={!d.collectionReady} onClick={() => beginRename(item)}><span>{item.name}</span><Pencil size={13}/></Button>}
    </article>)}</div> : kind === 'video' ? <div className={s.videoEmpty}><Video size={32}/><h3>暂无视频</h3><p>使用商品图片，创作商品展示视频。</p><Button className={s.primary} disabled={!d.collectionReady} onClick={() => onCreateVideo(skuId ? [skuId] : [])}><Sparkles size={15}/>去 AI 视频创作</Button></div> : <p className={s.empty}>暂无图片</p>}
    {deleting && <FormDialog title="删除素材" onClose={() => setDeleting(null)}><div className={f.body}><p>确认删除{skuId ? ` SKU「${skuCode(product.skus.find(sku => sku.id === skuId)!)}」` : '当前主商品'}的「{deleting.name}」？素材库文件及其他商品、SKU 的素材会保留。</p></div><FormDialogFooter><Button onClick={() => setDeleting(null)}>取消</Button><Button className={s.primary} disabled={!d.collectionReady} onClick={() => {
      try {
        if (previewVideo(deleting)) {
          const next = videoSamples.filter(file => file.id !== deleting.media.id); setVideoSamples(next); if (!next.length) setVideoState('empty');
        } else commit(removeScopedProductMaterial(current(), d.links, media, deleting, skuId));
        setDeleting(null); setError(''); d.setNotice('已删除当前对象的素材。');
      }
      catch (cause) { setError(cause instanceof Error ? cause.message : '删除失败，请重试。'); setDeleting(null); }
    }}>确认删除</Button></FormDialogFooter></FormDialog>}
    {adding && <AddProductMaterialDialog product={product} initialScope={skuId ? `sku:${skuId}` : 'spu'} onClose={() => setAdding(false)} onAdded={() => { setKind('image'); setAdding(false); }}/>}
    {preview && <FormDialog title={preview.name} onClose={() => setPreview(null)} wide><div className={s.preview}>{preview.media.type === 'video' ? <video src={preview.media.url} poster={preview.media.poster} controls playsInline/> : <Image src={preview.media.url} alt={preview.name} width={960} height={720} unoptimized/>}</div></FormDialog>}
    {galleryActions.controls}
  </>;
}

export function AddProductMaterialDialog({ product, initialScope, onClose, onAdded }: { product: Product; initialScope: string; onClose: () => void; onAdded: (scope: string) => void }) {
  const d = useCommerceDemo();
  const scope = initialScope;
  const [selected, setSelected] = useState<string[]>([]);
  const live = useRef(d);
  useEffect(() => { live.current = d; });
  const [pendingUploads, setPendingUploads] = useState<MaterialUpload[]>([]);
  const savingRef = useRef(false);
  const [error, setError] = useState(''), [saving, setSaving] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  function choose(files: File[]) {
    if (savingRef.current || !d.collectionReady) return;
    const { accepted, errors } = selectMaterialFiles(files, []);
    setPendingUploads([]);
    if (errors.length) { setError(errors.join('\n')); return; }
    if (!accepted.length) return;
    const uploads = accepted.map(file => ({ id: uid('media'), file, name: file.name.trim().slice(0, 150), previewUrl: '' }));
    void save(uploads);
  }
  async function save(uploads?: MaterialUpload[]) {
    if (savingRef.current || !d.collectionReady || (uploads ? !uploads.length : !selected.length || !d.materialReady)) return;
    savingRef.current = true;
    setSaving(true); setError(''); setPendingUploads(uploads || []);
    try {
      const items = uploads ? await readMaterialUploads(uploads, file => new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reader.onabort = () => reject(new Error(`${file.name}：文件读取失败，请重新选择。`));
        reader.readAsDataURL(file);
      })) : [];
      const context = live.current;
      const current = context.products.find(item => item.id === product.id && !item.deleted_at);
      if (!current) throw new Error('商品已不可用，请返回列表刷新。');
      const skuId = scope === 'spu' ? undefined : scope.slice(4);
      const media = context.media.filter(item => !context.materialLibrary.metadata[item.id]?.deletedAt && !context.materialLibrary.metadata[item.id]?.purgedAt);
      const result = !uploads ? addProductLibraryPictures(current, context.links, media, context.materialLibrary, selected, skuId) : addScopedProductImages(current, context.links, media, items.map(item => ({ media: item, linkId: uid('link') })), skuId);
      context.setProducts(old => old.map(item => item.id === current.id ? result.product : item));
      context.setLinks(result.links);
      if (items.length) {
        context.setMedia(old => [...items, ...old]);
        context.setMaterialLibrary(old => ({ ...old, metadata: { ...old.metadata, ...Object.fromEntries(items.map(item => [item.id, { ...old.metadata[item.id], collection: true }])) } }));
      }
      context.setNotice(`已添加 ${uploads ? items.length : new Set(selected).size} 张图片。`); onAdded(scope);
    } catch (cause) { setError(cause instanceof Error ? cause.message : '添加失败，请重试。'); setSaving(false); savingRef.current = false; }
  }
  return <FormDialog title="添加素材" onClose={onClose} busy={saving} className={s.addDialog}>
    <StudioForm id="add-product-material" onSubmit={event => { event.preventDefault(); void save(); }} className={`${f.body} ${s.form}`}>
      <p className={s.uploadHint}>添加到：{scope === 'spu' ? '当前主商品' : `SKU ${skuCode(product.skus.find(sku => sku.id === scope.slice(4))!)}`}</p>
      <div className={s.addMethods}><span>从素材库选择</span><Button className={s.uploadAction} disabled={saving || !d.collectionReady} onClick={() => input.current?.click()}><Upload size={14}/>上传图片</Button></div>
      <p className={s.uploadHint}>WEBP / PNG / JPG · 单次最多 10 张 · 每张不超过 10MB。选择文件后直接上传。</p>
      <ProductMaterialLibraryPicker product={product} skuId={scope === 'spu' ? undefined : scope.slice(4)} selected={selected} disabled={saving || !d.materialReady} onToggle={id => setSelected(old => old.includes(id) ? old.filter(item => item !== id) : [...old, id])}/>
      {saving && pendingUploads.length > 0 && <p className={s.uploadHint} role="status">正在上传 {pendingUploads.length} 张图片…</p>}
      {error && <p className={s.error} role="alert">{error}</p>}
      {!saving && error && pendingUploads.length > 0 && <Button onClick={() => void save(pendingUploads)}>重试上传</Button>}
    </StudioForm>
    <input ref={input} hidden aria-label="上传商品素材" type="file" accept={productImageUploadAccept} multiple disabled={saving || !d.collectionReady} onChange={event => { const files = Array.from(event.target.files || []); event.target.value = ''; if (files.length) choose(files); }}/>
    <FormDialogFooter><span className={s.librarySelectedCount}>已选 {selected.length} 张</span><Button disabled={saving} onClick={onClose}>取消</Button><Button form="add-product-material" type="submit" className={s.primary} disabled={!selected.length || !d.materialReady || saving || !d.collectionReady}>{saving ? pendingUploads.length ? '正在上传…' : '正在添加…' : '确认添加'}</Button></FormDialogFooter>
  </FormDialog>;
}
