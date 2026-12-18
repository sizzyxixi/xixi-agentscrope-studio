import { useEffect, useRef, useState } from "react";
import { ChevronUp } from "lucide-react";
import type { PluginGuide } from "../../app/plugin-capabilities";
import s from "./plugin-quick-guides.module.css";

export function PluginQuickGuides({ guides, onChoose, disabled = false }: { guides: PluginGuide[]; onChoose: (prompt: string) => void; disabled?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const [visibleCount, setVisibleCount] = useState(Infinity);
  const [overflow, setOverflow] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLElement>(null);
  const signature = guides.map(guide => `${guide.id}:${guide.name}`).join("|");
  useEffect(() => {
    const node = strip.current;
    if (!node) return;
    const measure = () => {
      setOverflow(node.scrollWidth > node.clientWidth + 1);
      const bounds = node.getBoundingClientRect();
      setVisibleCount([...node.children].filter(child => child.getBoundingClientRect().right <= bounds.right + 1).length);
    };
    const observer = new ResizeObserver(measure); observer.observe(node);
    measure();
    return () => observer.disconnect();
  }, [signature]);
  useEffect(() => {
    if (!expanded) return;
    menu.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const dismiss = (event: PointerEvent) => { if (!panel.current?.contains(event.target as Node)) setExpanded(false); };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [expanded]);
  if (!guides.length) return null;
  const choose = (guide: PluginGuide) => { setExpanded(false); onChoose(guide.prompt); };
  return <div ref={panel} className={s.host} onKeyDown={event => { if (event.key === "Escape" && expanded) { event.stopPropagation(); setExpanded(false); toggle.current?.focus(); } }}>
    <div className={s.row}>
      <div ref={strip} className={s.strip} aria-label="快捷指引">{guides.map((guide, index) => <button style={index >= visibleCount ? { visibility: "hidden" } : undefined} type="button" key={guide.id} title={guide.name} onClick={() => choose(guide)} disabled={disabled}><span>{guide.name || "功能名称"}</span></button>)}</div>
      {overflow && <button ref={toggle} className={s.toggle} type="button" aria-label={expanded ? "收起全部快捷指引" : "展开全部快捷指引"} title={expanded ? "收起" : "全部指引"} aria-expanded={expanded} aria-haspopup="menu" onClick={() => setExpanded(!expanded)} disabled={disabled}><ChevronUp size={16} style={{ transform: expanded ? "rotate(180deg)" : undefined }} /></button>}
    </div>
    {expanded && overflow && <section ref={menu} className={s.sheet} role="menu" aria-label="全部快捷指引" onKeyDown={event => {
      if (!["ArrowDown", "ArrowUp", "Home", "End", "Tab"].includes(event.key)) return;
      if (event.key === "Tab") { setExpanded(false); toggle.current?.focus(); return; }
      event.preventDefault(); event.stopPropagation();
      const items = [...(menu.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];
      const index = items.findIndex(item => item === document.activeElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    }}>
      {guides.map(guide => <button type="button" role="menuitem" key={guide.id} disabled={disabled} onClick={() => choose(guide)}><span>{guide.name || "功能名称"}</span></button>)}
    </section>}
  </div>;
}
