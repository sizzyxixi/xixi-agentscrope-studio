"use client";
import { useEffect, useState } from "react";
import type { AgentProfile } from "./AgentEditor";
import { localExpertsChanged, readLocalExperts } from "./expert-local-store";
export function useLocalExperts(accountId: string) {
  const [state, setState] = useState<{ accountId: string; experts: AgentProfile[] }>({ accountId, experts: [] });
  useEffect(() => {
    let active = true;
    const refresh = () => { if (active) setState({ accountId, experts: readLocalExperts(accountId) }); };
    queueMicrotask(refresh);
    window.addEventListener(localExpertsChanged, refresh);
    window.addEventListener("storage", refresh);
    return () => { active = false; window.removeEventListener(localExpertsChanged, refresh); window.removeEventListener("storage", refresh); };
  }, [accountId]);
  return state.accountId === accountId ? state.experts : [];
}
