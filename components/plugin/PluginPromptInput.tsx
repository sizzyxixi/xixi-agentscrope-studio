import { useLayoutEffect, useRef, type RefObject } from "react";
import { editPluginPrompt, type PluginPromptValue } from "../../app/plugin-prompt";
import s from "./plugin-prompt-input.module.css";

type Props = { value: PluginPromptValue; onChange: (value: PluginPromptValue) => void; label: string; placeholder?: string; disabled?: boolean; inputRef?: RefObject<HTMLTextAreaElement | null>; onSend?: () => void };
export function PluginPromptInput({ value, onChange, label, placeholder, disabled, inputRef, onSend }: Props) {
  const localRef = useRef<HTMLTextAreaElement>(null);
  const editor = inputRef ?? localRef;
  const highlights = useRef<HTMLDivElement>(null);
  const pieces = [];
  let cursor = 0;
  for (const variable of value.variables) {
    pieces.push(value.text.slice(cursor, variable.start));
    pieces.push(<mark key={variable.id} data-prompt-variable>{value.text.slice(variable.start, variable.end)}</mark>);
    cursor = variable.end;
  }
  pieces.push(value.text.slice(cursor), "\u200b");
  useLayoutEffect(() => {
    const node = editor.current, mirror = highlights.current;
    if (!node || !mirror) return;
    const sync = () => { mirror.style.width = `${node.clientWidth}px`; mirror.scrollTop = node.scrollTop; };
    const observer = new ResizeObserver(sync); observer.observe(node); sync();
    return () => observer.disconnect();
  }, [editor, value.text]);
  return <div className={s.host}>
    <div ref={highlights} className={s.highlights} aria-hidden="true">{pieces}</div>
    <textarea ref={editor} aria-label={label} placeholder={placeholder} disabled={disabled} rows={2} value={value.text} style={{ font: "inherit", lineHeight: "inherit", letterSpacing: "inherit", padding: 0, background: "transparent", border: 0 }} onChange={event => onChange(editPluginPrompt(value, event.target.value))} onScroll={event => { if (highlights.current) highlights.current.scrollTop = event.currentTarget.scrollTop; }} onClick={event => {
      const node = event.currentTarget;
      if (node.selectionStart !== node.selectionEnd) return;
      const variable = value.variables.find(item => node.selectionStart >= item.start && node.selectionStart < item.end);
      if (variable) node.setSelectionRange(variable.start, variable.end);
    }} onKeyDown={event => {
      if (onSend && event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); onSend(); }
    }} />
  </div>;
}
