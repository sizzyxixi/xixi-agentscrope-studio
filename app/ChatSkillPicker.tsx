"use client";
import { backgroundErrorMessage } from "../lib/console-api";

import { useEffect, useState } from "react";
import { withMockShops } from "./composer-mock-shops";
import { consoleApi } from "./StudioConsole";
import { ComposerResourceMenu, ComposerResourceTags, type ResourceOptions, type ResourceKind } from "./ComposerResourceMenu";

import { Check, ChevronDown, Search, Zap } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/hero-ui/popover";
import { StudioButton, StudioInput } from "./StudioControls";
import s from "./conversation-composer-controls.module.css";

type Props = {
  resourceOptions?: ResourceOptions;
  token: string; value: string[]; onChange: (ids: string[]) => void;
  mcpValue?: string[]; onMcpChange?: (ids: string[]) => void;
  shopValue?: string[]; onShopChange?: (ids: string[]) => void;
  agentId?: string; sessionId?: string;
  onManage: () => void; onManageMcps?: () => void;
  disabled: boolean; tagsOnly?: boolean;
  onUpload?: () => void; onUploadFolder?: () => void; onWorkflows?: () => void;
};
export function ChatSkillPicker({ resourceOptions, token, value, onChange, mcpValue = [], onMcpChange, shopValue = [], onShopChange, agentId = "main", sessionId, onManage, onManageMcps, disabled, tagsOnly = false, onUpload, onUploadFolder, onWorkflows }: Props) {
  const [remoteResources, setResources] = useState<ResourceOptions>(() => withMockShops({}));
  const resources = resourceOptions ? withMockShops(resourceOptions) : remoteResources;
  const [skillSearch, setSkillSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const path = `chat-resource-options?agent_id=${encodeURIComponent(agentId)}${sessionId ? `&session_id=${encodeURIComponent(sessionId)}` : ""}`;
  useEffect(() => {
    let active = true;
    if (token && !resourceOptions) void consoleApi<ResourceOptions>(token, path).then(result => { if (active) setResources(withMockShops(result)); }).catch(e => { if (active) setError(backgroundErrorMessage(e)); });
    return () => { active = false; };
  }, [token, path, resourceOptions]);
  const refresh = async () => {
    if (!token || resourceOptions) return;
    setLoading(true); setError("");
    try { setResources(withMockShops(await consoleApi<ResourceOptions>(token, path))); }
    catch (e) { setError(backgroundErrorMessage(e)); } finally { setLoading(false); }
  };
  const selection = { skill_ids: value, mcp_ids: mcpValue, shop_ids: shopValue };
  const change = (key: ResourceKind, ids: string[]) => ({ skill_ids: onChange, mcp_ids: onMcpChange, shop_ids: onShopChange })[key]?.(ids);
  return tagsOnly ? <ComposerResourceTags options={resources} value={selection} onChange={change} disabled={disabled} /> : <><ComposerResourceMenu options={resources} value={selection} onChange={change} disabled={disabled || (!token && !resourceOptions)} loading={loading} error={error} onRefresh={() => void refresh()} onManage={key => key === "skill_ids" ? onManage() : onManageMcps?.()} onCheckMcp={resourceOptions ? undefined : async id => { await consoleApi(token, `resources/${id}/test`, "POST"); }} onUpload={onUpload} onUploadFolder={onUploadFolder} onWorkflows={onWorkflows} />
    <Popover onOpenChange={open => { if (open) { setSkillSearch(""); void refresh(); } }}>
      <PopoverTrigger asChild><StudioButton className={s.trigger} aria-label="选择技能" disabled={disabled || (!token && !resourceOptions)}><Zap size={15}/><span>技能{value.length > 0 ? ` · ${value.length}` : ""}</span><ChevronDown size={12}/></StudioButton></PopoverTrigger>
      <PopoverContent isNonModal align="start" side="top" className={s.popup} aria-label="选择技能">
        <div className={s.search}><Search size={15}/><StudioInput aria-label="搜索技能" placeholder="搜索技能…" value={skillSearch} onChange={event => setSkillSearch(event.target.value)}/></div>
        <div className={s.list} role="group" aria-label="可用技能">
          {loading ? <p className={s.empty}>读取中…</p> : error ? <div className={s.empty}>加载失败<StudioButton onClick={() => void refresh()}>重试</StudioButton></div> : <>
            {resources.skill_ids.filter(item => !skillSearch || item.name.toLowerCase().includes(skillSearch.toLowerCase())).map(item => {
              const selected = value.includes(item.id);
              return <StudioButton key={item.id} className={s.option} aria-pressed={selected} disabled={!selected && (!item.enabled || value.length >= 3)} onClick={() => onChange(selected ? value.filter(id => id !== item.id) : [...value, item.id])}><span>{item.name}</span>{selected && <Check size={15}/>}</StudioButton>;
            })}
            {!resources.skill_ids.some(item => !skillSearch || item.name.toLowerCase().includes(skillSearch.toLowerCase())) && <p className={s.empty}>{skillSearch ? "没有匹配的技能" : "暂无可用技能"}</p>}
          </>}
        </div>
        {value.length >= 3 && <p className={s.note}>最多选择 3 个技能</p>}
      </PopoverContent>
    </Popover>
  </>;
}
