"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { ConversationArtifacts, ArtifactItem, ArtifactFileIcon } from "./ConversationArtifacts";
import { fileSize } from "./file-api";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/hero-ui/dropdown-menu";
import { ConversationLayout, ConversationViewport, ConversationMessages, ConversationMessage, ConversationText, ConversationComposer, ConversationComposerTools } from "./ConversationPrimitives";
import { ConversationHeader } from "./ConversationHeader";
import { ReplyActions } from "./ConversationFeedback";
import { UserMessageActions } from "./ConversationMessageActions";
import type { ResourceOptions } from "./ComposerResourceMenu";
import { ChatSkillPicker } from "./ChatSkillPicker";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AlarmClock, ArrowUp, Check, Eye, FileText, PanelRight, Plug, Trash2, X, ArrowLeft, EllipsisVertical } from "lucide-react";
import { ConversationSidebar, useConversationPanel } from "./ConversationSidebar";
import { ExpertPanel, type ExpertData, type ExpertResource, type ExpertScheduleAction } from "./ExpertPanel";
import { ORGANIZE_SKILL_PROMPT, scheduleFromConversation, skillFromConversation } from "./conversation-capability-actions";
import { readSkillPin } from "./conversation-skill-pin";
import { saveLocalSkillImport } from "./skill-import";
import { CONNECTOR_PROMPT_PREFIX } from "./ExpertConnectorPicker";
import { StudioButton } from "./StudioControls";
import workspaceStyles from "./conversation-workspace.module.css";
import {
  demoConnector,
  demoSchedule,
  expertTrainingDemoMeta,
  flattenDemoMessages,
  ingredientRulePatch,
  initialKnowledgeFile,
  type ConfirmWriteAttachment,
  type ConnectorAttachment,
  type DemoAttachment,
  type DemoMessage,
  type KnowledgeFileAttachment,
  type ScheduleDraftAttachment,
} from "./expert-training-demo-data";
import { demoTeamMemory, reviewTeamMemory } from "./team-memory-state";
import { DemoAgentShareDialog } from "./DemoAgentShareDialog";
import { createShareSnapshot, demoCustomSkills, demoMemorySummaries } from "./agent-experience-data";
import type { AgentSkill } from "./agent-experience-data";
import type { AgentProfile } from "./AgentEditor";
import s from "./expert-training-demo.module.css";

// Scripted expert resources are local; its mock ID is not a backend agent.
const demoResourceOptions: ResourceOptions = { skill_ids: [], mcp_ids: [], shop_ids: [], supports_shops: false };

type FileState = KnowledgeFileAttachment & { deleted?: boolean; writtenExtra?: boolean };

export const demoAgentProfile: AgentProfile = {
  id: "expert-tiktok-beauty-demo",
  name: expertTrainingDemoMeta.expertName,
  content: "你是美妆 TikTok 刊登专家，按用户沉淀的刊登规范整理商品资料、核对成分和生成刊登草稿。缺失信息先向用户确认。",
  enabled: true,
  builtin: false,
  config: {
    avatar: "✦",
    _access_scope: "team",
    _team_id: "demo-team",
    description: "负责美妆品类在 TikTok 店铺的商品刊登、规则沉淀与投放协同。",
  },
};

function toKnowledgeResource(file: FileState): ExpertResource {
  return {
    id: file.id,
    name: file.name,
    content: file.summary,
    preview: file.preview,
    config: { description: file.summary },
  };
}

function initialMcps(): ExpertResource[] {
  return [
    {
      id: demoConnector.id,
      name: demoConnector.name,
      content: demoConnector.purpose,
      config: { description: "已绑定 · 待账号授权", needs_setup: true },
    },
  ];
}

function KnowledgeFileCard({
  file,
  onView,
  onDelete,
  viewing,
}: {
  file: FileState;
  onView: () => void;
  onDelete: () => void;
  viewing: boolean;
}) {
  if (file.deleted) return null;
  return (
    <article className={s.fileCard} aria-label={`知识库文件 ${file.name}`}>
      <div className={s.fileGlyph} aria-hidden="true">MD</div>
      <div className={s.fileMeta}>
        <strong>{file.name}</strong>
        <p>{file.summary}</p>
      </div>
      <div className={s.fileActions}>
        <button type="button" onClick={onView} aria-expanded={viewing}>
          <Eye size={14} />
          {viewing ? "收起" : "查看"}
        </button>
        <button type="button" onClick={onDelete}>
          <Trash2 size={14} />
          删除
        </button>
      </div>
      {viewing && <pre className={s.filePreview}>{file.preview}</pre>}
    </article>
  );
}

function ConfirmWriteCard({
  item,
  done,
  onConfirm,
}: {
  item: ConfirmWriteAttachment;
  done: boolean;
  onConfirm: () => void;
}) {
  return (
    <section className={s.confirmCard} aria-label="写入知识库确认">
      <header>
        <FileText size={16} />
        <strong>写入知识库</strong>
        <small role="status">{done ? "已写入" : "待确认"}</small>
      </header>
      <h4>{item.ruleTitle}</h4>
      <p>
        目标文件：<code>{item.targetFile}</code>
      </p>
      <p>{item.ruleBody}</p>
      {!done ? (
        <div className={s.confirmActions}>
          <button type="button" data-primary="true" onClick={onConfirm}>
            <Check size={14} />
            好的，写入
          </button>
        </div>
      ) : (
        <p className={s.toast} role="status">
          已写入 {item.targetFile}
        </p>
      )}
    </section>
  );
}

function ConnectorStatusCard({ item }: { item: ConnectorAttachment }) {
  return (
    <section className={s.connectorCard} data-status={item.status} aria-label="连接器状态">
      <header>
        <Plug size={16} />
        <strong>{item.name}</strong>
        <small role="status">{item.status === "bound" ? "已绑定 · 待账号授权" : "待授权"}</small>
      </header>
      <dl>
        <dt>用途</dt>
        <dd>{item.purpose}</dd>
        <dt>绑定对象</dt>
        <dd>{expertTrainingDemoMeta.expertName}</dd>
        <dt>下一步</dt>
        <dd>在账号侧完成 TikTok for Business 授权后即可投流操作</dd>
      </dl>
    </section>
  );
}

function ScheduleConfirmCard({
  item,
  created,
  onConfirm,
}: {
  item: ScheduleDraftAttachment;
  created: boolean;
  onConfirm: () => void;
}) {
  return (
    <section className={s.scheduleCard} aria-label="定时任务确认">
      <header>
        <AlarmClock size={16} />
        <strong>定时任务</strong>
        <small role="status">{created ? "已创建" : "待确认"}</small>
      </header>
      <h3>{item.name}</h3>
      <p>{item.content}</p>
      <dl>
        <dt>执行规则</dt>
        <dd>
          {item.frequency} · {item.time}
        </dd>
        <dt>首次执行</dt>
        <dd>{item.nextRunLabel}</dd>
        <dt>智能体</dt>
        <dd>{item.agentName}</dd>
        <dt>指定能力与知识</dt>
        <dd>{item.resources.join(" · ")}</dd>
        <dt>结果位置</dt>
        <dd>自动化 → 运行记录</dd>
      </dl>
      {!created ? (
        <div className={s.scheduleFooter}>
          <button type="button" data-primary="true" onClick={onConfirm}>
            <Check size={14} />
            确认创建
          </button>
        </div>
      ) : (
        <p className={s.toast} role="status">
          定时任务已创建（演示态）
        </p>
      )}
    </section>
  );
}

function AttachmentBlock({
  attachment,
  fileState,
  viewingId,
  writeDone,
  scheduleCreated,
  onViewFile,
  onDeleteFile,
  onConfirmWrite,
  onConfirmSchedule,
}: {
  attachment: DemoAttachment;
  fileState: Record<string, FileState>;
  viewingId: string | null;
  writeDone: Record<string, boolean>;
  scheduleCreated: Record<string, boolean>;
  onViewFile: (id: string) => void;
  onDeleteFile: (id: string) => void;
  onConfirmWrite: (id: string) => void;
  onConfirmSchedule: (id: string) => void;
}) {
  if (attachment.type === "knowledgeFile") {
    const file = fileState[attachment.id] ?? attachment;
    return (
      <KnowledgeFileCard
        file={file}
        viewing={viewingId === attachment.id && !file.deleted}
        onView={() => onViewFile(attachment.id)}
        onDelete={() => onDeleteFile(attachment.id)}
      />
    );
  }
  if (attachment.type === "confirmWrite") {
    return (
      <ConfirmWriteCard
        item={attachment}
        done={!!writeDone[attachment.id]}
        onConfirm={() => onConfirmWrite(attachment.id)}
      />
    );
  }
  if (attachment.type === "connector") {
    return <ConnectorStatusCard item={attachment} />;
  }
  if (attachment.type === "scheduleDraft") {
    return (
      <ScheduleConfirmCard
        item={attachment}
        created={!!scheduleCreated[attachment.id]}
        onConfirm={() => onConfirmSchedule(attachment.id)}
      />
    );
  }
  return null;
}

function MessageArticle({
  message,
  messageId,
  index,
  fileState,
  viewingId,
  writeDone,
  scheduleCreated,
  onViewFile,
  onDeleteFile,
  onConfirmWrite,
  onConfirmSchedule,
}: {
  message: DemoMessage;
  messageId: string;
  index: number;
  fileState: Record<string, FileState>;
  viewingId: string | null;
  writeDone: Record<string, boolean>;
  scheduleCreated: Record<string, boolean>;
  onViewFile: (id: string) => void;
  onDeleteFile: (id: string) => void;
  onConfirmWrite: (id: string) => void;
  onConfirmSchedule: (id: string) => void;
}) {
  return (
    <ConversationMessage speaker={message.role} aria-label={message.role === "user" ? "用户输入" : "AI 回复"}
      toolbar={message.role === "user" ? <UserMessageActions text={message.text}/> : <ReplyActions messageId={messageId} text={message.text}/>}>
      {message.role === "user" ? (
        <div>{message.text}</div>
      ) : (
        <ConversationText>
          <Markdown remarkPlugins={[remarkGfm]}>{message.text}</Markdown>
        </ConversationText>
      )}
      {!!message.attachments?.length && (
        <div className={s.attachments}>
          {message.attachments.map((attachment) => (
            <AttachmentBlock
              key={`${index}-${attachment.id}`}
              attachment={attachment}
              fileState={fileState}
              viewingId={viewingId}
              writeDone={writeDone}
              scheduleCreated={scheduleCreated}
              onViewFile={onViewFile}
              onDeleteFile={onDeleteFile}
              onConfirmWrite={onConfirmWrite}
              onConfirmSchedule={onConfirmSchedule}
            />
          ))}
        </div>
      )}
    </ConversationMessage>
  );
}

const initialFileMap = (): Record<string, FileState> => ({
  [initialKnowledgeFile.id]: {
    ...initialKnowledgeFile,
    writtenExtra: true,
    summary:
      "美妆 · TikTok 刊登默认规则，并已追加：成分须经「成分信息库 / INCI 查询」核对后回填，禁止臆造。",
    preview: `${initialKnowledgeFile.preview}
## 成分填写
${ingredientRulePatch.ruleBody}
`,
  },
});

function parseCustomConnectorName(text: string): string {
  const toolMatch = text.match(/工具[：:]\s*(.+)/);
  if (toolMatch?.[1]) return toolMatch[1].split("\n")[0]!.trim();
  const methodMatch = text.match(/连接方式[：:]\s*([\s\S]+)/);
  if (methodMatch?.[1]) {
    const first = methodMatch[1].trim().split("\n")[0]?.trim() ?? "";
    if (first) return first.slice(0, 48);
  }
  return "自定义 MCP";
}

export function ExpertTrainingDemo({
  embedded = false,
  accountId = "guest",
  header,
  token = "",
  agentName = expertTrainingDemoMeta.expertName,
  agentAvatar = "✦",
  modelControl,
  onManageResources,
  sessionId = "expert-training-demo-tiktok-beauty",
  onMessagesChange,
}: {
  embedded?: boolean;
  accountId?:string;
  header?: (fileToggle: ReactNode, onExpert: () => void) => ReactNode;
  token?: string;
  agentName?: string;
  agentAvatar?: string;
  modelControl?: ReactNode;
  onShareAgent?: (agent?: AgentProfile) => void;
  shareBusy?: boolean;
  sessionId?: string;
  onMessagesChange?: (messages: DemoMessage[]) => void;
  onManageResources?: (tab: "skill" | "mcp") => void;
} = {}) {
  const scriptMessages = useMemo(() => flattenDemoMessages(), []);
  const [extraMessages, setExtraMessages] = useState<DemoMessage[]>([]);
  const [fileState, setFileState] = useState<Record<string, FileState>>(initialFileMap);
  const [artifactPreviewId, setArtifactPreviewId] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [writeDone, setWriteDone] = useState<Record<string, boolean>>({ "confirm-ingredient-rule": true });
  const [scheduleCreated, setScheduleCreated] = useState<Record<string, boolean>>({});
  const [panelMcps, setPanelMcps] = useState<ExpertResource[]>(initialMcps);
  const [teamMemory,setTeamMemory]=useState(demoTeamMemory);
  const [panelSchedules, setPanelSchedules] = useState<ExpertResource[]>([]);
  const [sharingAgent,setSharingAgent]=useState(false);
  const [shareSkills,setShareSkills]=useState<AgentSkill[]|null>(null);
  const [input, setInput] = useState("");
  const [skillIds, setSkillIds] = useState<string[]>([]);
  const [pendingAttachments, setPendingAttachments] = useState<string[]>([]);
  const uploadRef = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const panel = useConversationPanel("expert-training-demo");

  const visibleMessages = useMemo(() => [...scriptMessages, ...extraMessages], [scriptMessages, extraMessages]);
  useEffect(() => { onMessagesChange?.(visibleMessages); }, [onMessagesChange, visibleMessages]);

  const panelKnowledge = useMemo(
    () => Object.values(fileState).filter((file) => !file.deleted).map(toKnowledgeResource),
    [fileState],
  );


  const overrideData = useMemo<ExpertData>(() => ({
    agent: {
      ...demoAgentProfile,
      name: agentName || demoAgentProfile.name,
      config: { ...demoAgentProfile.config, avatar: agentAvatar || demoAgentProfile.config.avatar },
    },
    skills: demoCustomSkills.map((skill,index)=>index===0?{...skill,content:panelKnowledge[0]?.preview||skill.content}:skill),
    mcps: panelMcps,
    knowledge: panelKnowledge,
    memories: demoMemorySummaries.map((content,index)=>({id:`demo-memory-${index}`,name:content,content})),
    schedules: panelSchedules,
    team_memory:teamMemory,
  }), [agentAvatar, agentName, panelKnowledge, panelMcps, panelSchedules, teamMemory]);

  useEffect(() => {
    if (embedded) panel.show("expert");
    // 仅首次进入演示时默认打开智能体面板，便于看到联动
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embedded]);

  useEffect(() => {
    const root = scrollRef.current;
    if (!root) return;
    root.scrollTo({ top: root.scrollHeight, behavior: "smooth" });
  }, [visibleMessages.length, viewingId, writeDone, scheduleCreated, panelMcps.length, panelSchedules.length]);

  const onViewFile = (id: string) => {
    setViewingId((cur) => (cur === id ? null : id));
  };

  const onDeleteFile = (id: string) => {
    setFileState((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? initialKnowledgeFile), deleted: true },
    }));
    if (viewingId === id) setViewingId(null);
  };

  const onConfirmWrite = (id: string) => {
    setWriteDone((prev) => ({ ...prev, [id]: true }));
    setFileState((prev) => {
      const base = prev[initialKnowledgeFile.id] ?? { ...initialKnowledgeFile };
      if (base.deleted) return prev;
      return {
        ...prev,
        [initialKnowledgeFile.id]: {
          ...base,
          writtenExtra: true,
          summary:
            "美妆 · TikTok 刊登默认规则，并已追加：成分须经「成分信息库 / INCI 查询」核对后回填，禁止臆造。",
          preview: `${initialKnowledgeFile.preview}
## 成分填写
${ingredientRulePatch.ruleBody}
`,
        },
      };
    });
  };

  const onConfirmSchedule = (id: string) => {
    setScheduleCreated((prev) => ({ ...prev, [id]: true }));
    setPanelSchedules((prev) => {
      if (prev.some((item) => item.id === id || item.id === demoSchedule.id)) return prev;
      return [
        ...prev,
        {
          id: demoSchedule.id,
          name: demoSchedule.name,
          content: demoSchedule.content,
          enabled: true,
          config: { frequency: "daily", time: demoSchedule.time, description: `${demoSchedule.frequency} · ${demoSchedule.time}` },
        },
      ];
    });
  };

  const fillComposer = (prompt: string) => {
    setInput(prompt);
    requestAnimationFrame(() => {
      composerRef.current?.focus();
      const node = composerRef.current;
      if (node) {
        const end = prompt.length;
        node.setSelectionRange(end, end);
      }
    });
  };

  const simulateConnectorReply = (userText: string): { assistant: DemoMessage; mcp: ExpertResource } => {
    const name = parseCustomConnectorName(userText);
    const mcpId = `mcp-custom-${Date.now()}`;
    return {
      assistant: {
        role: "assistant",
        text: `正在按你提供的连接方式接入 **${name}**…

已完成连接（演示态）。

- 连接器：**${name}**
- 状态：**已连接**
- 已挂到右侧「连接器」分组，后续刊登 / 投放对话里可以直接调用。`,
      },
      mcp: {
        id: mcpId,
        name,
        content: "自定义 MCP",
        config: { description: "已连接", needs_setup: false },
      },
    };
  };

  const sendMessage = (raw?: string) => {
    const text = (raw ?? input).trim();
    const pinned=readSkillPin(accountId,sessionId);
    if (!text || sending) return;
    setSending(true);
    setInput("");
    const userMessage: DemoMessage = { role: "user", text: pendingAttachments.length ? `${text}\n\n附件：${pendingAttachments.join("、")}` : text };
    setPendingAttachments([]);
    if (text.startsWith(CONNECTOR_PROMPT_PREFIX)) {
      const { assistant, mcp } = simulateConnectorReply(text);
      setExtraMessages((prev) => [...prev, userMessage, assistant]);
      setPanelMcps((prev) => {
        if (prev.some((item) => item.name === mcp.name)) {
          return prev.map((item) => (item.name === mcp.name ? { ...item, ...mcp, id: item.id } : item));
        }
        return [...prev, mcp];
      });
      panel.show("expert");
    } else if(text.includes('团队记忆')||text.includes('提交管理员审批')){
      const content=demoMemorySummaries[3];
      setTeamMemory(previous=>previous.requests.some(item=>item.content===content&&item.status==='pending')?previous:{...previous,requests:[...previous.requests,{id:`team-memory-${Date.now()}`,content,applicant_id:'me',applicant_name:'我',status:'pending'}]});
      setExtraMessages(previous=>[...previous,userMessage,{role:'assistant',text:`已整理记忆摘要：\n\n${content}\n\n已提交管理员审批，通过后将写入团队记忆。`}]);
      panel.show('expert');
    } else if(text===ORGANIZE_SKILL_PROMPT){
      const skill=skillFromConversation(agentName,visibleMessages.map(message=>({role:message.role,content:message.text})),`skill-conversation-${Date.now()}`);
      try{saveLocalSkillImport(accountId,demoAgentProfile.id,skill);setExtraMessages(previous=>[...previous,userMessage,{role:'assistant',text:`已将对话中的工作方式整理为技能 **${skill.name}**，可在右侧「技能 → 自定义」中查看。`}]);}catch{setExtraMessages(previous=>[...previous,userMessage,{role:'assistant',text:'技能保存失败，请稍后重试。'}]);}
      panel.show('expert');
    } else if (text.includes("定时任务")) {
      const task=scheduleFromConversation(text,`schedule-conversation-${Date.now()}`);
      if(task)setPanelSchedules(previous=>[...previous,task]);
      setExtraMessages(previous=>[...previous,userMessage,{role:'assistant',text:task?`已创建定时任务 **${task.name}**，每天 ${task.config.time} 执行。可在右侧「定时任务」查看。`:'请告诉我任务名称和执行时间，例如：任务名称：统计昨天的店铺经营日报，时间：每天早上8点。'}]);
      panel.show('expert');
    } else {
      setExtraMessages((prev) => [
        ...prev,
        userMessage,
        {
          role: "assistant",
          text: "已收到。演示会话里你可以继续补充规则、纠偏要求，或从右侧「连接器」添加自定义 MCP——提示词会填进下方输入框，发送后我会模拟连接过程。",
        },
      ]);
    }
    if(pinned)setExtraMessages(previous=>{const next=[...previous],last=next.at(-1);if(last?.role==='assistant')next[next.length-1]={...last,text:`本会话优先规则：**${pinned.name}**。\n\n${last.text}`};return next;});
    setSending(false);
  };

  const onComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      sendMessage();
    }
  };

  const onComposerSubmit = (event: FormEvent) => {
    event.preventDefault();
    sendMessage();
  };

  const fileToggle = (
    <StudioButton
      type="button"
      className="iconButton conversationFilesToggle"
      aria-label={panel.open ? "收起侧边栏" : "打开侧边栏"}
      aria-expanded={panel.open}
      onClick={panel.toggle}
    >
      <PanelRight size={18} />
    </StudioButton>
  );

  const expertPanelNode = (
    <ExpertPanel
      token={token}
      accountId={accountId}
      pinDisabled={sending}
      sessionId={sessionId}
      agentId={demoAgentProfile.id}
      name={agentName}
      avatar={agentAvatar}
      overrideData={overrideData}
      onShare={(_,skills)=>{setShareSkills(skills||null);setSharingAgent(true);}}
      onTeamMemoryReview={(requestId,decision,note)=>setTeamMemory(previous=>reviewTeamMemory(previous,requestId,decision,note))}
      onScheduleAction={(item:ExpertResource,action:ExpertScheduleAction)=>{
        if(action==='edit'){setPanelSchedules(previous=>previous.map(task=>task.id===item.id?item:task));return;}
        if(action==='delete'){setPanelSchedules(previous=>previous.filter(task=>task.id!==item.id));setScheduleCreated({});}
        else setPanelSchedules(previous=>previous.map(task=>task.id===item.id?{...task,enabled:action==='enable'}:task));
      }}
      onPrompt={fillComposer}
      onRead={(name) => fillComposer(`请读取《${name}》，结合当前会话给出建议。`)}
    />
  );

  const shareDialog=sharingAgent&&<DemoAgentShareDialog accountId={accountId} snapshot={createShareSnapshot(overrideData.agent,shareSkills||overrideData.skills,overrideData.mcps,demoMemorySummaries)} onClose={()=>setSharingAgent(false)}/>;

  const messageList = (
    <ConversationViewport ref={scrollRef}>
      <ConversationMessages>{shareDialog}
        {visibleMessages.map((message, index) => (
          <MessageArticle
            key={`${message.role}-${index}-${message.text.slice(0, 24)}`}
            index={index}
            message={message}
            messageId={`${sessionId}:training:${index}`}
            fileState={fileState}
            viewingId={viewingId}
            writeDone={writeDone}
            scheduleCreated={scheduleCreated}
            onViewFile={onViewFile}
            onDeleteFile={onDeleteFile}
            onConfirmWrite={onConfirmWrite}
            onConfirmSchedule={onConfirmSchedule}
          />
        ))}
      </ConversationMessages>
    </ConversationViewport>
  );

  const composer = (
    <div className={s.composerDock}>
      <ConversationComposer mode="text" onSubmit={onComposerSubmit} aria-label="会话输入">
        {!!pendingAttachments.length && <div className={s.pendingAttachments}>{pendingAttachments.map((name, index) => <span key={`${name}-${index}`}><FileText size={14}/>{name}<StudioButton aria-label={`移除附件 ${name}`} onClick={() => setPendingAttachments(items => items.filter((_, i) => i !== index))}><X size={12}/></StudioButton></span>)}</div>}
        <textarea ref={composerRef} value={input} onChange={event => setInput(event.target.value)} onKeyDown={onComposerKeyDown} placeholder="发送消息…" aria-label="任务消息" rows={2}/>
        <ConversationComposerTools left={<ChatSkillPicker resourceOptions={demoResourceOptions} token={token} value={skillIds} onChange={setSkillIds} agentId={demoAgentProfile.id} disabled={sending} onUpload={() => uploadRef.current?.click()} onManage={() => onManageResources?.("skill")} onManageMcps={() => onManageResources?.("mcp")}/>}
          right={<>{modelControl}<button type="submit" data-conversation-send aria-label="发送" disabled={!input.trim() || sending}><ArrowUp size={18}/></button></>}/>
        <input hidden ref={uploadRef} type="file" multiple onChange={event => { setPendingAttachments(items => [...items, ...Array.from(event.target.files ?? [], file => file.name)]); event.target.value = ""; }}/>
      </ConversationComposer>
    </div>
  );

  const artifactFile = artifactPreviewId ? fileState[artifactPreviewId] : null;
  const artifacts = artifactFile && !artifactFile.deleted ? <><div className={workspaceStyles.previewBack}><StudioButton className="iconButton" aria-label="返回产物列表" onClick={()=>setArtifactPreviewId(null)}><ArrowLeft size={16}/></StudioButton><span>{artifactFile.name}</span></div><div className={s.artifactPreview}><ConversationText><Markdown remarkPlugins={[remarkGfm]}>{artifactFile.preview}</Markdown></ConversationText></div></> : <ConversationArtifacts items={Object.values(fileState).filter(file=>!file.deleted)} getName={file=>file.name} getKey={file=>file.id} renderItem={file=><ArtifactItem name={file.name} size={fileSize(new TextEncoder().encode(file.preview).length)} icon={<ArtifactFileIcon name={file.name}/>} onOpen={()=>setArtifactPreviewId(file.id)} actions={<DropdownMenu><DropdownMenuTrigger asChild><StudioButton aria-label={`文件操作：${file.name}`}><EllipsisVertical size={17}/></StudioButton></DropdownMenuTrigger><DropdownMenuContent className="xixiDropdownPopup" align="end"><DropdownMenuItem onSelect={()=>setArtifactPreviewId(file.id)}>预览</DropdownMenuItem><DropdownMenuItem onSelect={()=>fillComposer(`请读取《${file.name}》，结合当前会话给出建议。`)}>引用到聊天</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}/>}/>;

  return <ConversationLayout conversationId={`${token}:${sessionId}`}
    className={`${s.page} ${embedded ? s.embedded : s.standalone}`}
    aria-label={expertTrainingDemoMeta.title}
    header={header?.(fileToggle, () => panel.show("expert")) ?? <ConversationHeader title={expertTrainingDemoMeta.title} agentName={agentName} disabled navigation={null} fileToggle={fileToggle} onRename={async () => false} onExpert={() => panel.show("expert")}/>}
    sidebar={<ConversationSidebar onClose={panel.close} open={panel.open} tab={panel.tab} onTab={panel.select} expert={expertPanelNode} count={panelKnowledge.length} artifacts={artifacts}/>}
  >
    {messageList}
    {composer}
  </ConversationLayout>;
}
