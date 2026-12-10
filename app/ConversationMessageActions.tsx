"use client";

import type { ReactNode } from "react";
import { Copy } from "lucide-react";
import { Hint } from "@/components/hero-ui/tooltip";
import { useToast } from "@/components/OperationFeedback";
import { StudioButton } from "./StudioControls";

export function UserMessageActions({ text, createdAt, copyControl }: { text: string; createdAt?: string; copyControl?: ReactNode }) {
  const toast = useToast();
  const date = createdAt ? new Date(createdAt) : null;
  return <div className="aui-actions aui-user-actions" role="group" aria-label="用户消息操作">
    {copyControl ?? <Hint content="复制"><StudioButton aria-label="复制用户消息" onClick={async () => {
      try { await navigator.clipboard.writeText(text); toast.success("已复制"); }
      catch { toast.error("复制失败，请重试"); }
    }}><Copy size={16}/></StudioButton></Hint>}
    {date && Number.isFinite(date.getTime()) && <time dateTime={date.toISOString()}>{new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(date).replaceAll("/", "-")}</time>}
  </div>;
}
