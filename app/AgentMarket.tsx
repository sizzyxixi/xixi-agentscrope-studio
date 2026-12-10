"use client";
import { backgroundErrorMessage } from "../lib/console-api";
import { StudioButton } from "./StudioControls";
import { Hint } from "@/components/hero-ui/tooltip";


import { useFeedbackState, useToast } from "@/components/OperationFeedback";

import { useEffect, useRef, useState } from "react";
import { usePreferences } from "@/components/PreferencesProvider";
import { consoleApi } from "@/lib/console-api";
import type { AgentProfile } from "./AgentEditor";
import { AgentDetail } from "./AgentDetail";
import { AgentAvatar } from "./AgentAvatar";
import { AgentShareDialog } from "./AgentShareDialog";
import { AgentTemplatesDialog } from "./AgentTemplatesDialog";
import type { IncomingScheduleTemplate } from "./ScheduleConsole";
import workspaceStyles from "./conversation-workspace.module.css";
import { MoreHorizontal,Copy,Share2 } from "lucide-react";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/hero-ui/dropdown-menu";

const assetBase = "https://hccmjailahbrxtsmvxot.supabase.co/storage/v1/object/public/xixi-agentscope-studio/assert/agent";

export function AgentMarket({ token, search, onEdit, onChat,onScheduleTemplate }: { token: string; search: string; onEdit: (agent: AgentProfile) => void; onChat: (agent: AgentProfile, initialize?: boolean) => void | Promise<void>;onScheduleTemplate?:(draft:IncomingScheduleTemplate)=>void }) {
  const [source,setSource]=useState<'platform'|'enterprise'|'custom'>('platform');
  const [sharing,setSharing]=useState<{agent:AgentProfile;mode:'share'|'contribute'|'reviews'}|null>(null);
  const [templatesAgent,setTemplatesAgent]=useState<AgentProfile|null>(null);
  const { t, language } = usePreferences();
  const toast = useToast();
  const [agents, setAgents] = useState<AgentProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useFeedbackState("error");
  const [revision, setRevision] = useState(0);
  const requestedToken = useRef<string | null>(null);
  const [busy, setBusy] = useState("");
  const [deleteId, setDeleteId] = useState("");
  const [detail, setDetail] = useState<AgentProfile | null>(null);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!active) return;
      const initial = requestedToken.current !== token;
      requestedToken.current = token;
      if (initial) setAgents([]);
      setError("");
      if (!token) { setLoading(false); return; }
      if (initial) setLoading(true);
      void consoleApi<{ agents: AgentProfile[] }>(token, "agents", "GET", undefined, controller.signal)
        .then(result => { if (active) setAgents(result.agents); })
        .catch(e => { if (active) setError(backgroundErrorMessage(e)); })
        .finally(() => { if (active) setLoading(false); });
    });
    return () => { active = false; controller.abort(); };
  }, [token, setError, revision]);
  useEffect(() => {
    if (!token) return;
    const refresh = () => { if (document.visibilityState === 'visible') setRevision(value => value + 1); };
    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('xixi-platform-agents');
    if (channel) channel.onmessage = refresh;
    window.addEventListener('focus', refresh);
    const timer = window.setInterval(refresh, 15000);
    return () => { channel?.close(); window.removeEventListener('focus', refresh); window.clearInterval(timer); };
  }, [token]);
  const mutate = async (agent: AgentProfile, remove = false) => {
    setBusy(agent.id); setError("");
    try {
      await consoleApi(token, `resources/${agent.id}`, remove ? "DELETE" : "PUT", remove ? undefined : { ...agent, kind: "agent", enabled: !agent.enabled });
      const result = await consoleApi<{ agents: AgentProfile[] }>(token, "agents"); setAgents(result.agents); setDeleteId(""); toast.success(remove ? "智能体已删除。" : agent.enabled ? "智能体已停用。" : "智能体已启用。");
    } catch (e) { setError((e as Error).message); } finally { setBusy(""); }
  };
  const displayName = (agent: AgentProfile) => language === "en" && agent.builtin ? agent.config.name_en ?? t(agent.name) : agent.name;
  const description = (agent: AgentProfile) => language === "en" && agent.builtin ? agent.config.description_en ?? t(agent.config.description ?? "") : agent.config.description;
  const query = search.trim().toLowerCase();
  const visible = agents.filter(agent => (source==='platform'?!!agent.builtin:source==='enterprise'?!!agent.config._team_agent_id:!agent.builtin&&!agent.config._team_agent_id) && `${agent.name} ${agent.config.name_en ?? ""} ${agent.config.description ?? ""} ${agent.config.description_en ?? ""}`.toLowerCase().includes(query))
    .sort((a, b) => Number(Boolean(b.config.cover_url)) - Number(Boolean(a.config.cover_url)));

  const clone=async(agent:AgentProfile)=>{setBusy(agent.id);try{const result=await consoleApi<{agent:AgentProfile}>(token,`agents/${agent.id}/clone`,'POST',{});setAgents(previous=>[result.agent,...previous]);await onChat(result.agent,true);toast.success('智能体已复制并就绪，开始对话吧。');}catch(e){setError((e as Error).message);}finally{setBusy('');}};
  return <div className="agentMarket">
    <div className={workspaceStyles.row}><div className={workspaceStyles.sourceTabs} role="tablist" aria-label="智能体来源">{([['platform','平台'],['enterprise','企业'],['custom','自定义']] as const).map(([value,label])=><button type="button" role="tab" aria-selected={source===value} key={value} onClick={()=>setSource(value)}>{label}</button>)}</div><StudioButton className="textButton" disabled={!token||!agents.length} onClick={()=>setSharing({agent:agents.find(a=>!a.builtin)??agents[0],mode:'reviews'})}>共享审核</StudioButton></div>
    {source==='platform' && <div className="agentMarketBanner">
      <div className="agentMarketBannerCopy"><h2>{t("7×24h 自动化店铺运营助手")}<br /><strong>{t("助你生意大卖")}</strong></h2><p>{t("支持多家主流电商平台，覆盖开店、选品、刊登、履约、运营全链路")}</p></div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${assetBase}/banner.png`} alt="" className="agentMarketBannerArt" />
    </div>}

    {loading ? <p className="consoleLoading">{t("正在读取智能体…")}</p> : !token ? <div className="consoleEmpty"><p>{t("请先登录。")}</p></div> : error && !agents.length ? <div className="consoleEmpty" role="alert"><h3>{t("加载失败，请重试")}</h3><p>{t(error)}</p><StudioButton type="button" className="secondaryButton" onClick={() => setRevision(value => value + 1)}>{t("重新加载")}</StudioButton></div> : !visible.length ? <div className="consoleEmpty"><h3>{t(source==='custom' && !query ? "还没有自定义智能体" : "没有找到匹配的智能体")}</h3><p>{t(source==='custom' && !query ? "点击右上角「创建智能体」，定义你的专属助手。" : "换一个关键词，或创建一个新的智能体。")}</p></div> : <div className="agentMarketGrid">{visible.map(agent => <article className={`agentMarketCard ${!agent.enabled ? "disabledAgent" : ""}`} key={agent.id}>
      <StudioButton type="button" className="agentMarketDetailOpen" aria-label={`${t("查看智能体详情")} ${displayName(agent)}`} aria-haspopup="dialog" onClick={() => setDetail(agent)} />
      {agent.config.cover_url ? /* eslint-disable-next-line @next/next/no-img-element */
        <img className="agentMarketCover" src={agent.config.cover_url} alt="" loading="lazy" /> : <div className="agentMarketCover agentMarketCustomCover" aria-hidden="true"><span>{agent.config.avatar ?? "✦"}</span></div>}
      <div className="agentMarketCardBody">
        <div className="agentMarketCardTitle">{agent.config.avatar?.startsWith("https://") && <AgentAvatar className="agentMarketPlatformLogo" value={agent.config.avatar} />}<Hint content={displayName(agent)}><h3 >{displayName(agent)}</h3></Hint>{!agent.builtin&&!agent.config._team_agent_id && <DropdownMenu><DropdownMenuTrigger asChild><StudioButton type="button" className="iconButton" aria-label={`${t("管理智能体")} ${agent.name}`} disabled={!!busy}><MoreHorizontal size={18} /></StudioButton></DropdownMenuTrigger><DropdownMenuContent className="xixiDropdownPopup" align="end"><DropdownMenuItem onSelect={() => onEdit(agent)}>{t("编辑")}</DropdownMenuItem><DropdownMenuItem onSelect={() => void mutate(agent)}>{t(agent.enabled ? "停用" : "启用")}</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem onSelect={() => setDeleteId(agent.id)}>{t("删除")}</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}</div>
        <Hint content={description(agent)}><p className="agentMarketDescription" >{description(agent) || t("已配置专属角色与执行指令")}</p></Hint>
        <div className="agentMarketCardFooter"><div className="agentMarketTags">{!agent.config.demo && agent.config.tags?.length ? agent.config.tags.map((tag, index) => <span key={tag} className={index % 2 ? "blue" : "purple"}  >{t(tag)}</span>) : <span className="purple">{t(agent.builtin ? "内置" : agent.config._team_agent_id ? "企业" : "自定义")}</span>}{!agent.enabled && <span className="muted">{t("已停用")}</span>}</div>{agent.builtin?<StudioButton type="button" className="textButton" disabled={!!busy} onClick={()=>void clone(agent)}><Copy size={14}/>复制</StudioButton>:<StudioButton type="button" className="iconButton" aria-label={`分享智能体 ${agent.name}`} disabled={!!busy} onClick={()=>setSharing({agent,mode:'share'})}><Share2 size={16}/></StudioButton>}{agent.config._team_agent_id&&<><StudioButton className="textButton" onClick={()=>setSharing({agent,mode:'contribute'})}>新增能力</StudioButton><StudioButton className="textButton" onClick={()=>setTemplatesAgent(agent)}>任务模板</StudioButton></>}<StudioButton type="button" className="primaryButton agentMarketChat" aria-label={`${t("与智能体对话")} ${displayName(agent)}`} disabled={!agent.enabled || !!busy} onClick={() => onChat(agent)}>{t("对话")}</StudioButton></div>
        {deleteId === agent.id && <div className="agentMarketDelete" role="alert"><p>{t("删除后历史对话仍会保留。")}</p><StudioButton type="button" disabled={!!busy} onClick={() => void mutate(agent, true)}>{t("确认删除")}</StudioButton><StudioButton type="button" disabled={!!busy} onClick={() => setDeleteId("")}>{t("取消")}</StudioButton></div>}
      </div>
    </article>)}</div>}
    {sharing&&<AgentShareDialog token={token} agent={sharing.agent} mode={sharing.mode} onClose={()=>setSharing(null)} onChanged={()=>setRevision(n=>n+1)}/>}
    {templatesAgent?.config._team_agent_id&&<AgentTemplatesDialog token={token} releaseId={templatesAgent.config._team_agent_id} onClose={()=>setTemplatesAgent(null)} onPrepare={onScheduleTemplate}/>}
    {detail && <AgentDetail key={detail.id} agent={detail} token={token} onClose={() => setDetail(null)} onEdit={onEdit} onChat={onChat} />}
  </div>;
}
