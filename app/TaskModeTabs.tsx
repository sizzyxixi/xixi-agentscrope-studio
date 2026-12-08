"use client";

import { Images, Store, Video } from "lucide-react";
import s from "./task-mode-tabs.module.css";

export type TaskMode = "store" | "image" | "video";
const modes = [
  { id: "store", label: "店铺经营", icon: Store },
  { id: "image", label: "图片生成", icon: Images },
  { id: "video", label: "视频生成", icon: Video },
] as const;

export function TaskModeTabs({ value, onChange }: { value: TaskMode; onChange: (mode: TaskMode) => void }) {
  return <div className={s.tabs} role="tablist" aria-label="新建任务类型">
    {modes.map(({ id, label, icon: Icon }, index) => <button key={id} type="button" role="tab" aria-selected={value === id} tabIndex={value === id ? 0 : -1} className={value === id ? s.active : undefined} onClick={() => onChange(id)} onKeyDown={event => {
      const next = event.key === "ArrowRight" ? (index + 1) % modes.length : event.key === "ArrowLeft" ? (index + modes.length - 1) % modes.length : event.key === "Home" ? 0 : event.key === "End" ? modes.length - 1 : null;
      if (next === null) return;
      event.preventDefault();
      onChange(modes[next].id);
      requestAnimationFrame(() => Array.from(document.querySelectorAll<HTMLButtonElement>('[role="tablist"][aria-label="新建任务类型"] button[aria-selected="true"]')).find(button => button.getClientRects().length > 0)?.focus());
    }}><Icon size={16}/><span>{label}</span></button>)}
  </div>;
}
