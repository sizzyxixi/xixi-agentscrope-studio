import { useEffect, useRef, useState } from "react";
import { consoleApi } from "../../lib/console-api";

type Agent = { id: string; name: string; enabled?: boolean };
export function PluginAgentSelect({ value, onChange, invalid = false }: { value: string; onChange: (id: string) => void; invalid?: boolean }) {
  const [agents, setAgents] = useState<Agent[]>([{ id: "main", name: "MoonClaw 助手" }]);
  const select = useRef<HTMLSelectElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      let token = "";
      try { if (localStorage.getItem("agentscope-studio-auth-mode-v1") !== "mock") token = JSON.parse(localStorage.getItem("agentscope-studio-auth-v1") || "null")?.token ?? ""; } catch { /* Use the built-in assistant until signed in. */ }
      if (!token) { setStatus("登录工作空间后可选择更多智能体"); return; }
      setStatus("正在读取智能体…"); setLoaded(false);
      try {
        const result = await consoleApi<{ agents: Agent[] }>(token, "agents", "GET", undefined, controller.signal);
        if (controller.signal.aborted) return;
        const available = result.agents.filter(agent => agent.enabled !== false);
        setAgents(available); setLoaded(true); setStatus(available.length ? "" : "暂无可用智能体");
      } catch { if (!controller.signal.aborted) setStatus("智能体列表暂不可用，已保留当前选择"); }
    }
    void load();
    return () => controller.abort();
  }, [refresh]);
  const missing = value && !agents.some(agent => agent.id === value);
  useEffect(() => { select.current?.setCustomValidity(loaded && missing ? "推荐智能体暂不可用，请重新选择" : ""); }, [loaded, missing]);
  return <div><select ref={select} className="input" required aria-label="推荐智能体" data-plugin-field="agentId" aria-invalid={invalid || loaded && !!missing} value={value} onChange={event => onChange(event.target.value)}><option value="" disabled>请选择推荐智能体</option>{missing && <option value={value} disabled>原智能体（暂不可用）</option>}{agents.map(agent => <option value={agent.id} key={agent.id}>{agent.name}</option>)}</select><div className="plugin-field-hint">{loaded && missing ? "推荐智能体暂不可用，请重新选择" : status}<button type="button" className="link" onClick={() => setRefresh(old => old + 1)}>刷新列表</button></div></div>;
}
