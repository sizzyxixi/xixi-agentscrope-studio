"use client";

import { useState } from "react";
import { ListBox } from "@heroui/react";
import { Bot, Check, ChevronDown, Search } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/hero-ui/popover";
import type { AgentProfile } from "../AgentEditor";
import { StudioButton, StudioInput } from "../StudioControls";
import s from "./store-agent-picker.module.css";

type Agent = Pick<AgentProfile, "id" | "name" | "enabled" | "config">;
const nameOf = (agent: Agent) => agent.id === "main" ? "MoonClaw 助手" : agent.name;

export function StoreAgentPicker({ agents, value, disabled = false, onChange }: {
  agents: Agent[];
  value?: string;
  disabled?: boolean;
  onChange: (agent: Agent) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const current = agents.find(agent => agent.id === value);
  const keyword = query.trim().toLocaleLowerCase();
  const choices = agents.filter(agent => `${nameOf(agent)} ${agent.config.description ?? ""}`.toLocaleLowerCase().includes(keyword));
  function select(id: string) {
    const agent = agents.find(item => item.id === id && item.enabled);
    if (!agent || disabled) return;
    setOpen(false);
    onChange(agent);
  }
  return <Popover open={open} onOpenChange={next => { setOpen(next); if (next) setQuery(""); }}>
    <PopoverTrigger asChild><StudioButton type="button" disabled={disabled || !agents.length} className={s.trigger} aria-label={`切换经营智能体，当前${current ? nameOf(current) : "未选择"}`} title={current ? nameOf(current) : "选择智能体"}><Bot size={16}/><span>{current ? nameOf(current) : "选择智能体"}</span><ChevronDown size={13}/></StudioButton></PopoverTrigger>
    <PopoverContent side="top" align="start" sideOffset={12} className={s.panel} aria-label="筛选经营智能体">
      <div className={s.search}><Search size={17}/><StudioInput autoFocus aria-label="搜索经营智能体" placeholder="搜索智能体…" value={query} onChange={event => setQuery(event.target.value)}/></div>
      <ListBox aria-label="经营智能体" className={s.list} selectionMode="single" disallowEmptySelection selectedKeys={value ? [value] : []} onSelectionChange={keys => { if (keys === "all") return; const key = Array.from(keys)[0]; if (key !== undefined) select(String(key)); }} onAction={key => select(String(key))}>
        {choices.map(agent => <ListBox.Item key={agent.id} id={agent.id} textValue={nameOf(agent)} isDisabled={!agent.enabled} className={s.option}>
          <div className={s.details}><span className={s.name}>{nameOf(agent)}</span>{agent.config.description && <span className={s.description}>{agent.config.description}</span>}</div>
          {value === agent.id && <Check className={s.check} size={17} aria-hidden="true"/>}
        </ListBox.Item>)}
      </ListBox>
      {!choices.length && <p className={s.empty}>没有找到匹配的智能体</p>}
    </PopoverContent>
  </Popover>;
}
