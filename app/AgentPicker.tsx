"use client";
import { useEffect, useState } from "react";
import { backgroundErrorMessage, consoleApi } from "@/lib/console-api";
import { useFeedbackState } from "@/components/OperationFeedback";
import { defaultAgent, type AgentProfile } from "./AgentEditor";
import { guideAgentCatalog } from "./GuideHomeRecommendations";
import { StoreAgentPicker } from "./store-demo/StoreAgentPicker";
import { useLocalExperts } from "./use-local-experts";
export function AgentPicker({ token, id, name, avatar, disabled, hasHistory, onSelect, onManage, onCreateExpert, accountId = "guest" }: {
  token: string; id: string; name?: string; avatar?: string; disabled: boolean; hasHistory: boolean;
  onSelect: (agent: AgentProfile) => void; onManage: () => void; onCreateExpert?: () => void; accountId?: string;
}) {
  const [agents, setAgents] = useState<AgentProfile[]>(guideAgentCatalog.map(agent => agent.id === "main" ? defaultAgent : agent));
  const local = useLocalExperts(accountId);
  const [, setError] = useFeedbackState("error");
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    void consoleApi<{agents:AgentProfile[]}>(token,"agents","GET",undefined,controller.signal).then(result => { if (!controller.signal.aborted) setAgents(result.agents); }).catch(cause => { if (!controller.signal.aborted) setError(backgroundErrorMessage(cause)); });
    return () => controller.abort();
  },[token,setError]);
  const choices = [...(onCreateExpert ? local : []), ...agents.filter(agent => !local.some(item => item.id === agent.id))];
  if (!choices.some(agent => agent.id === id)) choices.unshift({id,name:name||"当前智能体",content:"",enabled:true,config:{avatar}});
  return <div className="chatAgentBar"><StoreAgentPicker label="切换智能体" agents={choices} value={id} disabled={disabled} onChange={choice => { const profile = choices.find(agent => agent.id === choice.id); if (profile) onSelect(profile); }} onMore={onManage} onCreate={onCreateExpert} onOpen={() => { if (token) void consoleApi<{agents:AgentProfile[]}>(token,"agents").then(result=>setAgents(result.agents)).catch(cause=>setError(backgroundErrorMessage(cause))); }}/>{hasHistory&&<span className="srOnly">切换智能体后将开启新会话</span>}</div>;
}
