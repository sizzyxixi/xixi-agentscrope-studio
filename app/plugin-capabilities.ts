import { parsePluginPrompt } from "./plugin-prompt";

export type PluginGuide = { id: string; name: string; prompt: string; placement?: "home" | "toolbar" | "both" };
export type PluginRule = {
  id: string; name: string; enabled: boolean; title?: string; description: string; links?: string[]; isDefault?: boolean;
  agentId: string; guides: PluginGuide[];
  // Read existing saved rules without silently rewriting their scope.
  matchType: "domain" | "url"; match: string; includeSubdomains?: boolean; urlMode?: "prefix" | "exact"; excludeUrls?: string[];
};
export const pluginRulesKey = "moonclaw-plugin-capabilities-v1";
export const pluginRulesEvent = "moonclaw-plugin-capabilities-changed";
export const defaultPluginRule: PluginRule = { id: "default", name: "全局默认配置", enabled: true, isDefault: true, links: [], matchType: "url", match: "", title: "老板，有什么可以帮你", description: "从一个问题开始，一起推进你的跨境生意。", agentId: "main", guides: [{ id: "tasks", name: "梳理经营任务", prompt: "帮我梳理今天的店铺经营任务，并按优先级安排。", placement: "both" }, { id: "products", name: "检查上架准备", prompt: "帮我检查 `商品名称` 上架前需要准备的资料和内容。", placement: "both" }] };
export const pluginRuleIsDefault = (rule: PluginRule) => rule.isDefault === true || rule.id === "default";
export function newPluginRule(): PluginRule { return { ...structuredClone(defaultPluginRule), id: crypto.randomUUID(), name: "", isDefault: false, links: [""], title: "", description: "", guides: [] }; }
export function homePluginGuides(guides: PluginGuide[]) { return guides.filter(guide => guide.placement !== "toolbar").slice(0, 3); }
export function toolbarPluginGuides(guides: PluginGuide[], home: boolean) {
  const shown = new Set(home ? homePluginGuides(guides).map(guide => guide.id) : []);
  return guides.filter(guide => guide.placement !== "home" && !shown.has(guide.id));
}
function copyPluginRule(rule: PluginRule): PluginRule {
  return {
    id: rule.id, name: rule.name, enabled: rule.enabled, title: rule.title, description: rule.description,
    links: rule.links?.slice(), isDefault: rule.isDefault, agentId: rule.agentId,
    matchType: rule.matchType, match: rule.match, includeSubdomains: rule.includeSubdomains,
    urlMode: rule.urlMode, excludeUrls: rule.excludeUrls?.slice(),
    guides: rule.guides.map(guide => ({ id: guide.id, name: guide.name, prompt: guide.prompt, placement: guide.placement })),
  };
}
export function parsePluginRules(raw: string | null): PluginRule[] {
  try {
    const data: unknown = JSON.parse(raw || "[]");
    if (!Array.isArray(data)) return [];
    return data.filter((r): r is PluginRule => !!r && typeof r === "object" && typeof r.id === "string" && typeof r.name === "string" && typeof r.enabled === "boolean" && ["domain", "url"].includes(r.matchType) && typeof r.match === "string" && typeof r.description === "string" && typeof r.agentId === "string" && (r.title === undefined || typeof r.title === "string") && (r.isDefault === undefined || typeof r.isDefault === "boolean") && (r.links === undefined || Array.isArray(r.links) && r.links.every((x: unknown) => typeof x === "string")) && Array.isArray(r.guides) && r.guides.every((g: PluginGuide) => g && [g.id, g.name, g.prompt].every(x => typeof x === "string") && (g.placement === undefined || ["home", "toolbar", "both"].includes(g.placement)))).map(copyPluginRule);
  } catch { return []; }
}
type LinkPattern = { origin: string; path: string; subtree: boolean; key: string };
function httpUrl(href: string) {
  const value = href.trim().split("?")[0];
  if (/\s/.test(value)) throw new Error("请输入完整的 HTTP / HTTPS 链接");
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || !/^https?:\/\//i.test(value)) throw new Error("请输入完整的 HTTP / HTTPS 链接");
  return url;
}
const routePath = (url: URL) => (url.pathname + (url.hash.startsWith("#/") ? url.hash : "")).replace(/\/+$/, "") || "/";
export function parsePluginLink(href: string): LinkPattern {
  const value = href.trim().split("?")[0];
  const subtree = value.endsWith("/*");
  if (value.includes("*") && (!subtree || value.indexOf("*") !== value.length - 1)) throw new Error("通配符仅支持放在链接末尾，格式为 /*");
  const url = httpUrl(subtree ? value.slice(0, -2) : value);
  const path = routePath(url);
  return { origin: url.origin, path, subtree, key: `${url.origin}${subtree && path === "/" ? "" : path}${subtree ? "/*" : ""}` };
}
function patternMatches(pattern: LinkPattern, url: URL) {
  const path = routePath(url);
  return pattern.origin === url.origin && (path === pattern.path || pattern.subtree && (pattern.path === "/" || path.startsWith(pattern.path + "/")));
}
export function pluginRuleLinks(rule: PluginRule): string[] {
  if (pluginRuleIsDefault(rule)) return [];
  if (rule.links !== undefined) return rule.links;
  if (rule.matchType === "domain") {
    const host = rule.match.trim().replace(/^\*\./, "");
    return [`https://${host}/*`, `http://${host}/*`];
  }
  const link = rule.match.trim().split("?")[0].replace(/\/$/, "");
  return [link + (rule.urlMode === "exact" ? "" : "/*")];
}
export function editablePluginRule(rule: PluginRule): PluginRule { return { ...structuredClone(rule), title: rule.title ?? defaultPluginRule.title, isDefault: pluginRuleIsDefault(rule), links: pluginRuleLinks(rule), excludeUrls: [] }; }
function ruleScore(rule: PluginRule, url: URL): number {
  if (!rule.enabled) return -1;
  if (pluginRuleIsDefault(rule)) return 0;
  if (rule.links !== undefined) return Math.max(-1, ...rule.links.map(link => {
    try { const pattern = parsePluginLink(link); return patternMatches(pattern, url) ? (pattern.subtree ? 100_000 : 1_000_000) + pattern.path.length : -1; } catch { return -1; }
  }));
  // Legacy rule compatibility until an operator explicitly saves the simplified form.
  if (rule.excludeUrls?.some(link => { try { return patternMatches(parsePluginLink(link.replace(/\/$/, "") + "/*"), url); } catch { return false; } })) return -1;
  if (rule.matchType === "domain") {
    const host = rule.match.toLowerCase().trim().replace(/^\*\./, "");
    return host && (url.hostname === host || rule.includeSubdomains !== false && url.hostname.endsWith("." + host)) ? 1 + host.length : -1;
  }
  try {
    const pattern = parsePluginLink(rule.match.split("?")[0].replace(/\/$/, "") + (rule.urlMode === "exact" ? "" : "/*"));
    return patternMatches(pattern, url) ? (pattern.subtree ? 100_000 : 1_000_000) + pattern.path.length : -1;
  } catch { return -1; }
}
export function matchingPluginRules(rules: PluginRule[], href: string): PluginRule[] {
  try {
    const url = httpUrl(href);
    const matches = rules.map(rule => ({ rule, score: ruleScore(rule, url) })).filter(item => item.score >= 0).sort((a, b) => b.score - a.score || a.rule.id.localeCompare(b.rule.id)).map(item => item.rule);
    if (!matches.some(pluginRuleIsDefault)) matches.push(defaultPluginRule);
    return matches;
  } catch { return []; }
}
export function matchPluginRule(rules: PluginRule[], href: string): PluginRule | undefined { return matchingPluginRules(rules, href)[0]; }
export type PluginRuleIssues = Record<string, string>;
export function pluginRuleIssues(rule: PluginRule, otherRules: PluginRule[] = []): PluginRuleIssues {
  const issues: PluginRuleIssues = {};
  if (!rule.name.trim()) issues.name = "请输入配置名称";
  if (!rule.title?.trim()) issues.title = "请输入首页标题";
  if (!rule.description.trim()) issues.description = "请输入首页副标题";
  if (!rule.agentId.trim()) issues.agentId = "请选择推荐智能体";
  if (!pluginRuleIsDefault(rule)) {
    const lines = pluginRuleLinks(rule), seen = new Map<string, number>();
    if (!lines.some(line => line.trim())) issues.links = "请输入适用链接";
    for (let index = 0; index < lines.length; index++) {
      if (!lines[index].trim()) continue;
      try {
        const pattern = parsePluginLink(lines[index]);
        const previous = seen.get(pattern.key);
        if (previous !== undefined) { issues.links = `第 ${index + 1} 行链接与第 ${previous + 1} 行重复，请保留一条`; break; }
        seen.set(pattern.key, index);
        const conflict = otherRules.find(other => other.id !== rule.id && !pluginRuleIsDefault(other) && pluginRuleLinks(other).some(link => { try { return parsePluginLink(link).key === pattern.key; } catch { return false; } }));
        if (conflict) { issues.links = `该链接已存在相同的匹配配置「${conflict.name}」，请调整后保存`; break; }
      } catch (error) { issues.links = `第 ${index + 1} 行${(error as Error).message}`; break; }
    }
  } else if (rule.enabled && otherRules.some(other => other.id !== rule.id && other.enabled && pluginRuleIsDefault(other))) issues.name = "已存在启用的全局默认配置";
  if (rule.guides.length > 20) issues.guides = "最多配置 20 项快捷功能";
  if (new Set(rule.guides.map(guide => guide.id)).size !== rule.guides.length) issues.guides = "功能标识重复，请重新添加";
  rule.guides.forEach(guide => {
    const key = `guides.${guide.id}`;
    if (!guide.name.trim()) issues[`${key}.name`] = "请输入功能名称";
    else if (guide.name.length > 24) issues[`${key}.name`] = "功能名称最多 24 字";
    if (!guide.prompt.trim()) issues[`${key}.prompt`] = "请输入提示词";
    else if (guide.prompt.length > 2000) issues[`${key}.prompt`] = "提示词最多 2000 字";
    else { try { parsePluginPrompt(guide.prompt); } catch (error) { issues[`${key}.prompt`] = (error as Error).message; } }
    if (guide.placement !== undefined && !["home", "toolbar", "both"].includes(guide.placement)) issues[`${key}.placement`] = "请至少选择一个展示位置";
  });
  return issues;
}
export class PluginRuleValidationError extends Error {
  issues: PluginRuleIssues;
  constructor(issues: PluginRuleIssues) { super(Object.values(issues)[0]); this.issues = issues; }
}
export function validatePluginRule(rule: PluginRule, others: PluginRule[] = []) { const issues = pluginRuleIssues(rule, others); if (Object.keys(issues).length) throw new PluginRuleValidationError(issues); }
export function savePluginRules(rules: PluginRule[]) {
  rules.forEach(rule => validatePluginRule(editablePluginRule(rule), rules));
  const saved = rules.map(copyPluginRule).map(rule => rule.links === undefined ? rule : { ...rule, links: rule.isDefault ? [] : rule.links.map(link => link.trim()).filter(Boolean), guides: rule.guides.map(guide => ({ id: guide.id, name: guide.name.trim(), prompt: guide.prompt, placement: guide.placement })) });
  localStorage.setItem(pluginRulesKey, JSON.stringify(saved)); window.dispatchEvent(new Event(pluginRulesEvent));
}
export function pluginRulesSnapshot() { try { return localStorage.getItem(pluginRulesKey); } catch { return null; } }
export function subscribePluginRules(callback: () => void) { window.addEventListener("storage", callback); window.addEventListener(pluginRulesEvent, callback); return () => { window.removeEventListener("storage", callback); window.removeEventListener(pluginRulesEvent, callback); }; }
