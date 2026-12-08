export type AgentSession = {
  id: string;
  title: string;
  status: string;
  agentId?: string;
  agentName?: string;
  creativeJob?: { mode: string };
};

export type SessionAgentGroup<T extends AgentSession> = {
  id: string;
  name: string;
  agentId: string;
  creative: boolean;
  sessions: T[];
};

/** Group by identity so equally named agents keep separate conversation histories. */
export function groupSessionsByAgent<T extends AgentSession>(sessions: T[]): SessionAgentGroup<T>[] {
  const groups = new Map<string, SessionAgentGroup<T>>();
  for (const session of sessions) {
    const creative = !!session.creativeJob;
    const agentId = session.agentId ?? "main";
    const legacyName = !session.agentId && session.agentName && !/^(moonclaw.*|主 Agent)$/i.test(session.agentName) ? session.agentName : undefined;
    const id = creative ? "creative" : legacyName ? `legacy:${legacyName}` : `agent:${agentId}`;
    const name = creative ? "创作助手" : legacyName ?? (agentId === "main" ? "MoonClaw 助手" : session.agentName || agentId);
    const group = groups.get(id);
    if (group) group.sessions.push(session);
    else groups.set(id, { id, name, agentId, creative, sessions: [session] });
  }
  return [...groups.values()];
}
