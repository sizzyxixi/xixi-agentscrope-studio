"use client";

import { useState } from "react";
import { ExpertAvatar } from "./ExpertAvatar";

export function AgentAvatar({ value = "✦", className = "" }: { value?: string; className?: string }) {
  const [failed, setFailed] = useState<string>();
  const isImage = /^https?:\/\//.test(value) || /^\/(?!\/)/.test(value);
  return <span className={`${className}${isImage ? " agentImageAvatar" : ""}`} aria-hidden="true">
    {value.startsWith("expert-avatar:") ? <ExpertAvatar value={value}/> : isImage && failed !== value ?
      // Platform artwork is served directly from the configured public bucket.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={value} alt="" onError={() => setFailed(value)} /> : isImage ? "✦" : value}
  </span>;
}
