import type { StudioFile } from "./file-api";

export type FeedbackImage = { id: string; name: string };
export const imageFeedbackReason = "待生图效果不满意";
export function submittedFeedbackReasons(mode: "dislike" | "report", reasons: string[], image?: FeedbackImage) {
  return image ? [imageFeedbackReason] : mode === "dislike" ? reasons : [];
}

export type FeedbackMessage = { id: string; role: string; content: string; createdAt?: string; parts?: unknown[]; activity?: unknown; tokenUsage?: unknown };
export type FeedbackTarget = { sessionId: string; title: string; messages: FeedbackMessage[]; events?: unknown[]; agent?: string; model?: string };
export type FeedbackRecord = { id: string; accountId: string; sessionId: string; messageId?: string; type: "like" | "dislike"; source: "reply" | "session"; reasons: string[]; description: string; createdAt: string; attachments?: StudioFile[]; image?: FeedbackImage; logs?: unknown; langfuse_trace_link?: string };
export const feedbackStorageKey = "moonclaw-conversation-feedback-v1";
export const feedbackChanged = "moonclaw-feedback-changed";

// Only explicitly selected conversation data enters the bundle. Never read auth storage.
export function redactFeedbackData(value: unknown): unknown {
  if (typeof value === "string") return value
    .replace(/\bBearer\s+[^\s"',;]+/gi, "Bearer [已隐藏]")
    .replace(/\bsk-[a-z\d_-]{8,}/gi, "[已隐藏]")
    .replace(/((?:\btoken|account[_-]?id|username)\s*["']?\s*[:=]\s*["']?)[^\s"',;&}\n]+/gi, "$1[已隐藏]")
    .replace(/((?:api[_-]?key|access[_-]?token|refresh[_-]?token|password|secret|authorization|cookie|账户|账号|密钥|密码)\s*["']?\s*[:=：]\s*["']?)[^\s"',;&}\n]+/gi, "$1[已隐藏]")
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[邮箱已隐藏]")
    .replace(/\b1[3-9]\d{9}\b/g, "[手机号已隐藏]");
  if (Array.isArray(value)) return value.map(redactFeedbackData);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value)
    .filter(([key]) => !/token|password|secret|authorization|cookie|credential|api.?key|account|username|email|phone|账户|账号|密钥|密码/i.test(key))
    .map(([key, item]) => [key, redactFeedbackData(item)]));
  return value;
}

export function buildFeedbackLogs(target: FeedbackTarget, messageId: string | undefined, environment: { language: string; platform: string; userAgent: string }) {
  if (messageId && !target.messages.some(message => message.id === messageId)) throw new Error("反馈消息与会话不匹配，请重新打开反馈。");
  return redactFeedbackData({ sessionId: target.sessionId, messageId, agent: target.agent, model: target.model,
    messages: target.messages.map(({ id, role, content, createdAt, parts, activity }) => ({ id, role, content, createdAt, parts, activity })),
    events: target.events ?? [], environment, capturedAt: new Date().toISOString() });
}

export function readFeedbackRecords(): FeedbackRecord[] {
  try { const records = JSON.parse(localStorage.getItem(feedbackStorageKey) || "[]"); return Array.isArray(records) ? records : []; } catch { return []; }
}
export function saveFeedback(record: FeedbackRecord, collectLogs?: () => unknown) {
  if (record.type === "dislike" && !record.description.trim()) throw new Error("请填写问题描述");
  const records = readFeedbackRecords().filter(item => !(item.accountId === record.accountId && item.sessionId === record.sessionId && item.messageId === record.messageId && item.source === record.source));
  let next = record;
  if (collectLogs) {
    try {
      const logs = collectLogs();
      if (logs != null) next = { ...record, logs };
    } catch { /* Optional diagnostics must not block the feedback itself. */ }
  }
  try {
    localStorage.setItem(feedbackStorageKey, JSON.stringify([...records, next]));
  } catch (error) {
    if (next.logs == null) throw error;
    const withoutLogs = { ...next };
    delete withoutLogs.logs;
    localStorage.setItem(feedbackStorageKey, JSON.stringify([...records, withoutLogs]));
  }
  window.dispatchEvent(new Event(feedbackChanged));
}
export function cancelFeedback(accountId: string, sessionId: string, messageId: string) {
  localStorage.setItem(feedbackStorageKey, JSON.stringify(readFeedbackRecords().filter(item => !(item.accountId === accountId && item.sessionId === sessionId && item.messageId === messageId && item.source === "reply"))));
  window.dispatchEvent(new Event(feedbackChanged));
}
