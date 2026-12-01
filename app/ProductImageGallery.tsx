"use client";

import Image from 'next/image';
import { useState } from 'react';
import { Ellipsis, Images, LoaderCircle, Plus } from 'lucide-react';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/hero-ui/dropdown-menu';
import s from './product-image-gallery.module.css';

export type GalleryImage = { url: string; name: string; id: string };

type Props = {
  images: GalleryImage[]; title: string; disabled?: boolean; uploading?: boolean; canReference?: boolean;
  onUpload: () => void; onReference: (id: string) => void; onReplace: (id: string) => void; onDelete: (id: string) => void;
};

export function ProductImageGallery({ images, title, disabled, uploading, canReference = true, onUpload, onReference, onReplace, onDelete }: Props) {
  const [selectedUrl, setSelectedUrl] = useState('');
  const [failed, setFailed] = useState<Set<string>>(new Set());
  const [menuOpen, setMenuOpen] = useState(false);
  const selected = images.find(image => image.url === selectedUrl) || images[0];
  const primary = selected?.id === images[0]?.id;
  const unavailable = (url: string) => setFailed(previous => new Set([...previous, url]));
  const select = (url: string) => { if (!menuOpen) setSelectedUrl(url); };

  return <section className={s.gallery} aria-label="商品图片">
    <div className={s.mainImage} aria-live="polite" aria-atomic="true">
      {selected && !failed.has(selected.url) ? <Image key={selected.url} src={selected.url} alt={`${title} · ${selected.name || '商品图片'}`} width={720} height={720} unoptimized onError={() => unavailable(selected.url)}/> : <div className={s.placeholder}><Images size={36} strokeWidth={1.25}/><span>{selected ? '图片加载失败' : '暂无图片'}</span></div>}
      {selected && <>
        {primary && <span className={s.primaryTag}>主图</span>}
        <div className={s.imageMenu}><DropdownMenu onOpenChange={setMenuOpen}><DropdownMenuTrigger asChild><button type="button" className={s.more} aria-label={`图片操作 ${selected.name}`} disabled={disabled}><Ellipsis size={18}/></button></DropdownMenuTrigger><DropdownMenuContent align="end">
          <DropdownMenuItem key="reference" disabled={disabled || !canReference} title={!canReference ? '请先保存商品，再引用图片。' : undefined} onSelect={() => onReference(selected.id)}>引用</DropdownMenuItem>
          {primary ? <DropdownMenuItem key="replace" disabled={disabled} onSelect={() => onReplace(selected.id)}>替换</DropdownMenuItem> : <DropdownMenuItem key="delete" className={s.delete} disabled={disabled} onSelect={() => onDelete(selected.id)}>删除</DropdownMenuItem>}
        </DropdownMenuContent></DropdownMenu></div>
      </>}
    </div>
    <div className={s.thumbnails} role="group" aria-label="选择商品图片">{images.map((image, index) => <button key={image.url} type="button" className={s.thumbnail} aria-label={`查看第 ${index + 1} 张图片${image.name ? `：${image.name}` : ''}`} aria-pressed={selected?.url === image.url} onMouseEnter={() => select(image.url)} onFocus={() => select(image.url)} onClick={() => select(image.url)}>
      {failed.has(image.url) ? <Images size={22} strokeWidth={1.25}/> : <Image src={image.url} alt={image.name || `${title} 图片 ${index + 1}`} width={80} height={80} unoptimized onError={() => unavailable(image.url)}/>}
    </button>)}<button type="button" className={`${s.thumbnail} ${s.upload}`} aria-label={uploading ? '正在上传图片' : '上传图片'} title="上传图片，可一次选择多张" disabled={disabled} onClick={onUpload}>{uploading ? <LoaderCircle size={21} className={s.spinning}/> : <Plus size={25} strokeWidth={1.5}/>}</button></div>
  </section>;
}
