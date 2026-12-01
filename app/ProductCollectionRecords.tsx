"use client";
import { useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FileClock, RefreshCw, Trash2 } from 'lucide-react';
import { useCommerceDemo } from './CommerceDemoContext';
import { StudioButton as Button, StudioInput as Input, StudioSelect as Select } from './StudioControls';
import type { LinkSource } from './product-import';
import type { ImportMethod } from './ProductImportDialog';
import { type CollectionTask } from './collection-service';
import { exportCollectionFailures } from './ProductImportDialog';
import { collectionFailurePage } from './collection-failures';
import s from './product-import.module.css';

const date = (value: string) => new Date(value).toLocaleString('zh-CN', { hour12: false });
export function ProductCollectionRecords({ onTask, onImport }: { onTask: (id: string) => void; onImport: (method: ImportMethod) => void }) {
  const d = useCommerceDemo();
  const [selected, setSelected] = useState<string[]>([]), [query, setQuery] = useState(''), [confirm, setConfirm] = useState(false);
  const [page, setPage] = useState(1), [pageSize, setPageSize] = useState(10);
  const view = collectionFailurePage(d.collectionTasks, query, page, pageSize);
  const failures = view.filtered;
  const selection = view.items.filter(row => selected.includes(row.key));
  const changePage = (next: number) => { setPage(next); setSelected([]); setConfirm(false); };
  function remove() { selection.forEach(({ task, result }) => d.dismissCollectionFailure(task.id, result.input)); setSelected([]); setConfirm(false); }
  const busy = (source: CollectionTask['source'], input: string) => d.collectionTasks.some(task => task.source === source && task.phase === 'running' && task.results.some(row => row.input === input));
  return <div className={s.records}>
      <div className={s.recordsToolbar}><Input aria-label="搜索失败记录" value={query} onChange={e => { setQuery(e.target.value); changePage(1); }} placeholder="搜索来源、源标识或失败原因"/><Button disabled={!selection.length} onClick={() => setConfirm(true)}><Trash2 size={13}/>删除 {selection.length || ''}</Button><Button title="导出全部符合搜索条件的失败记录" disabled={!failures.length} onClick={() => exportCollectionFailures(failures.map(({ task, result }) => ({ ...task, results: [result] })))}><Download size={13}/>导出失败清单</Button></div>
      {confirm && <div className={s.deletePrompt} role="alert"><span>删除所选的 {selection.length} 条失败记录？</span><Button onClick={() => setConfirm(false)}>取消</Button><Button onClick={remove}>确认删除</Button></div>}
      {failures.length ? <div className={s.tableWrap}><table className={s.table}><thead><tr><th><Input type="checkbox" aria-label="选择本页失败记录" checked={failures.length > 0 && view.items.every(row => selected.includes(row.key))} onChange={e => setSelected(e.target.checked ? view.items.map(row => row.key) : [])}/></th><th>采集类型</th><th>源标识</th><th>失败原因</th><th>采集时间</th><th>操作</th></tr></thead><tbody>{view.items.map(({ task, result, key }) => <tr key={key}><td><Input type="checkbox" aria-label={`选择${result.input}`} checked={selected.includes(key)} onChange={e => setSelected(old => e.target.checked ? [...old, key] : old.filter(id => id !== key))}/></td><td>{task.source === 'Excel' ? 'Excel 导入' : task.source === '识图' ? '识图采集' : task.source === '1688' ? '1688链接' : `${task.source} 链接采集`}</td><td><span className={s.truncate} title={result.input}>{result.input}</span><small className={s.retryHint}>{task.id.slice(0, 8)} · 已自动重试 {result.retries || 0} 次</small></td><td><code>{result.code}</code><br/>{result.message}</td><td>{date(task.createdAt)}</td><td><div className={s.inlineActions}><Button disabled={busy(task.source, result.input)} onClick={() => task.source === 'Excel' || task.source === '识图' ? onImport(task.source === 'Excel' ? 'excel' : 'image') : ['LINK_INVALID', 'PLAT_MISMATCH'].includes(result.code) ? onTask(task.id) : onTask(d.startCollection(result.input, task.source as LinkSource))}>{(['LINK_INVALID', 'PLAT_MISMATCH'].includes(result.code) || ['Excel', '识图'].includes(task.source)) && <RefreshCw size={12}/>}{['LINK_INVALID', 'PLAT_MISMATCH'].includes(result.code) ? '修改' : ['Excel', '识图'].includes(task.source) ? '重新导入' : '重试'}</Button><Button onClick={() => { setSelected([key]); setConfirm(true); }}>删除</Button></div></td></tr>)}</tbody></table></div> : <div className={s.recordsEmpty}><FileClock size={25}/><h3>暂无采集失败记录</h3><p>失败项会保留来源与原因，可在这里重试或删除。</p></div>}
      {view.total > 0 && <div className={s.failurePagination} aria-label="采集失败记录分页">
        <span>第 {view.start}–{view.end} 条，共 {view.total} 条</span>
        <div><Select aria-label="每页失败记录数量" value={String(pageSize)} onChange={event => { setPageSize(Number(event.target.value)); changePage(1); }}>{[10, 20, 50].map(size => <option key={size} value={size}>{size} 条 / 页</option>)}</Select>
          <Button aria-label="上一页失败记录" disabled={view.page === 1} onClick={() => changePage(view.page - 1)}><ChevronLeft size={15}/></Button>
          <span aria-live="polite">{view.page} / {view.pageCount}</span>
          <Button aria-label="下一页失败记录" disabled={view.page === view.pageCount} onClick={() => changePage(view.page + 1)}><ChevronRight size={15}/></Button>
        </div>
      </div>}
  </div>;
}
