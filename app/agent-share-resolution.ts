import type { AgentProfile } from "./AgentEditor";

type Request = <T>(path: string, method?: string, body?: unknown) => Promise<T>;
const pending = new Map<string, Promise<AgentProfile>>();
const storageKey = (accountId: string, sourceId: string) => `moonclaw-shared-agent-v1:${accountId}:${sourceId}`;

/** Both the task menu and sidebar prepare the same server-backed profile before sharing. */
export async function resolveAgentForSharing({ accountId, agentId, localAgent, serverAgent, request }: {
  accountId: string; agentId: string; localAgent?: AgentProfile; serverAgent?: AgentProfile; request: Request;
}): Promise<AgentProfile> {
  if (!localAgent && serverAgent?.id === agentId) return serverAgent;
  if (!localAgent) return (await request<{agent: AgentProfile}>(`agents/${encodeURIComponent(agentId)}/expert`)).agent;
  const key = storageKey(accountId, agentId);
  const active = pending.get(key);
  if (active) return active;
  const operation = (async () => {
    let savedId: string | null = null;
    try { savedId = localStorage.getItem(key); } catch { /* Storage is optional. */ }
    if (savedId) {
      try { return (await request<{agent: AgentProfile}>(`agents/${encodeURIComponent(savedId)}/expert`)).agent; }
      catch (error) {
        const status = (error as {status?: number}).status;
        if (status !== 400 && status !== 404) throw error;
      }
    }
    const { resource } = await request<{resource: AgentProfile}>("resources", "POST", {
      kind: "agent", name: localAgent.name, enabled: true,
      content: localAgent.content || `你是${localAgent.name}。${localAgent.config.description || "通过对话了解用户的目标，协助完成工作。"}`,
      config: { description: localAgent.config.description || "", avatar: localAgent.config.avatar || "✦", tool_ids: [], skill_ids: [], mcp_ids: [] },
    });
    try { localStorage.setItem(key, resource.id); } catch { /* Sharing still works without local persistence. */ }
    return resource;
  })();
  pending.set(key, operation);
  try { return await operation; } finally { if (pending.get(key) === operation) pending.delete(key); }
}
