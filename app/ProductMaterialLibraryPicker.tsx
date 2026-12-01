"use client";

import Image from 'next/image';
import { useState } from 'react';
import { Images, Search, X } from 'lucide-react';
import { useCommerceDemo } from './CommerceDemoContext';
import { StudioButton as Button, StudioInput as Input, StudioSelect as Select } from './StudioControls';
import type { Product } from './commerce-demo-data';
import type { MaterialSpace } from './material-library-data';
import { productLibraryPictures, productPictureAlreadyAdded } from './product-material-library';
import s from './product-materials.module.css';

export function ProductMaterialLibraryPicker({ product, skuId, selected, onToggle, disabled }: { product: Product; skuId?: string; selected: string[]; onToggle: (id: string) => void; disabled: boolean }) {
  const d = useCommerceDemo();
  const [space, setSpace] = useState<MaterialSpace>('personal'), [query, setQuery] = useState(''), [folder, setFolder] = useState('all');
  const folders = d.materialLibrary.folders.filter(item => item.space === space && !item.deletedAt);
  const activeFolder = folder === 'all' || folder === 'root' || folders.some(item => item.id === folder) ? folder : 'all';
  const files = productLibraryPictures(d.media, d.materialLibrary, space, query, activeFolder);
  const media = d.media.filter(item => !d.materialLibrary.metadata[item.id]?.deletedAt && !d.materialLibrary.metadata[item.id]?.purgedAt);
  return <section className={s.libraryPicker} aria-label="素材库图片选择">
    <div className={s.librarySearchRow}>
      <Select aria-label="素材空间" value={space} disabled={disabled} onChange={event => { setSpace(event.target.value as MaterialSpace); setFolder('all'); }}><option value="personal">我的</option><option value="enterprise">企业共享</option></Select>
      <label className={s.librarySearch}><Search size={15}/><Input aria-label="搜索素材名称" placeholder="搜索素材名称" value={query} disabled={disabled} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.preventDefault(); }}/>{query && <Button aria-label="清空素材搜索" disabled={disabled} onClick={() => setQuery('')}><X size={14}/></Button>}</label>
    </div>
    <div className={s.libraryFilters}><span>图片</span><Select aria-label="素材文件夹" value={activeFolder} disabled={disabled} onChange={event => setFolder(event.target.value)}><option value="all">全部文件夹</option><option value="root">未分组</option>{folders.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</Select></div>
    <div className={s.libraryList} role="group" aria-label="选择素材库图片">{!d.materialReady ? <p className={s.libraryEmpty} role="status">正在读取素材…</p> : files.length ? files.map(file => {
      const added = productPictureAlreadyAdded(product, d.links, media, file, skuId);
      return <label className={s.libraryRow} key={file.id} data-selected={selected.includes(file.id) || undefined} data-disabled={added || undefined}>
        <input type="checkbox" aria-label={`选择图片 ${file.name}`} checked={added || selected.includes(file.id)} disabled={disabled || added} onChange={() => onToggle(file.id)}/>
        <Image src={file.url} alt="" width={180} height={180} unoptimized/>
        {added && <small>已添加</small>}
      </label>;
    }) : <div className={s.libraryEmpty}><Images size={26}/><p>{query || activeFolder !== 'all' ? '没有匹配的图片' : '暂无图片素材'}</p>{(query || activeFolder !== 'all') && <Button onClick={() => { setQuery(''); setFolder('all'); }}>清空筛选</Button>}</div>}</div>
  </section>;
}
