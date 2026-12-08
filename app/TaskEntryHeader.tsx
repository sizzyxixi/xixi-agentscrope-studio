import Image from "next/image";
import type { ReactNode } from "react";
import s from "./task-entry-header.module.css";

export function TaskEntryHeader({ children }: { children?: ReactNode }) {
  return <header className={s.header}>
    <Image className={s.illustration} src="/store/mascot.png" alt="" width={144} height={144} unoptimized priority />
    <div className={s.content}>
      <h1>你好，需要我帮你做什么？</h1>
      {children}
    </div>
  </header>;
}
