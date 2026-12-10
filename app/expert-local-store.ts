import type { AgentProfile } from "./AgentEditor";

export type NewExpertDraft = { name: string; description: string; avatar: string };
export const localExpertsChanged = "moonclaw-local-experts-changed";
const keyFor = (accountId: string) => `moonclaw-local-experts-v1:${accountId}`;
export function isLocalExpert(id?: string) { return typeof id === "string" && id.startsWith("local-expert-"); }
export function readLocalExperts(accountId: string): AgentProfile[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(keyFor(accountId)) || "[]");
    return Array.isArray(value) ? value.filter((agent): agent is AgentProfile => !!agent && typeof agent === "object" && isLocalExpert(agent.id) && typeof agent.name === "string" && typeof agent.content === "string" && typeof agent.enabled === "boolean" && !!agent.config && typeof agent.config === "object" && (agent.config.avatar === undefined || typeof agent.config.avatar === "string") && (agent.config.description === undefined || typeof agent.config.description === "string")) : [];
  } catch { return []; }
}
export function saveLocalExpert(accountId: string, expert: AgentProfile) {
  localStorage.setItem(keyFor(accountId), JSON.stringify([expert, ...readLocalExperts(accountId).filter(item => item.id !== expert.id)]));
  window.dispatchEvent(new CustomEvent(localExpertsChanged, { detail: accountId }));
}
export function makeLocalExpert(draft: NewExpertDraft, id: string): AgentProfile {
  const name = draft.name.trim(), description = draft.description.trim();
  if (!name || name.length > 100) throw new Error("智能体名称需为 1–100 个字符。");
  if (description.length > 300) throw new Error("能力描述最多 300 个字符。");
  return { id, name, enabled: true, builtin: false, content: `你是${name}。${description || "通过对话了解用户的目标，协助处理工作。"}通过自然对话逐步了解用户的目标、工作方式与输出偏好。`, config: { avatar: draft.avatar, description, demo: true } };
}
export function expertWelcome(expert: AgentProfile) {
  return `你好，我是 **${expert.name}**。${expert.config.description ? `\n\n${expert.config.description}` : ""}\n\n你希望我先帮你完成什么？\n\n可以直接告诉我一个具体目标，或发给我一份资料。我们先把第一件事做好，再通过对话逐步整理你的工作方式。`;
}
