"use client";
import { UserMessageActions } from "./ConversationMessageActions";
import { ConversationLayout, ConversationViewport, ConversationMessages, ConversationMessage, ConversationText, ConversationComposer, ConversationComposerTools } from "./ConversationPrimitives";
import { ReplyActions } from "./ConversationFeedback";
import Image from 'next/image';
import { readPublicationMessage, type PublicationMessagePreview } from './product-publication-message';
import { StudioButton } from "./StudioControls";
import { McpApp } from "./McpApp";
import { Button } from "@heroui/react";
import { ChatScheduleCard, type ChatScheduleDraft } from "./ChatScheduleCard";
import { suggestionBody, readSuggestPrompts } from "./suggest-prompts";
import { Hint } from "@/components/hero-ui/tooltip";


import { ConversationMapAui } from "@/components/assistant-ui/elements/conversation-map.aui";
import { useToast } from "@/components/OperationFeedback";
/* eslint-disable react-hooks/refs -- The file controller passes the textarea ref through context; only handlers and effects dereference it. */

import { useEffect, useState, type ReactNode } from "react";
import { RunActivity, type RunActivityEntry, type RunActivityStatus } from "@/components/assistant-ui/elements/run-activity";
import { elapsedRunMs, type RunTiming } from "./run-activity";
import type { TokenUsage } from "./token-usage";
import { usePreferences } from "@/components/PreferencesProvider";
import {
  AssistantRuntimeProvider,
  ThreadPrimitive,
  MessagePrimitive,
  ComposerPrimitive,
  ActionBarPrimitive,
  useExternalStoreRuntime,
  useAuiState,
  type ThreadMessageLike,
  type ToolCallMessagePartProps,
  type ReasoningMessagePartProps,
} from "@assistant-ui/react";
import { MarkdownTextPrimitive } from "@assistant-ui/react-markdown";
import remarkGfm from "remark-gfm";
import { defaultUrlTransform } from "react-markdown";
import { useFiles } from "./file-context";
import {
  FileProvider,
  FilePanel,
  MessageFiles,
  ComposerFiles,
  useFileController,
} from "./FileWorkspace";
import { fileJson, type StudioFile } from "./file-api";
const fileRequestForSend = (token: string, id: string) => fileJson(token, id);
import {
  Brain,
  ChevronDown,
  Copy,
  ArrowUp,
  Square,
  Wrench,
  Check,
  PanelRightOpen,
  PanelRightClose,
  Image as ImageIcon,
} from "lucide-react";

export type ConversationPart = Exclude<
  ThreadMessageLike["content"],
  string
>[number] & { activityAttention?: boolean; mcpApp?: { id: string } };
export type ConversationMessage = {
  activity?: RunTiming | null;
  tokenUsage?: TokenUsage | null;
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  parts?: ConversationPart[];
  createdAt?: string;
  status?: "ready" | "streaming" | "waiting_approval";
  files?: StudioFile[];
  resources?: { id: string; kind: string; name: string }[];
};

function Markdown() {
  const workspace = useFiles();
  return (
    <ConversationText><MarkdownTextPrimitive
      className="aui-markdown"
      remarkPlugins={[remarkGfm]}
      urlTransform={(url) =>
        /^studio-file:[a-f0-9]{32}$/.test(url) ? url : defaultUrlTransform(url)
      }
      components={{
        a: ({ href, children }) => {
          const id = /^studio-file:([a-f0-9]{32})$/.exec(href || "")?.[1];
          return id ? (
            <StudioButton
              type="button"
              className="studio-inline-reference"
              onClick={() => {
                void fileJson<{ file: StudioFile }>(workspace.token, id)
                  .then((result) => workspace.preview(result.file))
                  .catch(() => workspace.setError("文件暂无法查看。"));
              }}
            >
              {children}
            </StudioButton>
          ) : (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          );
        },
        img: ({ src, alt }) =>
          typeof src === "string" ? (
            <a href={src} target="_blank" rel="noopener noreferrer">
              {alt || "图片资源"}
            </a>
          ) : null,
      }}
    /></ConversationText>
  );
}
function Reasoning({ timing, status }: ReasoningMessagePartProps) {
  const seconds =
    timing?.startedAt && timing?.completedAt
      ? Math.max(1, Math.round((timing.completedAt - timing.startedAt) / 1000))
      : undefined;
  return (
    <details
      className="aui-reasoning"
      open={status.type === "running" ? true : undefined}
    >
      <summary>
        <Brain size={15} />
        思考过程{seconds ? ` · ${seconds}秒` : ""}
        <ChevronDown size={14} />
      </summary>
      <div>
        <Markdown />
      </div>
    </details>
  );
}
function Tool({
  toolCallId,
  toolName,
  args,
  argsText,
  result,
  isError,
  isPreliminary,
  approval,
  status,
  respondToApproval,
}: ToolCallMessagePartProps) {
  const app = useAuiState(state => {
    const parts = state.message.metadata.custom.mcpApps as Record<string, { id: string }> | undefined;
    return parts?.[toolCallId];
  });
  const labels: Record<string, string> = {
    read_skill: "读取技能",
    list_skills: "查看技能列表",
    web_search: "网页搜索",
    web_fetch: "读取网页",
    read_file: "读取文件",
    create_file: "生成文件",
    convert_file: "转换文件",
    package_files: "打包文件",
  };
  const pending =
    approval && approval.approved === undefined && !approval.resolution;
  if (toolName === "create_scheduled_task" && args?.schedule) {
    return <ChatScheduleCard draft={args.schedule as ChatScheduleDraft} pending={!!pending} rejected={approval?.approved === false || status.type === "incomplete"} failed={!!isError} running={status.type === "running"} result={result} onConfirm={approved => void respondToApproval({ approved })} />;
  }
  return (
    <details
      className={`aui-tool ${isError ? "aui-tool-error" : ""}`}
      open={pending ? true : undefined}
    >
      <summary>
        <Wrench size={15} />
        <span>{labels[toolName] || toolName}</span>
        <small>
          {pending
            ? "等待确认"
            : approval?.approved === false
              ? "已拒绝"
              : isError
                ? "执行失败"
                : isPreliminary ||
                    (result === undefined && status.type === "running")
                  ? "执行中"
                  : result !== undefined
                    ? "已完成"
                    : "已结束"}
        </small>
        <ChevronDown size={14} />
      </summary>
      <div>
        {argsText && <pre>{argsText}</pre>}
        {result !== undefined && (
          <pre>
            {typeof result === "string"
              ? result
              : JSON.stringify(result, null, 2)}
          </pre>
        )}
        {app && !isPreliminary && !isError && <McpApp id={app.id} />}
        {pending && (
          <div className="aui-approval">
            <p>{approval.prompt || "是否允许本次工具调用？"}</p>
            <StudioButton
              type="button"
              onClick={() => void respondToApproval({ approved: true })}
            >
              确认并继续
            </StudioButton>
            <StudioButton
              type="button"
              onClick={() => void respondToApproval({ approved: false })}
            >
              拒绝
            </StudioButton>
          </div>
        )}
      </div>
    </details>
  );
}
function CopyMessageButton({ label = "复制消息" }: { label?: string }) {
  const toast = useToast();
  const isCopied = useAuiState((s) => s.message.isCopied);
  useEffect(() => { if (isCopied) toast.success("已复制。"); }, [isCopied, toast]);
  return (
    <Hint content={isCopied ? "已复制" : "复制"}><ActionBarPrimitive.Copy
      className="aui-copy"
      copiedDuration={5000}

      aria-label={isCopied ? `${label}：已复制` : label}
    >
      {isCopied ? <Check size={15} /> : <Copy size={15} />}
    </ActionBarPrimitive.Copy></Hint>
  );
}

function Footer() {
  const messageId = useAuiState(s => s.message.id);
  const date = useAuiState(s => s.message.createdAt);
  const text = useAuiState(s => s.message.parts.filter(part => part.type === "text").map(part => part.type === "text" ? part.text : "").join("\n"));
  const role = useAuiState(s => s.message.role);
  if(role !== "assistant") return null;
  return <ActionBarPrimitive.Root hideWhenRunning><ReplyActions messageId={messageId} text={text} createdAt={date.toISOString()} copyControl={<CopyMessageButton />}/></ActionBarPrimitive.Root>;
}
const activityParts = { Text: Markdown, Reasoning, tools: { Fallback: Tool } };
function AssistantActivity() {
  const { t } = usePreferences();
  const parts = useAuiState(s => s.message.parts);
  const messageStatus = useAuiState(s => s.message.status);
  const activity = useAuiState(s => s.message.metadata.custom.activity) as RunTiming | null | undefined;
  const attentionIds = useAuiState(s => s.message.metadata.custom.activityAttentionIds) as string[] | undefined;
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (activity?.status !== "running") return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [activity?.status, activity?.id]);
  const status: RunActivityStatus = activity?.status ?? (messageStatus?.type === "running" ? "running" : messageStatus?.type === "requires-action" ? "requires-action" : messageStatus?.type === "incomplete" ? "incomplete" : "complete");
  const entries: RunActivityEntry[] = [];
  const attention: ReactNode[] = [];
  const answers: ReactNode[] = [];
  parts.forEach((part, index) => {
    const id = part.type === "tool-call" ? part.toolCallId : part.type === "reasoning" ? part.id ?? `reasoning-${index}` : `part-${index}`;
    const content = <MessagePrimitive.PartByIndex key={id} index={index} components={activityParts} />;
    if (part.type === "reasoning") {
      entries.push({ id, kind: "commentary", label: t("思考过程"), content });
    } else if (part.type === "tool-call") {
      const needsAttention = attentionIds?.includes(part.toolCallId) || part.approval?.display === "decision" || part.isError || ((status === "incomplete" || status === "cancelled" || status === "error") && part.result === undefined);
      if (needsAttention || part.toolName === "create_scheduled_task") attention.push(content);
      else entries.push({ id, kind: "tool", label: `${t("调用工具")} · ${part.toolName}`, content });
    } else {
      answers.push(content);
    }
  });
  if (!activity && !entries.length && !attention.length) return <MessagePrimitive.Parts components={activityParts} />;
  const labels: Record<RunActivityStatus, string> = { running: "正在响应", "requires-action": "等待工具确认", complete: "响应完成", cancelled: "已停止", incomplete: "响应未完成", error: "响应失败" };
  const seconds = activity ? (elapsedRunMs(activity, now) / 1000).toFixed(1) : null;
  return <RunActivity className="aui-run-activity" status={status} statusLabel={t(labels[status])}
    durationLabel={seconds !== null ? <Hint content={t("本轮响应耗时，不含等待工具确认的时间")}><span >· {seconds}{t("秒")}</span></Hint> : undefined}
    entries={entries} open={open} onOpenChange={setOpen} attention={attention}>
    {answers}
    {(status === "incomplete" || status === "error") && <p className="aui-run-warning" role="status">{t("本轮响应未完整结束，已保留收到的内容。")}</p>}
  </RunActivity>;
}
function NextStepSuggestions() {
  const { t } = usePreferences();
  const workspace = useFiles();
  const suggestions = useAuiState(state => state.message.metadata.custom.suggest_prompts);
  const enabled = useAuiState(state => state.message.metadata.custom.suggestionsEnabled);
  const prompts = readSuggestPrompts(suggestions);
  if (!enabled || !prompts.length) return null;
  return <div className="aui-suggestions" role="group" aria-label={t("下一步建议")}>
    {prompts.map(({ prompt }) => <Button key={prompt} variant="secondary" className="aui-suggestion" isDisabled={!enabled} onPress={() => {
      workspace.inputChanged(prompt);
      workspace.composerInput.current?.focus();
    }}>{prompt}</Button>)}
  </div>;
}

function AssistantMessage() {
  return <MessagePrimitive.Root asChild>
    <ConversationMessage speaker="assistant" toolbar={<Footer />}>
      <AssistantActivity />
      <MessagePrimitive.Error />
      <MessageResources />
      <MessageFiles />
      <NextStepSuggestions />
    </ConversationMessage>
  </MessagePrimitive.Root>;
}
function MessageResources() {
  const resources = useAuiState(state => state.message.metadata.custom.resources) as { id: string; kind: string; name: string }[] | undefined;
  return resources?.length ? <div className="composerResourceTags messageResourceTags">{resources.map(resource => <span className="composerResourceTag" key={`${resource.kind}-${resource.id}`}>{resource.name}</span>)}</div> : null;
}

function MessagePublicationProducts() {
  const publication = useAuiState(state => state.message.metadata.custom.publication) as PublicationMessagePreview | null;
  if (!publication) return null;
  return <section className="aui-publication-products" aria-label="本次刊登商品">
    <div>{publication.products.map((product, index) => <article key={index}>
      <span className="aui-publication-thumb">{product.image ? <Image src={product.image} alt="" width={40} height={40} unoptimized/> : <ImageIcon size={18} aria-hidden="true"/>}</span>
      <div><strong>{product.codes[0]}</strong></div>
    </article>)}</div>
  </section>;
}

function UserMessage() {
  const publication = useAuiState(state => state.message.metadata.custom.publication) as PublicationMessagePreview | null;
  const date = useAuiState(state => state.message.createdAt);
  const text = useAuiState(state => state.message.parts.filter(part => part.type === "text").map(part => part.type === "text" ? part.text : "").join("\n"));
  return <MessagePrimitive.Root asChild>
    <ConversationMessage speaker="user"
      bubbleProps={{ "data-publication": publication ? true : undefined } as React.HTMLAttributes<HTMLDivElement>}
      afterBubble={<><MessageResources /><MessageFiles /></>}
      toolbar={<ActionBarPrimitive.Root><UserMessageActions text={text} createdAt={date?.toISOString()} copyControl={<CopyMessageButton label="复制用户消息"/>}/></ActionBarPrimitive.Root>}>
      <MessagePublicationProducts />
      <MessagePrimitive.Parts components={{ Text: Markdown }} />
    </ConversationMessage>
  </MessagePrimitive.Root>;
}

export function AssistantConversation({
  messages,
  status,
  input,
  onInputChange,
  onSend,
  onCancel,
  onApproval,
  tags,
  leftTools,
  rightTools,
  welcome,
  agentControl,
  expertPanel,
  afterComposer,
  token,
  sessionId,
  accountId,
  header,
}: {
  token: string;
  sessionId: string;
  accountId: string;
  messages: ConversationMessage[];
  status: string;
  input: string;
  onInputChange: (text: string) => void;
  onSend: (
    text: string,
    files: StudioFile[],
    references: string[],
  ) => Promise<void>;
  onCancel: () => Promise<void>;
  onApproval: (approved: boolean) => Promise<void>;
  tags: ReactNode;
  leftTools: ReactNode;
  rightTools: ReactNode;
  welcome: ReactNode;
  agentControl?: ReactNode;
  expertPanel?: ReactNode;
  afterComposer?: ReactNode;
  header?: (filePanelToggle: ReactNode,onExpert:()=>void) => ReactNode;
}) {
  const { t } = usePreferences();
  const hasConversation = messages.some(message => message.role === "user");
  const workspace = useFileController(
    token,
    sessionId,
    input,
    onInputChange,
    accountId,
  );
  const fileSignature = messages
    .flatMap((message) => message.files || [])
    .map((file) => `${file.id}:${file.version}`)
    .join(",");
  useEffect(() => {
    queueMicrotask(() => void workspace.refresh());
  }, [fileSignature, status]); // eslint-disable-line react-hooks/exhaustive-deps
  const latestMessageId = messages.at(-1)?.id;
  const runtime = useExternalStoreRuntime({
    messages,
    adapters: { attachments: workspace.adapter },
    isRunning: status === "streaming",
    convertMessage: (message): ThreadMessageLike => {
      const publication = message.role === 'user' ? readPublicationMessage(message.content) : null;
      const parts = message.parts?.map(part => message.role === "assistant" && part.type === "text" ? { ...part, text: suggestionBody(part.text) } : part);
      const suggestions = parts?.find(part => part.type === "data" && part.name === "suggest_prompts");
      return {
        id: message.id,
        role: message.role,
        metadata: { custom: { publication, mcpApps: Object.fromEntries((message.parts || []).filter(part => part.type === "tool-call" && part.mcpApp).map(part => [part.type === "tool-call" ? part.toolCallId : "", part.mcpApp])), suggest_prompts: suggestions?.type === "data" ? suggestions.data : [], suggestionsEnabled: message.id === latestMessageId && status === "ready" && (!message.activity || message.activity.status === "complete"), studioFiles: message.files || [], resources: message.resources || [], tokenUsage: message.tokenUsage, activity: message.activity, activityAttentionIds: message.parts?.filter(part => part.type === "tool-call" && (part.activityAttention || part.approval?.display === "decision")).map(part => part.type === "tool-call" ? part.toolCallId : "") } },
        content: publication ? publication.text : parts?.length ? parts.filter(part => part.type !== "data" || part.name !== "suggest_prompts") : message.role === "assistant" ? suggestionBody(message.content) : message.content,
        createdAt: message.createdAt ? new Date(message.createdAt) : undefined,
        ...(message.role === "assistant"
          ? {
              status:
                message.status === "streaming"
                  ? { type: "running" as const }
                  : message.status === "waiting_approval"
                    ? {
                        type: "requires-action" as const,
                        reason: "tool-calls" as const,
                      }
                    : { type: "complete" as const, reason: "stop" as const },
            }
          : {}),
      };
    },
    onNew: async (message) => {
      if (workspace.references.some((ref) => !ref.available)) {
        workspace.setError("引用的文件已失效，请移除或重新上传。");
        throw new Error("引用的文件已失效");
      }
      const files = (message.attachments || [])
        .map((attachment) => workspace.uploaded.current.get(attachment.id))
        .filter((file): file is StudioFile => !!file);
      const references = workspace.references.map((ref) => ref.id);
      for (const id of [...references, ...files.map((file) => file.id)]) {
        await fileRequestForSend(token, id);
      }
      workspace.setReferences([]);
      workspace.clearUploads();
      await onSend(
        message.content
          .filter((p) => p.type === "text")
          .map((p) => p.text)
          .join("\n"),
        files,
        references,
      );
    },
    onCancel,
    onRespondToToolApproval: async (response) => {
      await onApproval(response.approved);
    },
  });
  useEffect(() => {
    if (runtime.thread.composer.getState().text !== input)
      runtime.thread.composer.setText(input);
  }, [input, runtime]);
  return (
    <FileProvider value={workspace}>
      <AssistantRuntimeProvider runtime={runtime}>
        <ConversationLayout conversationId={`${accountId}:${sessionId}`} sidebar={<FilePanel expert={expertPanel}/>} header={header?.(<Hint content={t(workspace.open ? "收起侧边栏" : "打开侧边栏")}><StudioButton
              type="button"
              className="iconButton conversationFilesToggle"
              onClick={() => workspace.setOpen(!workspace.open)}
              aria-label={t(workspace.open ? "收起侧边栏" : "打开侧边栏")}

              aria-expanded={workspace.open}
            >{workspace.open ? <PanelRightClose size={18} /> : <PanelRightOpen size={18} />}</StudioButton></Hint>,()=>{workspace.setPanelTab("expert");workspace.setOpen(true);})}>
            <ThreadPrimitive.Root className={`aui-thread${afterComposer&&!hasConversation?" aui-home-thread":""}`}>
              <ThreadPrimitive.Viewport asChild autoScroll={hasConversation} scrollToBottomOnInitialize={hasConversation}>
                <ConversationViewport className="aui-viewport">
                <ConversationMapAui side="right" className="aui-conversation-map" />
                <ConversationMessages>
                {!hasConversation && <ThreadPrimitive.Empty>{welcome}</ThreadPrimitive.Empty>}
                <ThreadPrimitive.Messages
                  components={{
                    UserMessage,
                    AssistantMessage,
                    SystemMessage: AssistantMessage,
                  }}
                />
                </ConversationMessages>
                {hasConversation && <ThreadPrimitive.ScrollToBottom
                  className="aui-scroll"
                  aria-label="滚动到底部"
                >
                  <ChevronDown size={18} />
                </ThreadPrimitive.ScrollToBottom>}
                </ConversationViewport>
              </ThreadPrimitive.Viewport>

              <ComposerPrimitive.AttachmentDropzone>
                <ComposerPrimitive.Root asChild>
                  <ConversationComposer mode="text" className="aui-composer">
                  <ComposerPrimitive.TriggerPopoverRoot>
                    <ComposerFiles />
                    {tags}
                    <ComposerPrimitive.Input
                      ref={workspace.composerInput}
                      className="aui-input"
                      value={input}
                      onChange={(event) =>
                        workspace.inputChanged(event.target.value)
                      }
                      placeholder="发送消息…"
                      aria-label="任务消息"
                      minRows={2}
                      maxRows={8}
                      submitMode="enter"
                      addAttachmentOnPaste
                      disabled={status !== "ready"}
                    />
                    <ConversationComposerTools left={<>
                        {leftTools}
                        {!hasConversation && agentControl && <div className="aui-agent-control">{agentControl}</div>}
                      </>} right={<>
                        {rightTools}
                        {status === "streaming" ? (
                          <ComposerPrimitive.Cancel
                            className="aui-send" data-conversation-send
                            aria-label="停止回复"
                          >
                            <Square size={16} />
                          </ComposerPrimitive.Cancel>
                        ) : (
                          <ComposerPrimitive.Send
                            className="aui-send" data-conversation-send
                            aria-label="发送"
                            disabled={
                              status !== "ready" ||
                              workspace.references.some((ref) => !ref.available)
                            }
                          >
                            <ArrowUp size={20} />
                          </ComposerPrimitive.Send>
                        )}
                      </>}/>
                  </ComposerPrimitive.TriggerPopoverRoot>
                  </ConversationComposer>
                </ComposerPrimitive.Root>
              </ComposerPrimitive.AttachmentDropzone>
              {!hasConversation && afterComposer}
            </ThreadPrimitive.Root>
        </ConversationLayout>
      </AssistantRuntimeProvider>
    </FileProvider>
  );
}
