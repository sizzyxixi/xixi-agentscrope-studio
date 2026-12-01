"use client";
import Image from 'next/image';
import { useState } from 'react';
import { ArrowLeft, ChevronDown, Images, Plus } from 'lucide-react';
import { useCommerceDemo } from './CommerceDemoContext';
import { DemoModal } from './CommercePanels';
import { StudioButton as Button } from './StudioControls';
import { uid, type Product, type Sku } from './commerce-demo-data';
import { productReferences } from './product-readiness';
import { productAssets } from './product-images';
import { useProductGallery } from './use-product-gallery';
import info from './product-information.module.css';
import { ProductImageGallery } from './ProductImageGallery';
import { productFieldValues, productTitle, productCode } from './product-fields';
import { skuCode, skuFieldValues, skuImageUrls, skuPrice, skuSpec } from './sku-fields';
import { removeProductSku, saveProductDraft, saveSpuInformation, saveSkuInformation } from './product-editor';
import { ProductInformation, ProductInformationEditor } from './ProductInformation';
import { SkuArchiveInformation } from './SkuArchiveInformation';
import { SkuFieldsEditor } from './SkuFieldsEditor';
import { AddProductMaterialDialog, ProductMaterials } from './ProductMaterials';
import s from './product-workspace.module.css';
import e from './product-catalog-editing.module.css';
import gallery from './product-image-gallery.module.css';
const detailTabs = ['基础资料', '素材'];
const draftSkus = (product: Product) => product.skus.map(sku => ({ ...structuredClone(sku), ...skuFieldValues(sku) }));

export function ProductDetail({ product, initialSku, initialEditing = false, isNew = false, onBack, onSaved, onCreateVideo, onReferenceImage }: {
  product: Product; initialSku: string; initialEditing?: boolean; isNew?: boolean; onBack: () => void; onSaved: (product: Product) => void; onCreateVideo: (skuIds: string[]) => void; onReferenceImage: (mediaId: string, skuId?: string) => void;
}) {
  const d = useCommerceDemo();
  const [editing, setEditing] = useState(initialEditing || isNew);
  const [skus, setSkus] = useState<Sku[]>(() => draftSkus(product));
  const [fields, setFields] = useState(() => productFieldValues(product));
  const [baseline, setBaseline] = useState(() => !isNew && initialSku && product.skus.some(sku => sku.id === initialSku) ? JSON.stringify(skuFieldValues(product.skus.find(sku => sku.id === initialSku)!)) : JSON.stringify([productFieldValues(product), product.skus.map(skuFieldValues)]));
  const [error, setError] = useState('');
  const [pendingLeave, setPendingLeave] = useState<'back' | 'cancel' | null>(null);
  const [removingSku, setRemovingSku] = useState(false);
  const [addingImages, setAddingImages] = useState(false);
  const tabs = isNew ? ['基础资料', 'SKU 档案'] : detailTabs;
  const tab = tabs.includes(d.productTab) ? d.productTab : '基础资料';
  const selectedSku = !isNew && initialSku ? product.skus.find(sku => sku.id === initialSku && !sku.deleted_at) : undefined;
  const media = d.media.filter(item => !item.placeholder && item.url && !d.materialLibrary.metadata[item.id]?.deletedAt && !d.materialLibrary.metadata[item.id]?.purgedAt);
  const pictures = useProductGallery(isNew ? { ...product, skus } : product, selectedSku?.id, isNew, onReferenceImage);
  const images = pictures.images;
  const cover = images[0]?.url;
  const title = selectedSku ? skuCode(selectedSku) : isNew ? '新建商品' : productTitle(product);
  const dirty = editing && (pictures.dirty || pictures.busy || (selectedSku ? JSON.stringify(skuFieldValues(skus.find(sku => sku.id === selectedSku.id)!)) !== baseline : baseline !== JSON.stringify([fields, skus.map(skuFieldValues)])));
  const reset = () => { setSkus(draftSkus(product)); setFields(productFieldValues(product)); setBaseline(selectedSku ? JSON.stringify(skuFieldValues(selectedSku)) : JSON.stringify([productFieldValues(product), product.skus.map(skuFieldValues)])); setError(''); };
  const cancel = () => { if (isNew) onBack(); else { reset(); setEditing(false); } };
  const leave = (action: 'back' | 'cancel') => { if (dirty) setPendingLeave(action); else if (action === 'back') onBack(); else cancel(); };
  const save = () => {
    if (!editing || !d.collectionReady || pictures.busy) return;
    try {
      const current = d.products.find(item => item.id === product.id && !item.deleted_at);
      if (!isNew && !current) throw new Error('商品已不可用，请返回列表刷新。');
      const source = isNew ? pictures.row : current || product;
      const now = new Date().toISOString();
      const saved = isNew ? saveProductDraft(source, skus, fields, d.products, now, true) : selectedSku ? saveSkuInformation(source, skus.find(sku => sku.id === selectedSku.id)!, d.products, now) : saveSpuInformation(source, fields, d.products, now);
      if (isNew && pictures.draft) {
        const draft = pictures.draft;
        const files = draft.media.filter(file => draft.links.some(link => link.mediaId === file.id));
        d.setMedia(old => [...files, ...old]);
        d.setLinks(old => [...old, ...draft.links]);
        d.setMaterialLibrary(old => ({ ...old, metadata: { ...old.metadata, ...Object.fromEntries(files.map(file => [file.id, { collection: true }])) } }));
      }
      d.setProducts(old => isNew ? [saved, ...old] : old.map(item => item.id === saved.id ? saved : item));
      setSkus(draftSkus(saved)); setFields(productFieldValues(saved));
      setBaseline(selectedSku ? JSON.stringify(skuFieldValues(saved.skus.find(sku => sku.id === selectedSku.id)!)) : JSON.stringify([productFieldValues(saved), saved.skus.map(skuFieldValues)]));
      setEditing(false); setError(''); onSaved(saved); d.setNotice(selectedSku ? 'SKU 资料已保存。' : '商品资料已保存。');
    } catch (cause) { setError(cause instanceof Error ? cause.message : '保存失败，请重试。'); }
  };
  if (initialSku && !isNew && !selectedSku) return <div className={s.empty}><p>SKU 已不可用，请返回列表重新选择。</p><Button onClick={onBack}>返回采集箱</Button></div>;
  return <>
    <Button className={s.back} onClick={() => leave('back')}><ArrowLeft size={15}/>采集箱<span>/</span><span>{title}</span></Button>
    <header className={s.detailHeading}>{cover ? <Image src={cover} alt={title} width={76} height={76} unoptimized/> : <div className={s.detailImagePlaceholder}><Images size={24}/></div>}<div><h1>{title}</h1>{!isNew && <p>{selectedSku ? <>{productTitle(product)}<span>·</span>{skuSpec(selectedSku) || '—'}</> : <>{product.brand_name || product.brand || '—'}<span>·</span>{productCode(product)}<span>·</span>{product.skus.length} 个 SKU</>}</p>}</div>
      <div className={s.detailActions}>{editing ? <>{selectedSku && <Button className={s.skuRemoveAction} disabled={!d.collectionReady} onClick={() => setRemovingSku(true)}>删除 SKU</Button>}<Button onClick={() => leave('cancel')}>取消</Button><Button className={s.primary} type="submit" form="product-detail-form" disabled={!d.collectionReady || pictures.busy}>保存</Button></> : <><Button onClick={() => { reset(); setEditing(true); if (tab === '素材') d.setProductTab('基础资料'); }}>编辑资料</Button></>}</div>
    </header>
    <nav className={s.tabs} aria-label="商品详情" role="tablist">{tabs.map((value, index) => <button type="button" key={value} id={`detail-tab-${value}`} role="tab" tabIndex={tab === value ? 0 : -1} disabled={isNew && value === '素材'} aria-selected={tab === value} aria-controls="product-detail-panel" onClick={() => d.setProductTab(value)} onKeyDown={event => {
      const options = isNew ? tabs.slice(0, 2) : tabs;
      const next = event.key === 'ArrowRight' ? (index + 1) % options.length : event.key === 'ArrowLeft' ? (index + options.length - 1) % options.length : event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : -1;
      if (next < 0) return; event.preventDefault(); d.setProductTab(options[next]); document.getElementById(`detail-tab-${options[next]}`)?.focus();
    }}>{value}</button>)}</nav>
    {(error || pictures.error) && <p className={e.saveError} role="alert">{error || pictures.error}</p>}
    <form id="product-detail-form" noValidate onSubmit={event => { event.preventDefault(); save(); }}>
      <div id="product-detail-panel" role="tabpanel" aria-labelledby={`detail-tab-${tab}`}>
        {tab === '基础资料' && (selectedSku ? <div className={info.groups}><div className={info.basicOverview}>
          <ProductImageGallery images={images} title={title} disabled={!d.collectionReady || pictures.busy} uploading={pictures.busy} canReference={!isNew} onUpload={() => isNew ? pictures.onUpload() : setAddingImages(true)} onReplace={pictures.onReplace} onDelete={pictures.onDelete} onReference={pictures.onReference}/>
          <section className={info.overviewInformation} aria-label="SKU 基础信息"><h2 className={info.informationTitle}>SKU 信息</h2>{editing ? <SkuFieldsEditor sku={skus.find(sku => sku.id === selectedSku.id)!} index={0} onChange={next => setSkus(old => old.map(sku => sku.id === next.id ? next : sku))}/> : <SkuArchiveInformation sku={selectedSku}/>}</section>
        </div></div> : editing ? <ProductInformationEditor product={product} values={fields} onChange={setFields} gallery={<ProductImageGallery images={images} title={title} disabled={!d.collectionReady || pictures.busy} uploading={pictures.busy} canReference={!isNew} onUpload={() => isNew ? pictures.onUpload() : setAddingImages(true)} onReplace={pictures.onReplace} onDelete={pictures.onDelete} onReference={pictures.onReference}/>}/> : <ProductInformation product={product} gallery={<ProductImageGallery images={images} title={title} disabled={!d.collectionReady || pictures.busy} uploading={pictures.busy} canReference={!isNew} onUpload={() => isNew ? pictures.onUpload() : setAddingImages(true)} onReplace={pictures.onReplace} onDelete={pictures.onDelete} onReference={pictures.onReference}/>}/>)}
        {isNew && tab === 'SKU 档案' && <SkuArchive product={pictures.row} skus={editing ? skus : product.skus} initialSku={initialSku} editing={editing} media={media} onChange={setSkus} imageBusy={pictures.busy} onUploadImage={pictures.onUploadSku}/>}
        {tab === '素材' && !isNew && <ProductMaterials key={`${product.id}-${initialSku}-${d.productMaterialFocus?.key || ''}`} product={product} onCreateVideo={onCreateVideo} onReferenceImage={onReferenceImage} initialSku={selectedSku?.id || ''} initialMediaId={d.productMaterialFocus?.mediaId}/>}
      </div>
    </form>
    {pictures.controls}
    {addingImages && <AddProductMaterialDialog product={product} initialScope={selectedSku ? `sku:${selectedSku.id}` : 'spu'} onClose={() => setAddingImages(false)} onAdded={() => setAddingImages(false)}/>}
    {removingSku && selectedSku && <DemoModal title="删除 SKU" onClose={() => setRemovingSku(false)}><p className={s.bodyText}>是否确认删除 SKU「{skuCode(selectedSku)}」？</p><div className={s.modalFooter}><Button onClick={() => setRemovingSku(false)}>取消</Button><Button className={s.primary} disabled={!d.collectionReady} onClick={() => {
      try {
        const current = d.products.find(item => item.id === product.id && !item.deleted_at);
        if (!current) throw new Error('商品已不可用，请返回列表刷新。');
        const result = removeProductSku(current, selectedSku.id, d.links);
        d.setProducts(old => old.map(item => item.id === current.id ? result.product : item)); d.setLinks(result.links);
        d.setReferenceSkus(old => old.filter(id => id !== selectedSku.id)); setRemovingSku(false); d.setNotice('SKU 已删除。'); onBack();
      } catch (cause) { setRemovingSku(false); setError(cause instanceof Error ? cause.message : '删除失败，请重试。'); }
    }}>确认删除</Button></div></DemoModal>}
    {pendingLeave && <DemoModal title="放弃未保存的修改？" onClose={() => setPendingLeave(null)}><p className={s.bodyText}>商品资料尚未保存，确认放弃本次修改？</p><div className={s.modalFooter}><Button onClick={() => setPendingLeave(null)}>继续编辑</Button><Button className={s.primary} onClick={() => { const action = pendingLeave; setPendingLeave(null); if (action === 'back') onBack(); else cancel(); }}>放弃修改</Button></div></DemoModal>}
  </>;
}

function SkuArchive({ product, skus, initialSku, editing, media, onChange, imageBusy, onUploadImage }: { product: Product; skus: Sku[]; initialSku: string; editing: boolean; media: ReturnType<typeof useCommerceDemo>['media']; onChange: (skus: Sku[]) => void; imageBusy: boolean; onUploadImage: (id: string) => void }) {
  const d = useCommerceDemo();
  const [expanded, setExpanded] = useState<Set<string>>(new Set([initialSku || skus[0]?.id].filter(Boolean)));
  const add = () => { const id = uid('sku'); onChange([...skus, { id, code: '', spec: '', color: '' }]); setExpanded(old => new Set([...old, id])); };
  return <div className={s.skuArchive}>{!skus.length && <p className={e.emptySkus}>暂无 SKU{editing ? '，可添加 SKU 后继续编辑。' : '。'}</p>}{skus.map((sku, index) => {
    const image = skuImageUrls(product.skus.find(item => item.id === sku.id) || sku)[0] || productReferences(product, d.links, media, sku.id)[0]?.url || productAssets(product.id, d.links, media, sku.id).find(item => item.media.type === 'image')?.media.url;
    const open = expanded.has(sku.id);
    return <section className={s.skuAccordion} key={sku.id}>
      <div className={s.skuAccordionHeading}><h2><Button className={s.skuAccordionHeader} id={`sku-heading-${sku.id}`} aria-label={`${open ? '收起' : '展开'} SKU ${skuCode(sku) || index + 1}`} aria-expanded={open} aria-controls={`sku-panel-${sku.id}`} onClick={() => setExpanded(old => { const next = new Set(old); if (open) next.delete(sku.id); else next.add(sku.id); return next; })}>
        {image ? <Image src={image} alt={skuCode(sku)} width={52} height={52} unoptimized/> : <span className={s.skuImagePlaceholder}><Images size={20}/></span>}
        <span className={s.skuHeaderCode}>{skuCode(sku) || '新 SKU'}</span><span className={s.skuHeaderSpec}>{skuSpec(sku) || '—'}</span><span className={s.skuHeaderPrice}>价格<strong>{skuPrice(sku).trim() || '—'}</strong></span><ChevronDown size={17} className={open ? s.skuChevronOpen : ''}/>
      </Button></h2>{editing && <Button className={s.skuRemoveAction} aria-label={`删除 SKU ${skuCode(sku) || index + 1}`} onClick={() => onChange(skus.filter(item => item.id !== sku.id))}>删除 SKU</Button>}</div>
      <div id={`sku-panel-${sku.id}`} role="region" aria-labelledby={`sku-heading-${sku.id}`} hidden={!open} className={s.skuAccordionBody}>
        {editing ? <div className={gallery.skuWithImage}><button type="button" className={gallery.skuUpload} aria-label={`${image ? '替换' : '上传'} SKU ${skuCode(sku) || index + 1} 主图`} disabled={imageBusy || !d.collectionReady} onClick={() => onUploadImage(sku.id)} aria-busy={imageBusy}>
          {image ? <><Image src={image} alt={`${skuCode(sku) || `SKU ${index + 1}`} 主图`} width={300} height={300} unoptimized/><span className={gallery.replaceLabel}>替换主图</span></> : <span><Plus size={28} strokeWidth={1.25}/><span>上传主图</span></span>}
        </button><SkuFieldsEditor sku={sku} index={index} onChange={next => onChange(skus.map(item => item.id === sku.id ? next : item))}/></div> : <SkuArchiveInformation sku={sku}/>}
      </div>
    </section>;
  })}{editing && <Button className={e.addSku} onClick={add}><Plus size={14}/>添加 SKU</Button>}</div>;
}
