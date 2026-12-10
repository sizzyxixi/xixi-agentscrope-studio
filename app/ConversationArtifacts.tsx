"use client";

import { useState, type ReactNode } from "react";
import { FileCode2, FileText, LayoutGrid, List, RefreshCw, Search, X } from "lucide-react";
import { StudioButton, StudioInput } from "./StudioControls";
import s from "./conversation-artifacts.module.css";

export function ConversationArtifacts<T>({ items, getName, getKey, renderItem, onRefresh, loading = false, error, tools, grid: controlledGrid, onGridChange, emptyText = "AI 在对话中生成的文件会显示在这里。" }: {
  items: readonly T[]; getName: (item: T) => string; getKey: (item: T) => string;
  renderItem: (item: T) => ReactNode; onRefresh?: () => void; loading?: boolean; error?: string;
  tools?: ReactNode; grid?: boolean; onGridChange?: (grid: boolean) => void; emptyText?: string;
}) {
  const [query, setQuery] = useState("");
  const [localGrid, setLocalGrid] = useState(false);
  const grid = controlledGrid ?? localGrid;
  const changeView = (next: boolean) => { setLocalGrid(next); onGridChange?.(next); };
  const visible = items.filter(item => getName(item).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return <section className={s.browser} aria-label="会话产物">
    <div className={s.toolbar}>
      <label className={s.search}><Search size={17}/><StudioInput aria-label="搜索产物" placeholder="搜索…" value={query} onChange={event => setQuery(event.target.value)}/>{query && <StudioButton aria-label="清空产物搜索" onClick={() => setQuery("")}><X size={13}/></StudioButton>}</label>
      {onRefresh && <StudioButton className={s.refresh} aria-label="刷新产物列表" disabled={loading} onClick={onRefresh}><RefreshCw size={17} className={loading ? s.spinning : undefined}/></StudioButton>}
      {tools}
      <div className={s.viewSwitch} role="group" aria-label="产物展示方式"><StudioButton aria-label="列表视图" aria-pressed={!grid} onClick={() => changeView(false)}><List size={17}/></StudioButton><StudioButton aria-label="网格视图" aria-pressed={grid} onClick={() => changeView(true)}><LayoutGrid size={16}/></StudioButton></div>
    </div>
    {error && <p className={s.empty} role="alert">{error}</p>}
    <div className={`${s.items} ${grid ? s.grid : ""}`} role="list" aria-label="产物文件列表" aria-busy={loading}>
      {visible.map(item => <div key={getKey(item)} role="listitem">{renderItem(item)}</div>)}
    </div>
    {!visible.length && !error && <p className={s.empty} role="status">{loading ? "正在加载产物…" : query.trim() ? "没有找到匹配的产物" : emptyText}</p>}
  </section>;
}

export function ArtifactFileIcon({ name }: { name: string }) {
  return /\.(html?|json|jsx?|tsx?|css|py|sql|md)$/i.test(name) ? <FileCode2 size={36} strokeWidth={1.5}/> : <FileText size={36} strokeWidth={1.5}/>;
}

export function ArtifactItem({ name, icon, type, size, updatedAt, onOpen, actions, unavailable }: {
  name: string; icon: ReactNode; type?: string; size?: string; updatedAt?: string; onOpen: () => void; actions?: ReactNode; unavailable?: boolean;
}) {
  const date = updatedAt ? new Date(updatedAt) : null;
  const dateLabel = date && Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(date) : "";
  const format = name.match(/\.([a-z\d]+)$/i)?.[1]?.toUpperCase() || type || "文件";
  return <article className={s.item} data-unavailable={unavailable || undefined}>
    <StudioButton className={s.open} aria-label={`预览产物：${name}`} onClick={onOpen}>
      <span className={s.icon}>{icon}</span><span className={s.copy}><strong title={name}>{name}</strong><span className={s.meta}><span>{format}</span>{size && <span>{size}</span>}{dateLabel && <time dateTime={date!.toISOString()}>{dateLabel}</time>}{unavailable && <span>已失效</span>}</span></span>
    </StudioButton>
    {actions && <div className={s.actions}>{actions}</div>}
  </article>;
}
