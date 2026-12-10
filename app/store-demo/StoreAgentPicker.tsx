"use client";
import { useState } from "react";
import { ListBox } from "@heroui/react";
import { Check, ChevronDown, Search } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/hero-ui/popover";
import type { AgentProfile } from "../AgentEditor";
import { AgentAvatar } from "../AgentAvatar";
import { StudioButton, StudioInput } from "../StudioControls";
import s from "./store-agent-picker.module.css";
type Agent = Pick<AgentProfile, "id" | "name" | "enabled" | "config">;
const nameOf = (agent: Agent) => agent.id === "main" ? "MoonClaw 助手" : agent.name;
export function StoreAgentPicker({ agents, value, disabled = false, onChange, onMore, onCreate, onOpen, label = "切换经营智能体" }: {
  agents: Agent[]; value?: string; disabled?: boolean; onChange: (agent: Agent) => void;
  onMore?: () => void; onCreate?: () => void; onOpen?: () => void; label?: string;
}) {
  const [open, setOpen] = useState(false), [query, setQuery] = useState("");
  const current = agents.find(agent => agent.id === value);
  const keyword = query.trim().toLocaleLowerCase();
  const choices = agents.filter(agent => `${nameOf(agent)} ${agent.config.description ?? ""}`.toLocaleLowerCase().includes(keyword));
  function select(id: string) {
    const agent = agents.find(item => item.id === id && item.enabled);
    if (!agent || disabled) return;
    setOpen(false); onChange(agent);
  }
  return <Popover open={open} onOpenChange={next => { setOpen(next); if (next) { setQuery(""); onOpen?.(); } }}>
    <PopoverTrigger asChild><StudioButton type="button" disabled={disabled} className={s.trigger} aria-label={`${label}，当前${current ? nameOf(current) : "未选择"}`} title={current ? nameOf(current) : "选择智能体"}><AgentAvatar value={current?.config.avatar||"✦"} className={s.triggerAvatar}/><span>{current ? nameOf(current) : "选择智能体"}</span><ChevronDown size={13}/></StudioButton></PopoverTrigger>
    <PopoverContent side="top" align="start" sideOffset={10} className={s.panel} aria-label="选择智能体">
      <div className={s.search}><Search size={16}/><StudioInput autoFocus aria-label="搜索智能体" placeholder="搜索智能体…" value={query} onChange={event => setQuery(event.target.value)}/></div>
      <ListBox aria-label="智能体列表" className={s.list} selectionMode="single" disallowEmptySelection selectedKeys={value ? [value] : []} onSelectionChange={keys => { if (keys === "all") return; const key = Array.from(keys)[0]; if (key !== undefined) select(String(key)); }}>
        {choices.map(agent => <ListBox.Item key={agent.id} id={agent.id} textValue={nameOf(agent)} isDisabled={!agent.enabled} className={s.option}><AgentAvatar value={agent.config.avatar||"✦"} className={s.avatar}/><span className={s.name}>{nameOf(agent)}</span>{value === agent.id && <Check className={s.check} size={16} aria-hidden="true"/>}</ListBox.Item>)}
      </ListBox>
      {!choices.length && <p className={s.empty}>没有找到匹配的智能体</p>}
      {(onMore || onCreate) && <div className={s.footer}>{onMore && <StudioButton onClick={() => { setOpen(false); onMore(); }}>查看更多智能体</StudioButton>}{onCreate && <StudioButton onClick={() => { setOpen(false); onCreate(); }}>新建智能体</StudioButton>}</div>}
    </PopoverContent>
  </Popover>;
}
