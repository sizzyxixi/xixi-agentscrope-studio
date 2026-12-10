"use client";
import { useEffect, useState } from "react";
import { consoleApi } from "@/lib/console-api";
import s from "./conversation-workspace.module.css";

type ReviewDetails = {
  release_id?: string;
  agent: { name: string; description: string; content: string };
  resources: { id: string; name: string; kind: string; content: string; description: string }[];
  documents: { id: string; name: string; preview: string; truncated: boolean }[];
};
export function AgentShareReviewDetails({ token, requestId }: { token: string; requestId: string }) {
  const [data, setData] = useState<ReviewDetails>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void consoleApi<{ request: ReviewDetails }>(token, `team-agent-requests/${requestId}`, "GET", undefined, controller.signal)
      .then(result => setData(result.request)).catch(cause => { if (!controller.signal.aborted) setError(cause.message); });
    return () => controller.abort();
  }, [token, requestId, revision]);
  if (error) return <p className={s.error} role="alert">{error}<button className="textButton" onClick={() => { setError(""); setRevision(n => n + 1); }}>重试</button></p>;
  if (!data) return <p role="status">正在读取共享内容…</p>;
  return <div className={s.reviewDetails}>
    <details><summary>{data.release_id ? "已发布的角色与指令（本次不变）" : "角色与指令"}</summary><p>{data.agent.description}</p><pre>{data.agent.content}</pre></details>
    {data.resources.map(resource => <details key={resource.id}><summary>{resource.name}</summary><pre>{resource.kind === "mcp" ? resource.description || "连接器由成员配置各自授权，不共享密钥。" : resource.content}</pre></details>)}
    {data.documents.map(document => <details key={document.id}><summary>{document.name}</summary><pre>{document.preview || "文件尚无文字预览。"}</pre>{document.truncated && <small>此处展示前 8000 字。</small>}</details>)}
  </div>;
}
