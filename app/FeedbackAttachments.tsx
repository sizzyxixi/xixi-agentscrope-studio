"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Paperclip, X, LoaderCircle, CircleAlert } from "lucide-react";
import { StudioButton, StudioInput } from "./StudioControls";
import { uploadConversationAttachment, fileSize, MAX_MESSAGE_ATTACHMENTS, type StudioFile } from "./file-api";
import { randomId } from "@/lib/browser-id";
import { Hint } from "@/components/hero-ui/tooltip";
import { useToast } from "@/components/OperationFeedback";
import s from "./conversation-feedback.module.css";

type Upload = { id: string; file: File; result?: StudioFile; error?: string };
export function useFeedbackAttachments(token: string, sessionId: string) {
  const [items, setItems] = useState<Upload[]>([]);
  const entries = useRef(new Map<string, Upload>());
  const controllers = useRef(new Map<string, AbortController>());
  const toast = useToast();
  useEffect(() => {
    const requests = controllers.current;
    return () => { requests.forEach(controller => controller.abort()); requests.clear(); };
  }, []);
  const sync = () => setItems([...entries.current.values()]);
  const upload = async (item: Upload) => {
    const controller = new AbortController();
    controllers.current.set(item.id, controller);
    entries.current.set(item.id, { ...item, error: undefined });
    sync();
    try {
      if (!token) throw new Error("请先登录后上传文件。");
      const { file } = await uploadConversationAttachment(token, sessionId, item.file, controller.signal);
      if (!controller.signal.aborted && entries.current.has(item.id)) entries.current.set(item.id, { ...item, result: file });
    } catch (error) {
      if (!controller.signal.aborted && entries.current.has(item.id)) entries.current.set(item.id, { ...item, error: (error as Error).message || "上传失败，请重试" });
    } finally {
      if (!controller.signal.aborted) { controllers.current.delete(item.id); sync(); }
    }
  };
  const add = (files: File[]) => {
    const remaining = MAX_MESSAGE_ATTACHMENTS - entries.current.size;
    if (files.length > remaining) toast.warning(`最多添加 ${MAX_MESSAGE_ATTACHMENTS} 个附件`);
    for (const file of files.slice(0, remaining)) {
      const item = { id: randomId(), file };
      entries.current.set(item.id, item);
      void upload(item);
    }
  };
  return {
    items, add,
    files: items.flatMap(item => item.result ? [item.result] : []),
    blocked: items.some(item => !item.result),
    retry: (item: Upload) => void upload(item),
    remove: (id: string) => { controllers.current.get(id)?.abort(); controllers.current.delete(id); entries.current.delete(id); sync(); },
  };
}
export function FeedbackAttachments({ upload, disabled, children }: { upload: ReturnType<typeof useFeedbackAttachments>; disabled: boolean; children: ReactNode }) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const hasFiles = (types: readonly string[]) => types.includes("Files");
  return <>
  <section className={`${s.feedbackInput} ${dragging && !disabled ? s.dragging : ""}`} aria-label="问题描述与附件"
    onDragEnter={event => { if (!hasFiles(event.dataTransfer.types)) return; event.preventDefault(); dragDepth.current++; if (!disabled) setDragging(true); }}
    onDragOver={event => { if (!hasFiles(event.dataTransfer.types)) return; event.preventDefault(); event.dataTransfer.dropEffect = disabled ? "none" : "copy"; }}
    onDragLeave={() => { dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDragging(false); }}
    onDrop={event => { if (!hasFiles(event.dataTransfer.types)) return; event.preventDefault(); dragDepth.current = 0; setDragging(false); if (!disabled) upload.add(Array.from(event.dataTransfer.files)); }}>
    {children}
    <StudioInput ref={input} hidden type="file" multiple disabled={disabled} onChange={event => { upload.add(Array.from(event.target.files ?? [])); event.target.value = ""; }}/>
    <div className={s.inputToolbar}><StudioButton className={s.uploadIcon} aria-label="上传附件" title="上传附件" disabled={disabled || upload.items.length >= MAX_MESSAGE_ATTACHMENTS} onClick={() => input.current?.click()}><Paperclip size={18}/></StudioButton></div>
    {dragging && !disabled && <div className={s.dropHint}>松开即可上传附件</div>}
  </section>
    {upload.items.length > 0 && <div className={s.attachments} aria-label="反馈附件">
    <ul>{upload.items.map(item => <li key={item.id}>
      <span className={s.attachmentName} title={item.file.name}>{item.file.name}</span><small>{fileSize(item.file.size)}</small>
      {!item.result && (item.error
        ? <Hint content={item.error}><StudioButton className={`${s.attachmentStatus} ${s.attachmentError}`} aria-label={`上传失败，点击重试：${item.file.name}`} disabled={disabled} onClick={() => upload.retry(item)}><CircleAlert size={17}/></StudioButton></Hint>
        : <StudioButton className={s.attachmentStatus} aria-label={`正在上传：${item.file.name}`} disabled><LoaderCircle size={17} className={s.attachmentSpinner}/></StudioButton>)}
      <StudioButton aria-label={`移除附件 ${item.file.name}`} disabled={disabled} onClick={() => upload.remove(item.id)}><X size={14}/></StudioButton>
    </li>)}</ul>
    </div>}
  </>;
}
