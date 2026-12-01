"use client";

import { useState, type ReactNode } from 'react';
import { randomId } from '../lib/browser-id';
import { ProgressBar, Tabs } from '@heroui/react';
import { ArrowRight, CircleAlert, Link2, RefreshCw } from 'lucide-react';
import { ImportStepper } from '@/components/ImportStepper';
import { FormDialog, FormDialogFooter, formDialogClasses as f } from '@/components/hero-ui/form-dialog';
import { useCommerceDemo } from './CommerceDemoContext';
import { StudioButton as Button, StudioTextarea as Textarea } from './StudioControls';
import { type CollectionTask } from './collection-service';
import type { Product } from './commerce-demo-data';
import type { LinkSource } from './product-import';
import { ExcelProductImport } from './ProductExcelImport';
import { ImageProductImport } from './ProductImageImport';
import type { ImageImportTask } from './use-image-import-task';
import { ExcelImportStateControls } from './ExcelImportStateControls';
import { LinkImportStateControls } from './LinkImportStateControls';
import { LinkCollectionResults } from './LinkCollectionResults';
import type { LinkCollectionFailure } from './link-collection-results';
import { retryLinkImportScenario } from './product-link-import-demo';
import { cancelLinkImport, changeLinkImportSource, selectLinkImportScenario, startLinkImport } from './link-import-state';
import type { ExcelImportScenario } from './product-import-demo';
import s from './product-import.module.css';

export type ImportMethod = 'link' | 'excel' | 'image';
export type ImportFlowProps = { setBusy: (value: boolean) => void; onClose: () => void; onOpen: (product: Product) => void };
export function downloadImportFile(blob: Blob, name: string) { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
export function ImportSteps({ labels, current }: { labels: string[]; current: number }) { return <ImportStepper labels={labels} current={current}/>; }
export function ImportMeter({ value, label }: { value: number; label: string }) { return <ProgressBar value={value} aria-label={label} className={s.meter}><ProgressBar.Track className={s.track}><ProgressBar.Fill className={s.fill}/></ProgressBar.Track></ProgressBar>; }
export function ImportNotice({ children }: { children: ReactNode }) { return <div className={s.notice} role="alert"><CircleAlert size={15}/><div>{children}</div></div>; }
export function ImportFooter({ children }: { children: ReactNode }) { return <FormDialogFooter className={s.footer}>{children}</FormDialogFooter>; }
export function exportCollectionFailures(tasks: CollectionTask[]) {
  const csv = [['采集类型', '输入行号', '失败链接或 ID', '失败原因码', '失败原因', '采集时间', '批次号', '重试次数'], ...tasks.flatMap(task => task.results.filter(r => r.status === '失败' && !r.resolved && !r.dismissed).map(r => [task.source, r.inputLine ?? '', r.input, r.code, r.message, task.createdAt, task.id, String(r.retries || 0)]))].map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n');
  downloadImportFile(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }), '采集失败清单.csv');
}
export function ProductImportDialog({ method, onClose, onOpen, imageTask }: { method: ImportMethod; imageTask: ImageImportTask; onClose: () => void; onOpen: (product: Product) => void }) {
  const d = useCommerceDemo();
  const [busy, setBusy] = useState(false);
  const [excelStep, setExcelStep] = useState(0);
  const [scenario, setScenario] = useState<{id: ExcelImportScenario | null; revision: number}>({id: null, revision: 0});
  const running = d.linkImport.task?.phase === 'running';
  const controls = method === 'link' ? <LinkImportStateControls active={running ? 'running' : d.linkImport.scenario} disabled={!d.collectionReady} onSelect={id => d.setLinkImport(old => selectLinkImportScenario(old, id))}/> : method === 'excel' ? <ExcelImportStateControls step={excelStep} active={scenario.id} onSelect={id => { setBusy(false); setExcelStep(id.startsWith('store-')?3:id.startsWith('validation-')?1:0); setScenario(old => ({id, revision: old.revision + 1})); }}/> : undefined;
  return <FormDialog title={{ link: '链接采集', excel: 'Excel 导入', image: '识图采集' }[method]} onClose={onClose} busy={busy} dismissOnBackdrop={method === 'image'} sidePanel={controls} wide className={`${s.importDialog} ${method === 'excel' ? s.excelDialog : ''}`}><div className={`${f.body} ${s.body}`}>
    {method === 'link' ? <LinkImport onClose={onClose}/> : method === 'excel' ? <ExcelProductImport key={scenario.revision} scenario={scenario.id || undefined} onStepChange={setExcelStep} onInteract={() => setScenario(old => old.id ? {...old, id: null} : old)} setBusy={setBusy} onClose={onClose} onOpen={onOpen}/> : <ImageProductImport task={imageTask} setBusy={setBusy} onClose={onClose} onOpen={onOpen}/>}
  </div></FormDialog>;
}
function LinkImport({ onClose }: { onClose: () => void }) {
  const d = useCommerceDemo();
  const { source, inputs, task } = d.linkImport;
  const [error, setError] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const running = task?.phase === 'running';

  function collect(value = inputs[source]) {
    try {
      const next = startLinkImport(d.linkImport, value, randomId(), new Date().toISOString());
      d.setLinkImport(old => old.task?.phase === 'running' ? old : next); setError('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : '提交失败，请重试。'); }
  }
  function retry(row: LinkCollectionFailure) {
    if (running) return;
    if (task && d.linkImport.scenario && d.linkImport.scenario !== 'initial') {
      const next = retryLinkImportScenario(task, row.input);
      const failures = next.results.filter(result => result.status === '失败').length;
      d.setLinkImport(old => ({ ...old, task: next, scenario: !failures ? 'success' : failures === next.results.length ? 'failed' : 'partial' }));
    } else collect(row.input);
  }
  return <>
    <Tabs selectedKey={source} onSelectionChange={key => { d.setLinkImport(old => changeLinkImportSource(old, key as LinkSource)); setError(''); }} className={s.sourceTabs}><Tabs.List aria-label="采集来源" className={s.sourceList}>{(['1688', 'Amazon'] as const).map(value => <Tabs.Tab id={value} key={value} isDisabled={running || !d.collectionReady} className={s.sourceTab}>{value === 'Amazon' ? '亚马逊' : value}<Tabs.Indicator className={s.tabIndicator}/></Tabs.Tab>)}</Tabs.List></Tabs>
    {!task ? <>
      <div className={`${s.help} ${s.linkGuide}`}><Link2 size={16}/><div><p>支持 {source === '1688' ? '1688 标准商品链接或 10 位商品 ID' : '亚马逊多站点商品链接或 B0 开头的 ASIN'}。</p><p>每行一条，单次最多 50 条；空行和重复商品自动忽略。{source === 'Amazon' && '每个 ASIN 仅采集当前变体。'}</p><p>重复采集将更新同一来源下对应 SKU 的商品资料（包括已编辑内容），保留创作素材与渠道内容。</p></div></div>
      <Textarea aria-label="商品链接或 ID" disabled={!d.collectionReady} className={s.linkInput} rows={8} value={inputs[source]} onChange={event => { const value = event.target.value; d.setLinkImport(old => ({ ...old, inputs: { ...old.inputs, [source]: value } })); }} placeholder={source === '1688' ? 'https://detail.1688.com/offer/6945218330.htm\n6945218330' : 'https://www.amazon.com/dp/B0C7XK2M1P\nB0C7XK2M1P'}/>
      <div className={`${s.inputFoot} ${s.linkInputFoot}`}><span>已填写 {inputs[source].split('\n').filter(value => value.trim()).length} 条</span></div>
      {error && <ImportNotice>{error}</ImportNotice>}
      <ImportFooter><Button onClick={onClose}>取消</Button><Button className={s.primary} disabled={!inputs[source].trim() || !d.collectionReady} onClick={() => collect()}>开始采集<ArrowRight size={14}/></Button></ImportFooter>
    </> : <>
      <LinkCollectionResults task={task} onRetry={retry} onExport={() => exportCollectionFailures([task])} onEdit={row => { d.setLinkImport(old => ({ ...cancelLinkImport(old), inputs: { ...old.inputs, [source]: row.input } })); setError(''); }}/>
      <ImportFooter>{running ? <><span className={s.footerHint}>关闭后继续采集，重新打开可查看进度</span><Button onClick={() => setConfirmCancel(true)}>取消采集</Button><Button className={s.primary} onClick={onClose}>后台继续</Button></> : <><Button onClick={() => { d.setLinkImport(old => cancelLinkImport(old)); setError(''); }}><RefreshCw size={14}/>再采集一次</Button><Button className={s.primary} onClick={onClose}>返回采集箱<ArrowRight size={14}/></Button></>}</ImportFooter>
    </>}
    {confirmCancel && <FormDialog title="取消采集" onClose={() => setConfirmCancel(false)}><div className={f.body}>确认取消本次采集？取消后可重新输入链接开始采集。</div><FormDialogFooter><Button onClick={() => setConfirmCancel(false)}>继续采集</Button><Button className={s.primary} onClick={() => { d.setLinkImport(old => cancelLinkImport(old)); setConfirmCancel(false); setError(''); }}>确认取消</Button></FormDialogFooter></FormDialog>}
  </>;
}
