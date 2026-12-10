"use client";
import { createContext, useContext, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Copy, Download, GitBranch, MoreHorizontal, Flag, ThumbsDown, ThumbsUp } from "lucide-react";
import { FormDialog } from "@/components/hero-ui/form-dialog";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/hero-ui/dropdown-menu";
import { Hint } from "@/components/hero-ui/tooltip";
import { useToast } from "@/components/OperationFeedback";
import { StudioButton, StudioTextarea, StudioInput, FieldLabel } from "./StudioControls";
import { randomId } from "@/lib/browser-id";
import { downloadFile } from "./StudioConsole";
import { buildFeedbackLogs, cancelFeedback, feedbackChanged, readFeedbackRecords, saveFeedback, type FeedbackTarget, type FeedbackRecord, type FeedbackImage, submittedFeedbackReasons } from "./conversation-feedback-store";
import { FeedbackAttachments, useFeedbackAttachments } from "./FeedbackAttachments";
import s from "./conversation-feedback.module.css";

export const ConversationFeedbackContext = createContext<{ target: FeedbackTarget | null; accountId: string; report: (target: FeedbackTarget, messageId?: string, mode?: "dislike" | "report", image?: FeedbackImage) => void; branch: (messageId: string) => void }>({target:null,accountId:"guest",report:()=>{},branch:()=>{}});
const feedbackReasons = ["回答不准确", "未解决问题", "回答不完整", "响应速度慢", "其他"];
function subscribe(callback: () => void) { window.addEventListener(feedbackChanged, callback); window.addEventListener("storage", callback); return () => { window.removeEventListener(feedbackChanged, callback); window.removeEventListener("storage", callback); }; }

export function ReplyActions({ messageId, text, createdAt, credits = 3.98, copyControl }: { messageId: string; text: string; createdAt?: string; credits?: number; copyControl?: ReactNode }) {
  const { target, accountId, report, branch } = useContext(ConversationFeedbackContext);
  const toast = useToast();
  const vote = useSyncExternalStore(subscribe, () => readFeedbackRecords().find(item => item.accountId === accountId && item.sessionId === target?.sessionId && item.messageId === messageId && item.source === "reply")?.type ?? "", () => "");
  if (!target) return null;
  const session = target;
  const copy = async (value: string) => { try { await navigator.clipboard.writeText(value); toast.success("已复制"); } catch { toast.error("复制失败，请重试"); } };
  function like() { try { if (vote === "like") cancelFeedback(accountId, session.sessionId, messageId); else saveFeedback({ id: randomId(), accountId, sessionId: session.sessionId, messageId, type:"like", source:"reply", reasons:[], description:"", createdAt:new Date().toISOString() }); } catch { toast.error("提交失败，请重试"); } }
  const date = createdAt ? new Date(createdAt) : null;
  return <div className={s.replyActions} role="group" aria-label="回复操作">
    {copyControl ?? <Hint content="复制"><StudioButton aria-label="复制回复" onClick={() => void copy(text)}><Copy size={17}/></StudioButton></Hint>}
    <Hint content="有帮助"><StudioButton aria-label="点赞回复" aria-pressed={vote === "like"} onClick={like}><ThumbsUp size={17} fill={vote === "like" ? "currentColor" : "none"}/></StudioButton></Hint>
    <Hint content="需要改进"><StudioButton aria-label="点踩回复" aria-pressed={vote === "dislike"} onClick={() => report(session, messageId, "dislike")}><ThumbsDown size={17} fill={vote === "dislike" ? "currentColor" : "none"}/></StudioButton></Hint>
    <Hint content="创建分支对话"><StudioButton aria-label="创建分支对话" onClick={() => branch(messageId)}><GitBranch size={17}/></StudioButton></Hint>
    <DropdownMenu><DropdownMenuTrigger asChild><StudioButton aria-label="更多消息操作"><MoreHorizontal size={18}/></StudioButton></DropdownMenuTrigger><DropdownMenuContent align="start" side="top" className="xixiDropdownPopup">
      <DropdownMenuItem onSelect={() => downloadFile(`${session.title}.md`, session.messages.map(message => `## ${message.role === "user" ? "你" : "MoonClaw"}\n\n${message.content}`).join("\n\n"))}><Download size={16}/>导出为 Markdown</DropdownMenuItem>
      <DropdownMenuItem onSelect={() => void copy(session.sessionId)}><Copy size={16}/>复制会话 ID</DropdownMenuItem>
      <DropdownMenuItem onSelect={() => report(session, messageId)}><Flag size={16}/>问题反馈</DropdownMenuItem>
    </DropdownMenuContent></DropdownMenu>
    <span>消耗 {credits.toLocaleString("zh-CN", { maximumFractionDigits:2 })} 积分</span>
    {date && Number.isFinite(date.getTime()) && <time dateTime={date.toISOString()}>{new Intl.DateTimeFormat("zh-CN", { timeZone:"Asia/Shanghai", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", hour12:false }).format(date).replaceAll("/", "-")}</time>}
  </div>;
}

export function ConversationFeedbackDialog({ target, messageId, accountId, token, image, mode = "report", onClose }: { target: FeedbackTarget; messageId?: string; accountId: string; token: string; image?: FeedbackImage; mode?: "dislike" | "report"; onClose: () => void }) {
  const attachments = useFeedbackAttachments(token, target.sessionId);
  const submitting = useRef(false);
  const descriptionId = useId();
  const descriptionInput = useRef<HTMLTextAreaElement>(null);
  const [description, setDescription] = useState("");
  const [reasons, setReasons] = useState<string[]>([]);
  const [descriptionInvalid, setDescriptionInvalid] = useState(false);
  const [includeLogs, setIncludeLogs] = useState(false);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const submit = () => {
    if (submitting.current || attachments.blocked) return;
    if (!description.trim()) { setDescriptionInvalid(true); toast.warning("请填写问题描述"); descriptionInput.current?.focus(); return; }
    submitting.current = true;
    setSaving(true);
    try {
      const record: FeedbackRecord = { id:randomId(), accountId, sessionId:target.sessionId, messageId, type:"dislike", source:messageId ? "reply" : "session", reasons:submittedFeedbackReasons(mode, reasons, image), image, attachments:attachments.files, description:description.trim(), createdAt:new Date().toISOString() };
      saveFeedback(record, includeLogs ? () => buildFeedbackLogs(target, messageId, { language:navigator.language, platform:navigator.platform, userAgent:navigator.userAgent }) : undefined);
      toast.success("反馈已提交");
      onClose();
    } catch { toast.error("提交失败，请重试"); setSaving(false); submitting.current = false; }
  };
  return <FormDialog title="问题反馈" description={messageId ? undefined : target.title} onClose={onClose} busy={saving} className={s.dialog}>
    <div className={s.body}>
      {mode === "dislike" && !image && <div className={s.reasonGroup} role="group" aria-label="点踩原因">
        <p>反馈原因（可多选）</p>
        <div className={s.reasonTags}>{feedbackReasons.map(reason => <StudioButton key={reason} className={s.reasonTag} aria-pressed={reasons.includes(reason)} disabled={saving} onClick={() => setReasons(current => current.includes(reason) ? current.filter(item => item !== reason) : [...current, reason])}>{reason}</StudioButton>)}</div>
      </div>}
      <FieldLabel htmlFor={descriptionId} className={s.descriptionLabel}>问题描述<span className={s.required} aria-hidden="true">*</span></FieldLabel>
      <FeedbackAttachments upload={attachments} disabled={saving}>
      <StudioTextarea disabled={saving} ref={descriptionInput} id={descriptionId} aria-label="问题描述" required aria-invalid={descriptionInvalid || undefined} placeholder="请描述你遇到的问题" maxLength={2000} rows={5} value={description} onChange={event => { setDescription(event.target.value); if (event.target.value.trim()) setDescriptionInvalid(false); }}/>
      </FeedbackAttachments>
      <section className={s.logSection} aria-label="问题日志">
        <div className={s.logOption}><FieldLabel><StudioInput type="checkbox" checked={includeLogs} disabled={saving} onChange={event => setIncludeLogs(event.target.checked)}/>上传问题日志，帮助排查问题</FieldLabel></div>
      </section>
      <StudioButton className={s.submit} disabled={saving || attachments.blocked} onClick={submit}>{saving ? "提交中…" : "提交"}</StudioButton>
    </div>
  </FormDialog>;
}
