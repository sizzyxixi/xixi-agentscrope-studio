"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronRight, Copy, MoreHorizontal, Plus, Share2, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/hero-ui/dropdown-menu";
import { FormDialog, FormDialogFooter, formDialogClasses as f } from "@/components/hero-ui/form-dialog";
import { groupSessionsByAgent, type AgentSession, type SessionAgentGroup } from "./session-agent-groups";
import s from "./agent-session-list.module.css";

type Props<T extends AgentSession> = {
  accountId: string;
  sessions: T[];
  busy: boolean;
  renderSession: (session: T) => ReactNode;
  onCreate: (group: SessionAgentGroup<T>) => void;
  onShare: (group: SessionAgentGroup<T>) => void;
  onCopy: (group: SessionAgentGroup<T>) => void;
  onDelete: (sessions: T[]) => Promise<string[]>;
};

export function AgentSessionList<T extends AgentSession>({ accountId, sessions, busy, renderSession, onCreate, onShare, onCopy, onDelete }: Props<T>) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [batch, setBatch] = useState<{ id: string; name: string } | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const selectAll = useRef<HTMLInputElement>(null);
  const id = useId();
  const storageKey = `moonclaw-session-agent-groups-v1:${accountId}`;
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try { const saved = JSON.parse(localStorage.getItem(storageKey) || "{}"); if (saved && typeof saved === "object" && !Array.isArray(saved)) setCollapsed(saved); } catch { /* Use expanded groups when storage is unavailable. */ }
    });
    return () => cancelAnimationFrame(frame);
  }, [storageKey]);
  const groups = groupSessionsByAgent(sessions);
  const batchSessions = groups.find(group => group.id === batch?.id)?.sessions ?? [];
  const eligible = batchSessions.filter(session => session.status === "ready");
  const selectedSessions = eligible.filter(session => selected.has(session.id));
  const allSelected = eligible.length > 0 && selectedSessions.length === eligible.length;
  useEffect(() => {
    if (selectAll.current) selectAll.current.indeterminate = selectedSessions.length > 0 && !allSelected;
  }, [allSelected, selectedSessions.length]);

  function toggleGroup(groupId: string) {
    setCollapsed(previous => {
      const next = { ...previous, [groupId]: !previous[groupId] };
      try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Folding still works for this visit. */ }
      return next;
    });
  }
  async function removeSelected() {
    if (!selectedSessions.length || pending.current || busy) return;
    pending.current = true;
    setDeleting(true);
    setError("");
    try {
      const failed = await onDelete(selectedSessions);
      if (!failed.length) { setBatch(null); setSelected(new Set()); }
      else { setSelected(new Set(failed)); setError(`${failed.length} 条会话未能删除，请重试。`); }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "删除失败，请重试。"); }
    finally { pending.current = false; setDeleting(false); }
  }
  return <>
    {groups.map((group, index) => <section className={s.group} key={group.id} aria-label={`${group.name}的会话`}>
      <div className={s.heading}>
        <button type="button" className={s.toggle} aria-expanded={!collapsed[group.id]} aria-controls={`${id}-${index}`} onClick={() => toggleGroup(group.id)} title={group.name}><ChevronRight size={13}/><span>{group.name}</span><small>{group.sessions.length}</small></button>
        <button type="button" className={s.action} aria-label={`新建${group.name}会话`} title="新建会话" disabled={busy} onClick={() => { if (collapsed[group.id]) toggleGroup(group.id); onCreate(group); }}><Plus size={15}/></button>
        <DropdownMenu><DropdownMenuTrigger asChild><button type="button" className={s.action} aria-label={`管理${group.name}的会话`} title="更多操作" disabled={busy}><MoreHorizontal size={16}/></button></DropdownMenuTrigger>
          <DropdownMenuContent className="xixiDropdownPopup" align="start" side="right" sideOffset={8}>
            <DropdownMenuItem disabled={busy} onSelect={() => onShare(group)}><Share2/>分享智能体</DropdownMenuItem>
            <DropdownMenuItem disabled={busy} onSelect={() => onCopy(group)}><Copy/>复制智能体</DropdownMenuItem>
            <DropdownMenuSeparator/>
            <DropdownMenuItem disabled={busy || !group.sessions.some(session => session.status === "ready")} onSelect={() => { setBatch({id:group.id,name:group.name}); setSelected(new Set()); setError(""); }}><Trash2/>批量删除会话</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div id={`${id}-${index}`} hidden={!!collapsed[group.id]} className={s.sessions}>{group.sessions.map(renderSession)}</div>
    </section>)}
    {batch && <FormDialog title="批量删除会话" description={batch.name} onClose={() => setBatch(null)} busy={deleting}>
      <div className={s.batchBody}>
        <p className={s.warning}>选中的会话及消息将永久删除。</p>
        <label className={s.selectAll}><input ref={selectAll} type="checkbox" checked={allSelected} disabled={deleting || !eligible.length} onChange={event => setSelected(new Set(event.target.checked ? eligible.map(session => session.id) : []))}/><span>全选可删除会话</span><small>已选 {selectedSessions.length} / {eligible.length}</small></label>
        <div className={s.batchList}>
          {batchSessions.map(session => <label key={session.id} className={s.batchRow}><input type="checkbox" disabled={deleting || session.status !== "ready"} checked={session.status === "ready" && selected.has(session.id)} onChange={event => setSelected(previous => { const next = new Set(previous); if (event.target.checked) next.add(session.id); else next.delete(session.id); return next; })}/><span>{session.title}</span>{session.status !== "ready" && <small>{session.status === "waiting_approval" ? "待确认" : "运行中"}</small>}</label>)}
        </div>
        <p className={s.hint}>仅列出当前已加载的该智能体会话，运行中或待确认的会话不可删除。</p>
        {error && <p role="alert" className={s.error}>{error}</p>}
      </div>
      <FormDialogFooter><button type="button" className={f.secondaryButton} disabled={deleting} onClick={() => setBatch(null)}>取消</button><button type="button" className={`${f.primaryButton} ${s.deleteButton}`} disabled={busy || deleting || !selectedSessions.length} onClick={() => void removeSelected()}>{deleting ? "删除中…" : `确认删除 ${selectedSessions.length} 条会话`}</button></FormDialogFooter>
    </FormDialog>}
  </>;
}
