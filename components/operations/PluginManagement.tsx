import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { ArrowLeft, Edit, Expand, Plus, RefreshCw, Settings, Rows3 } from "lucide-react";
import { navigateOperation, operationPathSnapshot, subscribeOperationPath } from "../../lib/operation-routing";
import { PluginGuideEditor } from "./PluginGuideEditor";
import { PluginAgentSelect } from "./PluginAgentSelect";
import { PluginHomePreview } from "./PluginHomePreview";
import { defaultPluginRule, editablePluginRule, newPluginRule, parsePluginRules, pluginRulesSnapshot, savePluginRules, subscribePluginRules, pluginRuleIsDefault, pluginRuleLinks, pluginRuleIssues, PluginRuleValidationError, type PluginRule, type PluginRuleIssues } from "../../app/plugin-capabilities";

function draftAtPath(path: string, rules: PluginRule[]): PluginRule | null {
  if (path === "/operation/plugins/new") return newPluginRule();
  const rule = rules.find(item => path === `/operation/plugins/${item.id}/edit`);
  return rule ? editablePluginRule(rule) : null;
}
export function PluginManagement() {
  const raw = useSyncExternalStore(subscribePluginRules, pluginRulesSnapshot, () => null);
  const rules = useMemo(() => {
    const saved = raw === null ? [] : parsePluginRules(raw);
    return saved.some(pluginRuleIsDefault) ? saved : [defaultPluginRule, ...saved];
  }, [raw]);
  const path = useSyncExternalStore(subscribeOperationPath, operationPathSnapshot, () => "/operation/plugins");
  const [draft, setDraft] = useState<PluginRule | null>(() => draftAtPath(path, rules));
  const [error, setError] = useState(() => path.endsWith("/edit") && !draft ? "配置不存在或已移除。" : "");
  const [issues, setIssues] = useState<PluginRuleIssues>({});
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [filters, setFilters] = useState({ query: "", status: "" });
  const [page, setPage] = useState(1);
  const [compact, setCompact] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const previousPath = useRef(path);
  useEffect(() => {
    if (previousPath.current === path) return;
    previousPath.current = path;
    queueMicrotask(() => {
      const item = draftAtPath(path, rules); setDraft(item); setIssues({});
      setError(path.endsWith("/edit") && !item ? "配置不存在或已移除。" : "");
    });
  }, [path, rules]);
  function patch(value: Partial<PluginRule>) {
    if (!draft) return;
    const next = { ...draft, ...value }; setDraft(next);
    const checked = pluginRuleIssues(next, rules);
    setIssues(old => Object.fromEntries(Object.keys(old).filter(key => checked[key]).map(key => [key, checked[key]])));
  }
  function persist(next: PluginRule[]) {
    try { savePluginRules(next); setDraft(null); navigateOperation("/operation/plugins"); setNotice("配置已保存，插件将在匹配页面生效。"); setError(""); }
    catch (reason) { if (reason instanceof PluginRuleValidationError && draft) setIssues(reason.issues); else setError((reason as Error).message); }
  }
  function submit(event: FormEvent) {
    event.preventDefault(); if (!draft) return;
    const checked = pluginRuleIssues(draft, rules);
    const agentSelect = form.current?.querySelector('[data-plugin-field="agentId"]') as unknown as { validity: ValidityState; validationMessage: string } | null;
    if (agentSelect?.validity.customError) checked.agentId = agentSelect.validationMessage;
    setIssues(checked); setError("");
    if (Object.keys(checked).length) {
      const first = Object.keys(checked)[0];
      requestAnimationFrame(() => [...(form.current?.querySelectorAll<HTMLElement>("[data-plugin-field]") ?? [])].find(node => node.dataset.pluginField === first)?.focus());
      return;
    }
    persist([...rules.filter(rule => rule.id !== draft.id), draft]);
  }
  const fieldProps = (key: string) => ({ "data-plugin-field": key, "aria-invalid": !!issues[key], "aria-describedby": issues[key] ? `plugin-error-${key}` : undefined });
  const fieldError = (key: string) => issues[key] ? <p id={`plugin-error-${key}`} className="plugin-field-error" role="alert">{issues[key]}</p> : null;
  function edit(rule: PluginRule) { navigateOperation(`/operation/plugins/${rule.id}/edit`); setNotice(""); }
  function search(event: FormEvent) { event.preventDefault(); setFilters({ query: query.trim(), status }); setPage(1); }
  const filtered = rules.filter(rule => (!filters.status || rule.enabled === (filters.status === "enabled")) && `${rule.name} ${pluginRuleLinks(rule).join(" ")} ${rule.agentId} ${rule.title ?? ""}`.toLowerCase().includes(filters.query.toLowerCase()));
  const pages = Math.max(1, Math.ceil(filtered.length / 10)), currentPage = Math.min(page, pages);
  return <div className={`plugin-management ${compact ? "plugin-compact" : ""}`}>
    {draft ? <form className="plugin-config-form" ref={form} noValidate onSubmit={submit} onBlur={event => {
      const key = (event.target as HTMLElement).dataset.pluginField;
      if (!key) return;
      const target = event.target as unknown as { validity?: ValidityState; validationMessage?: string };
      const customMessage = target.validity?.customError ? target.validationMessage ?? "" : "";
      const message = customMessage || pluginRuleIssues(draft, rules)[key];
      setIssues(old => { const next = { ...old }; if (message) next[key] = message; else delete next[key]; return next; });
    }}>
      <div className="edit-toolbar"><button type="button" className="back" onClick={() => navigateOperation("/operation/plugins")}><ArrowLeft size={15} />返回</button><div className="flex"><span className="muted">{pluginRuleIsDefault(draft) ? "全局默认配置" : rules.some(rule => rule.id === draft.id) ? "编辑配置" : "新增配置"}</span><button className="btn primary">保存配置</button></div></div>
      <div className="plugin-editor-layout"><div className="edit-surface"><section className="section">
        {error && <div className="infobar plugin-error" role="alert">{error}</div>}
        <div className="plugin-section-title"><h3>基础配置</h3></div>
        <label className="field"><div className="field-name">配置名称<span className="required" aria-hidden="true">*</span></div><div className="counted-input"><input className="input" maxLength={100} placeholder="请输入配置名称" value={draft.name} {...fieldProps("name")} onChange={event => patch({ name: event.target.value })} /><span>{draft.name.length} / 100</span></div>{fieldError("name")}</label>
        {pluginRuleIsDefault(draft) ? <div className="plugin-default-note">未命中页面配置时，使用这套全局默认内容。</div> : <label className="field"><div className="field-name">适用链接<span className="required" aria-hidden="true">*</span></div><textarea className="input" aria-label="适用链接" rows={3} placeholder={'https://www.moonclaw.com/products/*\nhttps://www.moonclaw.com/orders/*'} value={(draft.links ?? []).join("\n")} {...fieldProps("links")} onChange={event => patch({ links: event.target.value.split("\n") })} /><div className="plugin-field-hint">每行一个完整链接，包含子路径时在末尾添加 <code>{"/*"}</code>。忽略问号后的参数，末尾有无斜杠视为同一页面。</div>{fieldError("links")}</label>}
        <div className="plugin-match-policy"><strong>匹配规则</strong><span>精确页面 → 更具体的子路径 → 站点范围 → 全局默认</span><p>同一页面只使用一套完整配置。相同匹配规则重复时，保存或启用前会提示修正。</p></div>
        <label className="field"><div className="field-name">首页标题<span className="required" aria-hidden="true">*</span></div><input className="input" aria-label="首页标题" placeholder="例如：老板，有什么可以帮你" value={draft.title ?? ""} {...fieldProps("title")} onChange={event => patch({ title: event.target.value })} />{fieldError("title")}</label>
        <label className="field"><div className="field-name">首页副标题<span className="required" aria-hidden="true">*</span></div><textarea className="input" aria-label="首页副标题" rows={3} placeholder="说明当前页面可以使用的能力" value={draft.description} {...fieldProps("description")} onChange={event => patch({ description: event.target.value })} />{fieldError("description")}</label>
        <div className="field"><div className="field-name">推荐智能体<span className="required" aria-hidden="true">*</span></div><PluginAgentSelect value={draft.agentId} invalid={!!issues.agentId} onChange={agentId => patch({ agentId })} />{fieldError("agentId")}</div>
        <PluginGuideEditor guides={draft.guides} errors={issues} onChange={guides => patch({ guides })} />
        <label className="field"><div className="field-name">配置状态<span className="required" aria-hidden="true">*</span></div><select className="input plugin-state-select" aria-label="配置状态" value={String(draft.enabled)} onChange={event => patch({ enabled: event.target.value === "true" })}><option value="true">启用</option><option value="false">停用</option></select></label>
      </section></div><PluginHomePreview key={draft.id} rule={draft} /></div>
    </form> : <>
        <form className="filters plugin-filters" onSubmit={search}><input className="input" aria-label="配置搜索" placeholder="请输入配置名称、链接或智能体" value={query} onChange={event => setQuery(event.target.value)} /><select aria-label="状态筛选" value={status} onChange={event => setStatus(event.target.value)}><option value="">全部状态</option><option value="enabled">已启用</option><option value="disabled">已停用</option></select><button className="btn primary" type="submit">查 询</button><button className="btn" type="button" onClick={() => { setQuery(""); setStatus(""); setFilters({ query: "", status: "" }); setPage(1); }}>重 置</button></form>
        <div className="list-tools plugin-list-tools"><div className="plugin-list-actions"><button className="btn primary" onClick={() => { setNotice(""); navigateOperation("/operation/plugins/new"); }}><Plus size={15} />新增配置</button><button className="btn" onClick={() => edit(rules.find(pluginRuleIsDefault) ?? defaultPluginRule)}>全局默认配置</button></div><div className="plugin-list-utilities"><button title="刷新" aria-label="刷新" onClick={() => { setNotice("已刷新"); setError(""); }}><RefreshCw size={16} /></button><button title="切换表格密度" aria-label="切换表格密度" onClick={() => setCompact(value => !value)}><Rows3 size={16} /></button><button title="匹配规则说明" aria-label="匹配规则说明" onClick={() => setNotice("精确页面优先，其次选择路径更具体的配置；无匹配时使用全局默认。每页只生效一套配置。")}><Settings size={16} /></button><button title="全屏" aria-label="全屏" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen(); }}><Expand size={16} /></button></div></div>
        {error && <div className="infobar plugin-error" role="alert">{error}</div>}{notice && <div className="infobar" role="status">{notice}</div>}
        <div className="table-card"><div className="card">
          <div className="tablewrap"><table className="plugin-config-table"><thead><tr><th>配置名称</th><th>适用链接</th><th>首页标题</th><th>推荐智能体</th><th>快捷功能</th><th>状态</th><th>操作</th></tr></thead><tbody>{filtered.slice((currentPage - 1) * 10, currentPage * 10).map(rule => <tr key={rule.id}><td><div className="article-title">{rule.name}</div></td><td title={pluginRuleLinks(rule).join("\n")}>{pluginRuleIsDefault(rule) ? <span className="plugin-default-badge">全局默认</span> : pluginRuleLinks(rule).filter(Boolean).join("；")}</td><td>{rule.title ?? defaultPluginRule.title}</td><td>{rule.agentId === "main" ? "MoonClaw 助手" : rule.agentId}</td><td>{rule.guides.length}</td><td>{rule.enabled ? "已启用" : "已停用"}</td><td><div className="rowactions"><button className="link" onClick={() => edit(rule)}><Edit size={14} />编辑</button><button className={`link ${rule.enabled ? "red" : ""}`} onClick={() => persist(rules.map(item => item.id === rule.id ? { ...item, enabled: !item.enabled } : item))}>{rule.enabled ? "停用" : "启用"}</button></div></td></tr>)}{!filtered.length && <tr><td colSpan={7} className="emptyrow muted">暂无数据</td></tr>}</tbody></table></div>
          <div className="tablefoot"><div>共 {filtered.length} 条 <button aria-label="上一页" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>‹</button><span className="pagepill">{currentPage}</span>{pages > 1 && <> / {pages}</>}<button aria-label="下一页" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>›</button><span className="page-size">10 条/页⌄</span><span>跳至 <input type="number" min={1} max={pages} value={currentPage} aria-label="跳转页码" onChange={event => setPage(Math.max(1, Math.min(pages, Number(event.target.value) || 1)))} /> 页</span></div></div>
        </div></div>
    </>}
  </div>;
}
