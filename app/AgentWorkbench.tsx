"use client";
import { backgroundErrorMessage } from "../lib/console-api";
import { randomId } from '../lib/browser-id';
import sidebarStyles from "./sidebar.module.css";
import { ConversationFeedbackContext, ConversationFeedbackDialog } from "./ConversationFeedback";
import type { FeedbackTarget, FeedbackImage } from "./conversation-feedback-store";
import { Flag } from "lucide-react";
import { TaskModeTabs } from "./TaskModeTabs";
import { AccountMenu } from "./AccountMenu";
import { NotificationInbox } from "./notifications/NotificationInbox";
import authStyles from "./auth-entry.module.css";
import { sessionGroups, useSessionPages } from "./use-session-pages";
import { deleteSessionBatch } from "./session-batch-delete";
import { AgentSessionList } from "./AgentSessionList";
import { groupSessionsByAgent, type SessionAgentGroup } from "./session-agent-groups";
import { TaskSearchDialog } from "./TaskSearchDialog";
import { ProfileSettings, type ProfileUser } from "./ProfileSettings";
import { restoreGuide, emptyGuideProfile, type GuideProfile } from "@/lib/new-user-guide";
import {defaultGuideAgentId} from "@/lib/guide-experiences";
import {guideAgentCatalog} from "./GuideHomeRecommendations";
import { ShopBackendDialog,shopBackendUrl } from "./ShopBackendDialog";
import { readPublicationMessage } from "./product-publication-message";
import StoreEntry, { type StoreTask } from "./store-demo/StoreEntry";
import { mockAuthStorageKey, readMockUser, signInMock, signOutMock } from "@/lib/mock-auth";
import { Hint } from "@/components/hero-ui/tooltip";

import { mergeRunTiming, settleRun, type RunTiming } from "./run-activity";

import { useFeedbackState, useToast } from "@/components/OperationFeedback";

import Image from "next/image";

import {
  AlarmClock,
  DiamondPlus,
  SquareUser,
} from "./lucide-icons";
import { MoreHorizontal, Pin, PinOff, Pencil, Trash2, LibraryBig, ChevronRight, Images, Package, BookOpen, Search, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/hero-ui/dropdown-menu";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CapabilityTab, ConsoleView, StudioConsole, consoleApi, downloadFile } from "./StudioConsole";
import ScheduleConsole,{type IncomingScheduleTemplate} from "./ScheduleConsole";
import ChannelSettings from "./ChannelSettings";
import { AgentPicker } from "./AgentPicker";
import { ExpertPanel } from "./ExpertPanel";
import { ConversationHeader } from "./ConversationHeader";
import { StudioButton, StudioInput, StudioOverlay } from "./StudioControls";
import { CapabilityNav } from "./CapabilityNav";
import { CreativeStudio, type CreativeView } from "./CreativeStudio";
import type { ProductPublicationContext } from "./product-publication";
import { createPublicationSession } from "./product-publication-session";
import type { CreativeJob } from "./commerce-demo-data";
import { serializeCreativePrompt } from "./creative-prompt";
import { creativeSampleJobs } from "./creative-session-seeds";
import { ExpertTrainingDemo, demoAgentProfile } from "./ExpertTrainingDemo";
import { expertTrainingDemoSessionId, expertTrainingDemoSessionSeed } from "./expert-training-demo-data";
import type { AgentProfile } from "./AgentEditor";
import { readSkillPin } from "./conversation-skill-pin";
import { parseAgentImportLink } from "./agent-import-link";
import { ExpertCreateDialog } from "./ExpertCreateDialog";
import { expertWelcome, isLocalExpert, makeLocalExpert, readLocalExperts, saveLocalExpert, type NewExpertDraft } from "./expert-local-store";
import { createShareSnapshot, decodeShareSnapshot, demoCustomSkills, demoMemorySummaries, installedShareKey, sharedAgentWelcome, type AgentShareSnapshot } from "./agent-experience-data";
import { DemoAgentShareDialog } from "./DemoAgentShareDialog";
import { ORGANIZE_SKILL_PROMPT, scheduleFromConversation, skillFromConversation } from "./conversation-capability-actions";
import { saveLocalSkillImport } from "./skill-import";
import { readLocalSkillImports } from "./skill-import";
import { resolveAgentForSharing } from "./agent-share-resolution";
import { AgentShareDialog } from "./AgentShareDialog";
import { AppearanceSettings } from "./AppearanceSettings";
import { AboutSettings } from "./AboutSettings";
import KnowledgeConsole from "./KnowledgeConsole";
import { usePreferences } from "@/components/PreferencesProvider";
import { ChatSkillPicker } from "./ChatSkillPicker";
import { ModelLogo } from "@/components/ModelLogo";
import { modelBrand, modelBrandNames } from "@/lib/model-brand";
import { SelectField, ModelPicker } from "@/components/SelectField";
import type { StudioFile } from "./file-api";
import { prepareStoreTask } from "./store-demo/store-task";
import { AssistantConversation, type ConversationPart } from "./AssistantConversation";

import type { TokenUsage } from "./token-usage";

type NavView = "task" | "settings" | "store" | ConsoleView | CreativeView;
type SettingsTab = "profile" | "models" | "channels" | "appearance" | "memory" | "about";
type AuthMode = "login" | "register";
type Role = "user" | "assistant" | "system";
type SessionStatus = "ready" | "streaming" | "waiting_approval";
type SupportedProvider =
  | "kimi"
  | "deepseek"
  | "doubao"
  | "openai"
  | "anthropic"
  | "qwen"
  | "gemini"
  | "ollama"
  | "openai-compatible";

type Message = {
  activity?: RunTiming | null;
  id: string;
  role: Role;
  content: string;
  status?: SessionStatus;
  files?: StudioFile[];
  resources?: { id: string; kind: string; name: string }[];
  parts?: ConversationPart[];
  createdAt?: string;
  tokenUsage?: TokenUsage | null;
};

type StreamEvent = {
  id: string;
  type: "state" | "memory" | "rag" | "agent" | "tool" | "approval" | "token" | "done";
  title: string;
  detail: string;
  ts: string;
  level?: "info" | "success" | "warning";
};

type Approval = {
  id: string;
  toolName: string;
  reason: string;
  args: Record<string, string>;
};

type Session = {
  id: string;
  title: string;
  subtitle: string;
  createdAt: string;
  updatedAt: string;
  status: SessionStatus;
  messages: Message[];
  events: StreamEvent[];
  pendingApproval?: Approval;
  skillIds?: string[];
  mcpIds?: string[];
  mockShopIds?: string[];
  agentId?: string;
  agentName?: string;
  agentAvatar?: string;
  draftInput?: string;
  guideProfile?: GuideProfile;
  guideTargetShop?: {id:string;name:string;platform:string;site:string;presentationMock?:true};
  archived?: boolean;
  pinned?: boolean;
  customTitle?: boolean;
  persisted?: boolean;
  sourceKind?: string;
  summaryOnly?: boolean;
  demo?: boolean;
  creativeJob?: CreativeJob;
  listingTaskId?: string;
  productPublication?: boolean;
  expertTrainingDemo?: boolean;
  localExpert?: AgentProfile;
  installedShare?:AgentShareSnapshot;
  localSchedules?:import("./ExpertPanel").ExpertResource[];
};

function feedbackTarget(session: Session, model?: string): FeedbackTarget {
  return { sessionId:session.id, title:session.title, agent:session.agentName, model:session.creativeJob?.fields.model ?? model, events:session.events,
    messages:session.creativeJob ? session.creativeJob.messages.map((message,index) => ({ id:`${session.id}:creative:${index}`, role:message.role, content:message.text, createdAt:message.trace?.completedAt ?? session.createdAt, parts:message.trace?.tools, activity:message.trace })) : session.messages };
}

type CurrentUser = ProfileUser;

type ModelSetting = {
  id: string;
  provider: SupportedProvider;
  displayName: string;
  modelName: string;
  endpoint: string;
  isDefault: boolean;
  hasApiKey: boolean;
  apiKeyPreview: string;
  createdAt: string;
  updatedAt: string;
};

type ModelForm = {
  provider: SupportedProvider;
  displayName: string;
  modelName: string;
  endpoint: string;
  apiKey: string;
  makeDefault: boolean;
};

type ServerEvent =
  | { type: "run_activity"; activity: RunTiming }
  | { type: "state" | "memory" | "rag" | "agent" | "tool"; title: string; detail: string; level?: StreamEvent["level"] }
  | { type: "approval_required"; approval: Approval; title: string; detail: string }
  | { type: "token_usage"; usage: TokenUsage | null }
  | { type: "files_updated"; files: StudioFile[] }
  | { type: "message_parts"; parts: ConversationPart[]; content?: string }
  | { type: "token"; text: string }
  | { type: "done"; title: string; detail: string; level?: StreamEvent["level"]; run_status?: RunTiming["status"] };

type AuthResponse =
  | {
      user: CurrentUser;
      token: string;
      detail?: string;
    }
  | {
      detail?: string;
    };

type ModelsResponse =
  | {
      models: ModelSetting[];
      detail?: string;
    }
  | {
      detail?: string;
    };

type ModelTestState = {
  status: "testing" | "success" | "error";
  message: string;
};

type BackendMessage = {
  activity?: RunTiming | null;
  token_usage?: TokenUsage | null;
  id: string;
  role: string;
  content: string;
  created_at?: string;
  files?: StudioFile[];
  resources?: { id: string; kind: string; name: string }[];
  parts?: ConversationPart[];
};

type BackendEvent = {
  event_type: string;
  payload: {
    type?: string;
    title?: string;
    detail?: string;
    level?: StreamEvent["level"];
  };
  created_at?: string;
};

type BackendSession = {
  id: string;
  title: string;
  subtitle: string;
  created_at: string;
  updated_at: string;
  status: SessionStatus;
  messages: BackendMessage[];
  events: BackendEvent[];
  pendingApproval?: Approval;
  skill_ids?: string[];
  agent_id?: string;
  agent_name?: string;
  agent_avatar?: string;
  archived?: boolean;
  pinned?: boolean;
  custom_title?: boolean;
  source_kind?: string;
  summary_only?: boolean;
};

const appendTextPart = (parts: ConversationPart[], text: string): ConversationPart[] => {
  const tail = parts.at(-1);
  return tail?.type === "text" ? [...parts.slice(0, -1), { ...tail, text: tail.text + text }] : [...parts, { type: "text", text }];
};

const storageKey = "agentscope-studio-sessions-v2";
const backendAuthStorageKey = "agentscope-studio-auth-v1";
const authModeStorageKey = "agentscope-studio-auth-mode-v1";
const activeAuthStorageKey = () => localStorage.getItem(authModeStorageKey) === "mock" ? mockAuthStorageKey : backendAuthStorageKey;


const providerOptions: Array<{
  value: SupportedProvider;
  label: string;
  defaultModel: string;
  defaultEndpoint: string;
  endpointPlaceholder?: string;
  apiKeyOptional?: boolean;
  hint: string;
}> = [
  {
    value: "kimi",
    label: "Kimi",
    defaultModel: "moonshot-v1-8k",
    defaultEndpoint: "https://api.moonshot.cn/v1",
    hint: "Moonshot 开放平台 API Key，使用 AgentScope MoonshotChatModel。",
  },
  {
    value: "deepseek",
    label: "DeepSeek",
    defaultModel: "deepseek-flash",
    defaultEndpoint: "https://api.deepseek.com",
    hint: "使用 DeepSeek 官方 API Key，支持 DeepSeek Flash 和 DeepSeek V4 Pro。",
  },
  {
    value: "doubao",
    label: "豆包 / 火山方舟",
    defaultModel: "",
    defaultEndpoint: "https://ark.cn-beijing.volces.com/api/v3",
    endpointPlaceholder: "火山方舟 OpenAI-compatible Endpoint",
    hint: "Model 填写方舟 Endpoint ID，通过 OpenAI-compatible 接口调用。",
  },
  {
    value: "openai",
    label: "OpenAI",
    defaultModel: "gpt-4.1-mini",
    defaultEndpoint: "https://api.openai.com/v1",
    hint: "OpenAI API Key，使用 AgentScope OpenAIChatModel。",
  },
  {
    value: "anthropic",
    label: "Anthropic",
    defaultModel: "claude-sonnet-4-5",
    defaultEndpoint: "",
    endpointPlaceholder: "可留空使用 Anthropic 默认接口",
    hint: "Anthropic API Key，使用 AgentScope AnthropicChatModel。",
  },
  {
    value: "qwen",
    label: "Qwen / DashScope",
    defaultModel: "qwen-plus",
    defaultEndpoint: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    hint: "阿里云百炼 API Key，使用 AgentScope DashScopeChatModel。",
  },
  {
    value: "gemini",
    label: "Google Gemini",
    defaultModel: "gemini-2.5-flash",
    defaultEndpoint: "",
    endpointPlaceholder: "Gemini SDK 使用官方接口，无需填写",
    hint: "Google AI Studio API Key，使用 AgentScope GeminiChatModel。",
  },
  {
    value: "ollama",
    label: "Ollama（本地）",
    defaultModel: "qwen3:8b",
    defaultEndpoint: "http://127.0.0.1:11434",
    apiKeyOptional: true,
    hint: "连接本机 Ollama，API Key 可留空，使用 AgentScope OllamaChatModel。",
  },
  {
    value: "openai-compatible",
    label: "OpenAI-compatible",
    defaultModel: "",
    defaultEndpoint: "",
    endpointPlaceholder: "例如 https://api.siliconflow.cn/v1",
    hint: "适用于 SiliconFlow、OpenRouter、vLLM 等兼容 OpenAI Chat Completions 的服务。",
  },
];

const emptyModelForm = (provider: SupportedProvider = "openai"): ModelForm => {
  const option = providerOptions.find((item) => item.value === provider) ?? providerOptions[0];
  return {
  provider,
  displayName: "",
  modelName: option.defaultModel,
  endpoint: option.defaultEndpoint,
  apiKey: "",
  makeDefault: false,
  };
};

const nowLabel = () =>
  new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());

const timeLabel = (value?: string) => {
  if (!value) return nowLabel();

  const parsed = new Date(value);
  if (Number.isNaN(parsed.valueOf())) return nowLabel();

  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
};

const normalizeRole = (role: string): Role => {
  if (role === "user" || role === "system") return role;
  return "assistant";
};

const normalizeEventType = (type?: string): StreamEvent["type"] => {
  if (
    type === "state" ||
    type === "memory" ||
    type === "rag" ||
    type === "agent" ||
    type === "tool" ||
    type === "approval" ||
    type === "token" ||
    type === "done"
  ) {
    return type;
  }

  return "state";
};

const createId = (prefix: string) => `${prefix}-${randomId()}`;

const readSavedGuideProfile=(accountId:string):GuideProfile=>{
 try{return restoreGuide(JSON.parse(localStorage.getItem(`agent-profile-onboarding-v1:${accountId}`)||"null"),JSON.parse(localStorage.getItem(`moonclaw-workbench-demo-v1:${accountId}`)||"null")).profile;}catch{return emptyGuideProfile();}
};
const guideHomeSession=(profile:GuideProfile):Partial<Session>=>{
 const agent=guideAgentCatalog.find(a=>a.id===defaultGuideAgentId(profile))??guideAgentCatalog[0];
 return {guideProfile:profile,agentId:agent.id,agentName:agent.id==='main'?'MoonClaw 助手':agent.name,agentAvatar:agent.config.avatar??'✦'};
};
const defaultSession = (): Session => ({
  id: createId("task"),
  title: "新任务 · 主 Agent",
  subtitle: "等待连接 AgentScope service",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  status: "ready",
  messages: [],
  events: [],
});

const isSessionDraft = (session: Session) => !session.persisted && !session.messages.some(message => message.role === "user");

const seedSessions = () => {
  return [defaultSession()];
};

const fromBackendSession = (session: BackendSession): Session => {
  const fallback = defaultSession();

  return {
    id: session.id,
    title: session.title || fallback.title,
    subtitle: session.subtitle || "AgentScope · 会话记录",
    createdAt: session.created_at,
    updatedAt: session.updated_at,
    status: session.status || "ready",
    pendingApproval: session.pendingApproval,
    skillIds: [],
    mcpIds: [],
    mockShopIds: [],
    agentId: session.agent_id ?? "main",
    agentName: session.agent_name,
    agentAvatar: session.agent_avatar,
    pinned: session.pinned ?? false,
    archived: session.archived ?? false,
    customTitle: session.custom_title ?? false,
    persisted: true,
    sourceKind: session.source_kind,
    summaryOnly: session.summary_only,
    messages:
      session.messages.length > 0
        ? session.messages.map((message, index) => ({
            id: message.id,
            role: normalizeRole(message.role),
            content: message.content,
            parts: message.parts,
            tokenUsage: message.token_usage,
            activity: message.activity,
            files: message.files,
            resources: message.resources,
            createdAt: message.created_at,
            status: index === session.messages.length - 1 && message.role === "assistant" ? session.status : "ready",
          }))
        : [],
    events:
      session.events.length > 0
        ? session.events.map((event) => ({
            id: createId("event"),
            type: normalizeEventType(event.payload.type ?? event.event_type),
            title: event.payload.title ?? event.event_type,
            detail: event.payload.detail ?? "",
            ts: timeLabel(event.created_at),
            level: event.payload.level,
          }))
        : [],
  };
};

export function AgentWorkbench({initialView="store", mockAuth:initialMockAuth=false, claimShopMocks=false}:{initialView?:"task"|"create"|"assets"|"store"|"products";mockAuth?:boolean;claimShopMocks?:boolean}) {
  const [mockAuth, setMockAuth] = useState(initialMockAuth);
  const [view, setView] = useState<NavView>(initialView);
  const [capabilityTab, setCapabilityTab] = useState<CapabilityTab>("agent");
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("profile");
  // Restore or create sessions after mount so the server and first client render
  // share the same state, without render-time random IDs or timestamps.
  const [sessions, setSessions] = useState<Session[]>([]);
  const [showTaskSearch,setShowTaskSearch]=useState(false);
  const [currentSessionId, setCurrentSessionId] = useState("");
  const [input, setInput] = useState("");
  const homeInitialized=useRef("");
  const [creationRequest,setCreationRequest]=useState<{mode:"image"|"video";id:number}>();
  const [sessionSearch, setSessionSearch] = useState("");
  const [, setSessionMessage] = useFeedbackState("error");
  const { t } = usePreferences();
  const toast = useToast();
  const [mobileNav, setMobileNav] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [serviceStatus, setServiceStatus] = useState("待连接");
  const [sessionAction, setSessionAction] = useState<{ kind: "rename" | "delete"; id: string } | null>(null);
  const [sessionBusyId, setSessionBusyId] = useState("");
  const [renameTitle, setRenameTitle] = useState("");
  const [sessionsHydrated, setSessionsHydrated] = useState(false);
  const [authToken, setAuthToken] = useState("");
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [authUsername, setAuthUsername] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const authPendingRef = useRef(false);
  const [, setAuthMessage] = useFeedbackState("error");
  const [modelSettings, setModelSettings] = useState<ModelSetting[]>([]);
  const [selectedModelId, setSelectedModelId] = useState("");
  const [modelForm, setModelForm] = useState<ModelForm>(() => emptyModelForm());
  const [editingModelId, setEditingModelId] = useState("");
  const [modelTestStates, setModelTestStates] = useState<Record<string, ModelTestState>>({});
  const [, setModelMessage] = useFeedbackState("auto");
  const streamAbortRef = useRef<AbortController | null>(null);
  const activeStreamRef = useRef<{ sessionId: string; requestId: string; controller: AbortController } | null>(null);
  const agentChatBusyRef = useRef(false);
  const accountEpochRef = useRef(0);
  const historyEpochRef = useRef(0);
  const deletedSessionIds = useRef(new Map<number, Set<string>>());
  const wasDeleted = (id: string) => deletedSessionIds.current.get(accountEpochRef.current)?.has(id) ?? false;
  const rememberDeleted = (ids: string[]) => {
    const epoch = accountEpochRef.current;
    const known = deletedSessionIds.current.get(epoch) ?? new Set<string>();
    ids.forEach(id => known.add(id));
    deletedSessionIds.current.set(epoch, known);
  };

  const selectedModel = useMemo(
    () => modelSettings.find((model) => model.id === selectedModelId) ?? modelSettings.find((model) => model.isDefault),
    [modelSettings, selectedModelId],
  );

  const selectedModelLabel = selectedModel
    ? `${selectedModel.displayName || selectedModel.modelName}`
    : currentUser
      ? "未配置模型"
      : "请先登录";

  const selectedProviderOption =
    providerOptions.find((provider) => provider.value === modelForm.provider) ?? providerOptions[0];

  const authorizationHeaders = (token = authToken): Record<string, string> =>
    token
      ? {
          authorization: `Bearer ${token}`,
        }
      : {};

  const hydrateSessions = (incoming: Session[]) => {
    window.queueMicrotask(() => {
      let nextSessions = incoming.filter(session => !wasDeleted(session.id));
      const account = JSON.parse(window.localStorage.getItem(activeAuthStorageKey()) || "null") as { user?: CurrentUser } | null;
      const namespace = `${storageKey}:${account?.user?.id ?? "guest"}`;
      const selected = window.localStorage.getItem(`${namespace}:selected`);
      try {
        const cached = JSON.parse(window.localStorage.getItem(namespace) || "[]") as Session[];
        if (Array.isArray(cached)) nextSessions = [...nextSessions, ...cached.filter(session=>!wasDeleted(session.id)&&(session.creativeJob||session.listingTaskId||session.productPublication||session.expertTrainingDemo||session.localExpert)&&!nextSessions.some(item=>item.id===session.id))];
      } catch { /* Invalid cached history does not prevent loading. */ }
      if (!window.localStorage.getItem(`${namespace}:creative-samples-v2`)) {
        nextSessions = [...nextSessions, ...creativeSampleJobs.filter(job => !nextSessions.some(session => session.id === job.id)).map(job => ({
          ...defaultSession(), id:job.id, title:job.title, createdAt:job.createdAt, updatedAt:job.createdAt, agentName:"创作助手", sourceKind:"creative", demo:true, creativeJob:job,
          messages:job.messages.map((message,index)=>({id:`${job.id}-message-${index}`,role:message.role as Role,content:message.text,createdAt:job.createdAt})),
        }))];
        window.localStorage.setItem(`${namespace}:creative-samples-v2`, "true");
        window.localStorage.setItem(namespace, JSON.stringify(nextSessions.filter(session=>!isSessionDraft(session))));
      }
      if (!window.localStorage.getItem(`${namespace}:creative-video-sample-v1`)) {
        const videoJob = creativeSampleJobs.find(job=>job.id === "creative-santal-video");
        if(videoJob && !nextSessions.some(session=>session.id===videoJob.id)) nextSessions=[...nextSessions,{
          ...defaultSession(),id:videoJob.id,title:videoJob.title,createdAt:videoJob.createdAt,updatedAt:videoJob.createdAt,agentName:"创作助手",sourceKind:"creative",demo:true,creativeJob:videoJob,
          messages:videoJob.messages.map((message,index)=>({id:`${videoJob.id}-message-${index}`,role:message.role as Role,content:message.text,createdAt:videoJob.createdAt})),
        }];
        window.localStorage.setItem(`${namespace}:creative-video-sample-v1`,"true");
        window.localStorage.setItem(namespace,JSON.stringify(nextSessions.filter(session=>!isSessionDraft(session))));
      }
      {
        const seed = expertTrainingDemoSessionSeed;
        if (!wasDeleted(seed.id) && !nextSessions.some(session => session.id === seed.id)) {
          nextSessions = [...nextSessions, {
            ...defaultSession(),
            id: seed.id,
            title: seed.title,
            createdAt: seed.createdAt,
            updatedAt: seed.createdAt,
            agentId: seed.agentId,
            agentName: seed.agentName,
            agentAvatar: seed.agentAvatar,
            sourceKind: "expert-training",
            demo: true,
            expertTrainingDemo: true,
            messages: [{ id: `${seed.id}-seed`, role: "user" as Role, content: seed.seedMessage, createdAt: seed.createdAt }],
          }];
          window.localStorage.setItem(namespace, JSON.stringify(nextSessions.filter(session => !isSessionDraft(session))));
        }
      }
      try {
        const draft = JSON.parse(window.localStorage.getItem(`${namespace}:draft`) || "null") as Session | null;
        if (draft && isSessionDraft(draft) && draft.id === selected && !nextSessions.some(session=>session.id===draft.id)) {
          nextSessions = [draft, ...nextSessions.filter(session=>!isSessionDraft(session))];
          setInput(draft.draftInput ?? "");
        }
      } catch { /* Invalid local draft never prevents loading server history. */ }
      if(initialView==="task"&&homeInitialized.current!==namespace){
        homeInitialized.current=namespace;
        const fresh={...defaultSession(),...guideHomeSession(readSavedGuideProfile(account?.user?.id??"guest")),title:"新对话"};
        nextSessions=[fresh,...nextSessions.filter(s=>!isSessionDraft(s))];setSessions(nextSessions);setCurrentSessionId(fresh.id);setInput("");setSessionsHydrated(true);return;
      }
      setSessions(nextSessions);
      setCurrentSessionId(previous => nextSessions.some(session => session.id === previous) ? previous : selected && nextSessions.some(session=>session.id===selected) ? selected : nextSessions[0]?.id ?? "");
      setSessionsHydrated(true);
    });
  };

  const hydrateLocalSessions = () => {
    const account = JSON.parse(window.localStorage.getItem(activeAuthStorageKey()) || "null") as { user?: CurrentUser } | null;
    const stored = window.localStorage.getItem(`${storageKey}:${account?.user?.id ?? "guest"}`);

    if (stored) {
      try {
        const parsed = JSON.parse(stored) as Session[];
        if (parsed.length > 0) {
          hydrateSessions(parsed);
          return;
        }
      } catch {
        window.localStorage.removeItem(`${storageKey}:${account?.user?.id ?? "guest"}`);
      }
    }

    hydrateSessions(seedSessions());
  };

  const hydrateBackendSessions = async (token = authToken) => {
    const accountEpoch = accountEpochRef.current;
    const historyEpoch = ++historyEpochRef.current;
    hydrateLocalSessions();
    try {
      const responses = await Promise.all(sessionGroups.map(group => fetch(`/api/agent/sessions?group=${group}&limit=10`, { headers: authorizationHeaders(token) })));
      if (responses.some(response => !response.ok)) throw new Error("读取会话失败。");
      const payloads = await Promise.all(responses.map(response => response.json() as Promise<{ sessions: BackendSession[] }>));
      const incoming = payloads.flatMap(payload => payload.sessions).map(fromBackendSession);
      // Restore the selected conversation even when it is outside the first page.
      const account = JSON.parse(window.localStorage.getItem(activeAuthStorageKey()) || "null") as { user?: CurrentUser } | null;
      const selected = window.localStorage.getItem(`${storageKey}:${account?.user?.id ?? "guest"}:selected`);
      try {
        const local = JSON.parse(window.localStorage.getItem(`${storageKey}:${account?.user?.id ?? "guest"}`) || "[]") as Session[];
        incoming.push(...local.filter(session => (session.creativeJob || session.listingTaskId || session.productPublication || session.expertTrainingDemo || session.localExpert) && !incoming.some(item => item.id === session.id)));
      } catch { /* Device-local creative sessions do not block server history. */ }
      if (selected && !incoming.some(session => session.id === selected)) {
        try {
          const result = await consoleApi<{ session: BackendSession }>(token, `sessions/${encodeURIComponent(selected)}`);
          if (result.session) incoming.push(fromBackendSession(result.session));
        } catch { /* A deleted conversation or local draft does not block history. */ }
      }
      if (accountEpoch !== accountEpochRef.current || historyEpoch !== historyEpochRef.current) return;
      if (incoming.length || payloads.every(payload => Array.isArray(payload.sessions))) {
        hydrateSessions(incoming.length ? incoming : seedSessions());
        return;
      }
    } catch {
      // Fall back to device-local sessions when AgentScope service is offline.
    }

    if (accountEpoch === accountEpochRef.current && historyEpoch === historyEpochRef.current) hydrateLocalSessions();
  };

  const loadModelSettings = async (token = authToken) => {
    const accountEpoch = accountEpochRef.current;
    if (!token) {
      setModelSettings([]);
      setSelectedModelId("");
      return;
    }

    const response = await fetch("/api/models", {
      headers: authorizationHeaders(token),
    });
    const payload = (await response.json()) as ModelsResponse;
    if (accountEpoch !== accountEpochRef.current) return;
    if (!response.ok || !("models" in payload)) {
      setModelMessage(backgroundErrorMessage({status:response.status,message:payload.detail??"读取模型设置失败。"}));
      return;
    }

    setModelSettings(payload.models);
    setSelectedModelId(
      payload.models.find((model) => model.isDefault)?.id ?? payload.models[0]?.id ?? "",
    );
  };

  useEffect(() => {
    window.queueMicrotask(() => {
      const restoreMock = localStorage.getItem(authModeStorageKey) === "mock" || initialMockAuth;
      setMockAuth(restoreMock);
      if (restoreMock) {
        localStorage.setItem(authModeStorageKey, "mock");
        setCurrentUser(readMockUser());
        setAuthToken("");
        hydrateLocalSessions();
        return;
      }
      const storedAuth = window.localStorage.getItem(activeAuthStorageKey());
      if (!storedAuth) {
        void hydrateBackendSessions("");
        return;
      }

      try {
        const parsed = JSON.parse(storedAuth) as { token?: string; user?: CurrentUser };
        if (!parsed.token || !parsed.user) {
          window.localStorage.removeItem(activeAuthStorageKey());
          void hydrateBackendSessions("");
          return;
        }

        setAuthToken(parsed.token);
        setCurrentUser(parsed.user);
        void loadModelSettings(parsed.token);
        void hydrateBackendSessions(parsed.token);
      } catch {
        window.localStorage.removeItem(activeAuthStorageKey());
        void hydrateBackendSessions("");
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (sessionsHydrated) {
      window.localStorage.setItem(`${storageKey}:${currentUser?.id ?? "guest"}`, JSON.stringify(sessions.filter(session => !isSessionDraft(session))));
    }
  }, [sessions, currentUser, sessionsHydrated]);
  useEffect(() => {
    if (!sessionsHydrated) return;
    const namespace = `${storageKey}:${currentUser?.id ?? "guest"}`;
    const selected = sessions.find(session=>session.id===currentSessionId);
    if (!selected) return;
    window.localStorage.setItem(`${namespace}:selected`, selected.id);
    if (isSessionDraft(selected)) window.localStorage.setItem(`${namespace}:draft`, JSON.stringify({...selected,draftInput:input}));
    else {
      try { if (JSON.parse(window.localStorage.getItem(`${namespace}:draft`) || "null")?.id===selected.id) window.localStorage.removeItem(`${namespace}:draft`); } catch {}
    }
  }, [sessionsHydrated, currentUser, currentSessionId, sessions, input]);


  useEffect(() => {
    let active = true;
    const check = async () => {
      if (mockAuth) { if (active) setServiceStatus(currentUser ? "离线工作空间" : "待登录"); return; }
      if (!authToken) { if (active) setServiceStatus("待登录"); return; }
      try { await consoleApi(authToken, "health"); if (active) setServiceStatus("服务在线"); }
      catch { if (active) setServiceStatus("服务离线"); }
    };
    void check();
    const interval = window.setInterval(() => void check(), 15000);
    return () => { active = false; window.clearInterval(interval); };
  }, [authToken, mockAuth, currentUser]);

  const { pages: sessionPages, loadMore: loadSessionPage, refresh: refreshSessionPages } = useSessionPages<BackendSession>({
    token: authToken,
    search: "",
    onPage: incoming => setSessions(previous => {
      const updates = new Map(incoming.map(session => [session.id, session]));
      const existing = new Set(previous.map(session => session.id));
      return [...previous.map(session => {
        const item = updates.get(session.id);
        return item ? { ...session, title: item.title, updatedAt: item.updated_at, pinned: item.pinned, archived:item.archived, sourceKind: item.source_kind, ...(session.summaryOnly ? {status:item.status ?? session.status} : {}) } : session;
      }), ...incoming.filter(session => !existing.has(session.id) && !wasDeleted(session.id)).map(fromBackendSession)];
    }),
  });

  const sessionListLoading = sessionGroups.some(group => sessionPages[group].loading);
  const sessionListError = sessionGroups.some(group => sessionPages[group].error);
  const sessionListHasMore = sessionGroups.some(group => sessionPages[group].hasMore);

  const selectedSessionId = currentSessionId || sessions[0]?.id || "";

  const currentSession = useMemo(
    () => sessions.find((session) => session.id === selectedSessionId),
    [sessions, selectedSessionId],
  );
  const hasConversation = !!currentSession?.messages.some(message => message.role === "user");

  useEffect(() => {
    if (!currentSession?.summaryOnly || !authToken) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`/api/console/sessions/${encodeURIComponent(selectedSessionId)}`, {
          headers: { authorization: `Bearer ${authToken}` }, signal: controller.signal,
        });
        if (!response.ok) throw new Error("会话不可用。");
        const payload = await response.json() as { session: BackendSession };
        if (!controller.signal.aborted && payload.session) setSessions(previous => previous.map(session => session.id === selectedSessionId ? { ...fromBackendSession(payload.session), draftInput: session.draftInput } : session));
      } catch (error) {
        if (!controller.signal.aborted) setSessionMessage((error as Error).message);
      }
    })();
    return () => controller.abort();
  }, [authToken, selectedSessionId, currentSession?.summaryOnly, setSessionMessage]);

  useEffect(() => {
    if (view !== "task" || !(selectedSessionId.startsWith("run-") || selectedSessionId.startsWith("channel-")) || !authToken) return;
    let active = true;
    const timer = window.setInterval(() => {
      if (streamAbortRef.current || document.visibilityState !== "visible") return;
      void (async () => {
        try {
          const payload = await consoleApi<{ session: BackendSession }>(authToken, `sessions/${encodeURIComponent(selectedSessionId)}`);
          const found = payload.session;
          if (active && found && !streamAbortRef.current) setSessions(previous => previous.map(session => session.id === found.id ? fromBackendSession(found) : session));
          const result = await consoleApi<{ runs: { session_id: string; status: string }[] }>(authToken, "runs");
          const run = result.runs.find(run => run.session_id === selectedSessionId);
          if (run && !["running", "waiting_approval"].includes(run.status)) window.clearInterval(timer);
        } catch { /* Reconnect on the next tick while the run remains active. */ }
      })();
    }, 2500);
    return () => { active = false; window.clearInterval(timer); };
  }, [view, selectedSessionId, authToken]);

  const filteredSessions = sessions.filter(session => !isSessionDraft(session)&&!session.archived).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||Date.parse(b.updatedAt)-Date.parse(a.updatedAt)||b.id.localeCompare(a.id));
  const {pages:searchPages,loadMore:loadSearchPage,refresh:refreshSearch}=useSessionPages<BackendSession>({token:showTaskSearch?authToken:"",search:sessionSearch,onPage:incoming=>setSessions(previous=>{const known=new Set(previous.map(x=>x.id));return [...previous,...incoming.filter(x=>!known.has(x.id)&&!wasDeleted(x.id)).map(fromBackendSession)];})});
  const searchResults=sessions.filter(session=>!isSessionDraft(session)).filter(x=>x.title.toLowerCase().includes(sessionSearch.trim().toLowerCase()));
  const actionSession = sessions.find(session => session.id === sessionAction?.id);
  const prepareSessionAction = (session: Session, kind: "rename" | "delete") => {
    setSessionMessage(""); setRenameTitle(session.title); setSessionAction({ kind, id: session.id });
  };
  const toggleSessionPin = async (session: Session) => {
    if (sessionBusyId) return;
    const epoch = accountEpochRef.current;
    setSessionBusyId(session.id); setSessionMessage("");
    try {
      if (authToken && !session.demo) await consoleApi(authToken, `sessions/${session.id}`, "PUT", { pinned: !session.pinned, create_if_missing: true });
      if (epoch !== accountEpochRef.current) return;
      updateSession(session.id, item => ({ ...item, pinned: !session.pinned, persisted: (!session.demo && !!authToken) || item.persisted }));
      toast.success(session.pinned ? "会话已取消置顶。" : "会话已置顶。");
    } catch (e) { if (epoch === accountEpochRef.current) setSessionMessage((e as Error).message); }
    finally { setSessionBusyId(""); }
  };
  const openSession = async (id: string) => {
    const epoch = accountEpochRef.current;
    setSessionMessage("");
    try {
      const payload = await consoleApi<{ session: BackendSession }>(authToken, `sessions/${encodeURIComponent(id)}`);
      if (epoch !== accountEpochRef.current) return;
      const found = payload.session;
      if (!found) throw new Error("会话不可用。");
      setSessions(previous => [fromBackendSession(found), ...previous.filter(session => session.id !== id)]);
      setCurrentSessionId(id); setInput(sessions.find(session => session.id === id)?.draftInput ?? ""); setView("task"); setMobileNav(false);
    } catch (e) { setSessionMessage((e as Error).message); }
  };
  const editSession = async (inline?: { target: Session; kind: "rename"; title: string }) => {
    const target = inline?.target ?? actionSession;
    const kind = inline?.kind ?? sessionAction?.kind;
    if (!target || !kind || sessionBusyId) return false;
    const title = (inline?.title ?? renameTitle).trim();
    if (kind === "rename" && (!title || title.length > 100)) { setSessionMessage("标题需为 1–100 个字符。"); return false; }
    const epoch = accountEpochRef.current;
    setSessionBusyId(target.id); setSessionMessage("");
    try {
      if (authToken && !target.demo && (kind === "rename" || target.persisted || target.messages.length)) await consoleApi(authToken, `sessions/${target.id}`, kind === "delete" ? "DELETE" : "PUT", kind === "rename" ? { title, create_if_missing: true } : undefined);
      if (epoch !== accountEpochRef.current) return false;
      if (kind === "rename") updateSession(target.id, session => ({ ...session, title, customTitle: true, persisted: (!target.demo && !!authToken) || session.persisted }));
      else {
        rememberDeleted([target.id]);
        const remaining = sessions.filter(session => session.id !== target.id);
        const next = remaining.length ? remaining : seedSessions();
        setSessions(next);
        if (selectedSessionId === target.id) setCurrentSessionId(next[0].id);
      }
      setSessionAction(null); toast.success(kind === "rename" ? "会话标题已更新。" : "会话已删除。");
      return true;
    } catch (e) { if (epoch === accountEpochRef.current) setSessionMessage((e as Error).message); return false; }
    finally { setSessionBusyId(""); }
  };
  const stopRun = async () => {
    const active = activeStreamRef.current;
    const sessionId = active?.sessionId ?? currentSession?.id;
    active?.controller.abort();
    if (!active) streamAbortRef.current?.abort();
    if (!sessionId) return;
    // Freeze the visible turn immediately, while the authenticated backend stop is acknowledged.
    updateSession(sessionId, session => ({ ...session, status: "ready", pendingApproval: undefined,
      messages: session.messages.map(message => message.status === "streaming" || message.activity?.status === "running" ? {
        ...message, status: "ready", activity: settleRun(message.activity, "cancelled"),
        tokenUsage: message.tokenUsage?.status === "running" ? { ...message.tokenUsage, status: "incomplete" } : message.tokenUsage,
      } : message),
    }));
    if (authToken) {
      try { await consoleApi(authToken, `sessions/${encodeURIComponent(sessionId)}/stop`, "POST", { request_id: active?.requestId }); }
      catch (e) { setSessionMessage((e as Error).message); }
    }
  };

  const updateSession = (sessionId: string, updater: (session: Session) => Session) => {
    setSessions((previous) =>
      previous.map((session) => (session.id === sessionId ? updater(session) : session)),
    );
  };


  const saveCreativeSession = (job: CreativeJob, open: boolean) => {
    const existing = sessions.find(session => session.id === job.id);
    const session: Session = {
      ...(existing ?? defaultSession()), id: job.id,
      title: existing?.title ?? job.prompt.trim().slice(0, 24),
      agentName: "创作助手", sourceKind: "creative", demo: true, creativeJob: job,
      createdAt: job.createdAt, updatedAt: new Date().toISOString(),
      messages: job.messages.map((message, index) => ({ id: `${job.id}-message-${index}`, role: message.role as Role, content: serializeCreativePrompt(message.text,message.promptFields??[]), createdAt: job.createdAt })),
    };
    // Save immediately: creation must survive a refresh before server history finishes loading.
    try {
      const namespace = `${storageKey}:${currentUser?.id ?? "guest"}`;
      const saved = JSON.parse(window.localStorage.getItem(namespace) || "[]") as Session[];
      window.localStorage.setItem(namespace, JSON.stringify([session, ...(Array.isArray(saved) ? saved : []).filter(item => item.id !== session.id)]));
      if (open) window.localStorage.setItem(`${namespace}:selected`, session.id);
    } catch { toast.error("保存会话失败，请检查浏览器存储空间。"); }
    setSessions(previous => [session, ...previous.filter(item => item.id !== job.id && !isSessionDraft(item))]);
    if (open) { setCurrentSessionId(job.id); setView("task"); setInput(""); setSessionSearch(""); setSessionMessage(""); setMobileNav(false); }
  };

  const openProductPublication = (context: ProductPublicationContext) => {
    const session: Session = createPublicationSession(context, createId('publication'), new Date().toISOString());
    // Preserve the user's submitted snapshot even when server history refreshes or is unavailable.
    try {
      const namespace = `${storageKey}:${currentUser?.id ?? 'guest'}`;
      const cached = JSON.parse(window.localStorage.getItem(namespace) || '[]') as Session[];
      window.localStorage.setItem(namespace, JSON.stringify([session, ...(Array.isArray(cached) ? cached : []).filter(item => item.id !== session.id && !isSessionDraft(item))]));
      window.localStorage.setItem(`${namespace}:selected`, session.id);
    } catch { toast.error('保存会话失败，请检查浏览器存储空间。'); }
    setSessions(previous => [session, ...previous.filter(item => !isSessionDraft(item))]);
    setCurrentSessionId(session.id); setInput(''); setView('task'); setMobileNav(false);
    setSessionSearch(''); setSessionMessage('');
  };
  const [newExpertOpen,setNewExpertOpen]=useState(false);
  const openLocalExpertChat=(expert:AgentProfile,firstTask?:string)=>{
    const inherited=sessions.find(session=>session.localExpert?.id===expert.id&&session.installedShare)?.installedShare;
    const now=new Date().toISOString();
    const request=firstTask||`创建智能体：${expert.name}${expert.config.description?`\n能力描述：${expert.config.description}`:''}`;
    const fresh:Session={...defaultSession(),title:firstTask?firstTask.slice(0,24):`认识${expert.name}`,agentId:expert.id,agentName:expert.name,agentAvatar:expert.config.avatar,sourceKind:'custom-expert',demo:true,localExpert:expert,installedShare:inherited,createdAt:now,updatedAt:now,messages:[
      {id:createId('msg'),role:'user',content:request,createdAt:now},
      {id:createId('msg'),role:'assistant',content:firstTask?`收到，我会以 **${expert.name}** 的身份协助你。\n\n我们先从「${firstTask}」开始。你希望最后得到什么结果？如果有参考资料或要求，也可以直接告诉我。`:inherited?sharedAgentWelcome({...inherited,agent:expert}):expertWelcome(expert),createdAt:now}
    ]};
    try{
      const namespace=`${storageKey}:${currentUser?.id??'guest'}`;
      const cached=JSON.parse(localStorage.getItem(namespace)||'[]') as Session[];
      localStorage.setItem(namespace,JSON.stringify([fresh,...(Array.isArray(cached)?cached:[]).filter(item=>item.id!==fresh.id&&!isSessionDraft(item))]));
      localStorage.setItem(`${namespace}:selected`,fresh.id);
    }catch{toast.error('会话暂未保存到本地，请检查浏览器存储空间。');}
    setSessions(previous=>[fresh,...previous.filter(item=>!isSessionDraft(item))]);
    setCurrentSessionId(fresh.id);setInput('');setView('task');setSessionSearch('');setSessionMessage('');setMobileNav(false);
  };
  const createExpertFromConversation=(draft:NewExpertDraft)=>{
    const expert=makeLocalExpert(draft,`local-expert-${randomId()}`);
    saveLocalExpert(currentUser?.id??'guest',expert);
    openLocalExpertChat(expert);setNewExpertOpen(false);
  };
  const startAgentChat = async (agent: AgentProfile, carryDraft = false, initialize = false) => {
    if(isLocalExpert(agent.id)){openLocalExpertChat(agent);return;}
    const epoch = accountEpochRef.current;
    const fresh: Session = { ...defaultSession(), title: `${agent.name} · ${t("新对话")}`, agentId: agent.id, agentName: agent.name, agentAvatar: agent.config.avatar ?? "✦", skillIds: [], mcpIds: [], mockShopIds: [] };
    if (initialize) {
      const result = await consoleApi<{session_id:string}>(authToken, `agents/${encodeURIComponent(agent.id)}/chat`, "POST", {});
      if (epoch !== accountEpochRef.current) return;
      fresh.id = result.session_id;
      fresh.persisted = true;
    }
    setSessions(previous => [fresh, ...previous.filter(session => !isSessionDraft(session)).map(session => session.id === currentSession?.id ? { ...session, draftInput: input } : session)]);
    setCurrentSessionId(fresh.id);
    setInput(carryDraft ? input : "");
    setView("task");
    setMobileNav(false);
    setSessionMessage("");
    if (initialize) setSessionSearch("");
  };
  const selectChatAgent = async (agent: AgentProfile) => {
    if (!currentSession || (currentSession.agentId ?? "main") === agent.id) return;
    if (currentSession.messages.some(message => message.role === "user")) { await startAgentChat(agent, true); return; }
    if (isSessionDraft(currentSession)) {
      updateSession(currentSession.id, session => ({ ...session, agentId: agent.id, agentName: agent.name, agentAvatar: agent.config.avatar ?? "✦", skillIds: [], mcpIds: [], mockShopIds: [],guideTargetShop:undefined }));
      return;
    }
    if (agentChatBusyRef.current) return;
    agentChatBusyRef.current = true;
    const epoch = accountEpochRef.current;
    try {
      await consoleApi(authToken, `sessions/${currentSession.id}/agent`, "PUT", { agent_id: agent.id });
      if (epoch !== accountEpochRef.current) return;
      updateSession(currentSession.id, session => ({ ...session, persisted: true, agentId: agent.id, agentName: agent.name, agentAvatar: agent.config.avatar ?? "✦", skillIds: [], mcpIds: [], mockShopIds: [],guideTargetShop:undefined }));
      setSessionMessage("");
    } catch (e) { if (epoch === accountEpochRef.current) setSessionMessage((e as Error).message); }
    finally { agentChatBusyRef.current = false; }
  };

  const appendEvent = (sessionId: string, event: Omit<StreamEvent, "id" | "ts">) => {
    updateSession(sessionId, (session) => ({
      ...session,
      events: [
        ...session.events,
        {
          ...event,
          id: createId("event"),
          ts: nowLabel(),
        },
      ].slice(-18),
      updatedAt: new Date().toISOString(),
    }));
  };

  const appendAssistantText = (sessionId: string, messageId: string, text: string) => {
    updateSession(sessionId, (session) => ({
      ...session,
      messages: session.messages.map((message) =>
        message.id === messageId
          ? {
              ...message,
              content: `${message.content}${text}`,
              parts: appendTextPart(message.parts ?? [], text),
            }
          : message,
      ),
      updatedAt: new Date().toISOString(),
    }));
  };

  const submitAuth = async (event?: FormEvent<HTMLFormElement>, useMock = false) => {
    event?.preventDefault();
    if (authPendingRef.current) return;
    authPendingRef.current = true;
    setAuthBusy(true);
    setAuthMessage("");

    if (useMock) {
      try {
        const user = signInMock("login", "DemoShop", "demo123");
        localStorage.setItem(authModeStorageKey, "mock");
        setMockAuth(true);
        streamAbortRef.current?.abort();
        accountEpochRef.current++;
        setSessionsHydrated(false);
        setAuthToken("");
        setCurrentUser(user);
        setModelSettings([]);
        setSelectedModelId("");
        setInput("");
        hydrateLocalSessions();
        setShowAuthModal(false);
        setAuthPassword("");
        toast.success(authMode === "login" ? "登录成功。" : "注册成功。");
      } catch (error) { setAuthMessage((error as Error).message); }
      finally { authPendingRef.current = false; setAuthBusy(false); }
      return;
    }

    try {
    const response = await fetch(`/api/auth/${authMode}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        username: authUsername.trim(),
        password: authPassword,
      }),
    });
    const payload = (await response.json()) as AuthResponse;

    if (!response.ok || !("user" in payload)) {
      setAuthMessage(payload.detail ?? "登录失败。");
      return;
    }

    setSessionsHydrated(false);
    setSessions(seedSessions());
    accountEpochRef.current++;
    localStorage.setItem(authModeStorageKey, "real");
    setMockAuth(false);
    setAuthToken(payload.token);
    setCurrentUser(payload.user);
    window.localStorage.setItem(activeAuthStorageKey(), JSON.stringify(payload));
    toast.success(authMode === "login" ? "登录成功。" : "注册成功。");
    setShowAuthModal(false);
    setAuthPassword("");
    setAuthMessage("");
    await loadModelSettings(payload.token);
    await hydrateBackendSessions(payload.token);
    } catch { setAuthMessage("登录服务暂时不可用，请稍后重试，或选择 离线工作空间。"); }
    finally { authPendingRef.current = false; setAuthBusy(false); }
  };

  const updateProfileUser = useCallback((user: ProfileUser) => {
    const saved = JSON.parse(window.localStorage.getItem(activeAuthStorageKey()) || "null") as { token?: string; user?: CurrentUser } | null;
    if (mockAuth) {
      if (readMockUser()?.id === user.id) setCurrentUser(user);
      return;
    }
    if (saved?.token !== authToken || saved.user?.id !== user.id) return;
    setCurrentUser(user);
    window.localStorage.setItem(activeAuthStorageKey(), JSON.stringify({ ...saved, user }));
  }, [authToken, mockAuth]);

  const logout = () => {
    streamAbortRef.current?.abort();
    accountEpochRef.current++;
    setSessionsHydrated(false);
    if (mockAuth) signOutMock();
    else window.localStorage.removeItem(activeAuthStorageKey());
    setAuthToken("");
    setCurrentUser(null);
    setModelSettings([]);
    setSelectedModelId("");
    setView(initialView);
    hydrateLocalSessions();
    toast.success("已退出登录。");
  };

  const saveModelSetting = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    setModelMessage("");

    if (!authToken) {
      setModelMessage("请先登录。");
      setShowAuthModal(true);
      return;
    }

    const response = await fetch("/api/models", {
      method: editingModelId ? "PUT" : "POST",
      headers: {
        "content-type": "application/json",
        ...authorizationHeaders(),
      },
      body: JSON.stringify({ ...modelForm, id: editingModelId || undefined }),
    });
    const payload = (await response.json()) as ModelsResponse;

    if (!response.ok || !("models" in payload)) {
      setModelMessage(payload.detail ?? "保存模型设置失败。");
      return;
    }

    setModelSettings(payload.models);
    setSelectedModelId(
      payload.models.find((model) => model.isDefault)?.id ?? payload.models[0]?.id ?? "",
    );
    setModelForm(emptyModelForm());
    setEditingModelId("");
    setModelMessage(editingModelId ? "模型设置已更新。" : "模型设置已保存。");
  };

  const changeProvider = (provider: SupportedProvider) => {
    setModelForm(emptyModelForm(provider));
    setEditingModelId("");
    setModelMessage("");
  };

  const editModelSetting = (model: ModelSetting) => {
    setEditingModelId(model.id);
    setModelForm({
      provider: model.provider,
      displayName: model.displayName,
      modelName: model.modelName,
      endpoint: model.endpoint,
      apiKey: "",
      makeDefault: model.isDefault,
    });
    setModelMessage("编辑时 API Key 留空会保留原密钥。");
  };

  const cancelModelEdit = () => {
    setEditingModelId("");
    setModelForm(emptyModelForm());
    setModelMessage("");
  };

  const deleteModelSetting = async (model: ModelSetting) => {
    if (!authToken) return;
    if (!window.confirm(`确定删除模型配置「${model.displayName || model.modelName}」吗？`)) return;

    const response = await fetch("/api/models", {
      method: "DELETE",
      headers: {
        "content-type": "application/json",
        ...authorizationHeaders(),
      },
      body: JSON.stringify({ id: model.id }),
    });
    const payload = (await response.json()) as ModelsResponse;
    if (!response.ok || !("models" in payload)) {
      setModelMessage(payload.detail ?? "删除模型设置失败。");
      return;
    }

    setModelSettings(payload.models);
    setSelectedModelId(payload.models.find((item) => item.isDefault)?.id ?? payload.models[0]?.id ?? "");
    setModelTestStates((previous) => {
      const next = { ...previous };
      delete next[model.id];
      return next;
    });
    if (editingModelId === model.id) cancelModelEdit();
    setModelMessage("模型配置已删除。");
  };

  const testModelSetting = async (model: ModelSetting) => {
    toast.loading("正在测试模型连接…", `model-test-${model.id}`);
    setModelTestStates((previous) => ({
      ...previous,
      [model.id]: { status: "testing", message: "正在通过 AgentScope 发起真实请求…" },
    }));

    try {
      const response = await fetch("/api/models/test", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...authorizationHeaders(),
        },
        body: JSON.stringify({ id: model.id }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        latencyMs?: number;
        detail?: string;
      };
      if (response.ok && payload.ok) toast.success(`连接成功 · ${payload.latencyMs ?? 0} ms`, `model-test-${model.id}`);
      else toast.error(payload.detail ?? "连接测试失败。", `model-test-${model.id}`);
      setModelTestStates((previous) => ({
        ...previous,
        [model.id]: response.ok && payload.ok
          ? { status: "success", message: `连接成功 · ${payload.latencyMs ?? 0} ms` }
          : { status: "error", message: payload.detail ?? "连接测试失败。" },
      }));
    } catch {
      toast.error("无法连接 AgentScope service。", `model-test-${model.id}`);
      setModelTestStates((previous) => ({
        ...previous,
        [model.id]: { status: "error", message: "无法连接 AgentScope service。" },
      }));
    }
  };

  const setDefaultModel = async (modelId: string) => {
    setSelectedModelId(modelId);
    if (!authToken || !modelId) return;

    const response = await fetch("/api/models/default", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...authorizationHeaders(),
      },
      body: JSON.stringify({ id: modelId }),
    });
    const payload = (await response.json()) as ModelsResponse;

    if (!response.ok || !("models" in payload)) {
      setModelMessage(payload.detail ?? "设置默认模型失败。");
      return;
    }

    setModelSettings(payload.models);
    setSelectedModelId(modelId);
    setModelMessage("默认模型已更新。");
  };

  const streamAgent = async (
    sessionId: string,
    userText: string,
    assistantMessageId: string,
    approval?: { id: string; approved: boolean },
    fileContext?: { files: StudioFile[]; references: string[]; agentId?:string },
  ) => {
    streamAbortRef.current?.abort();
    const controller = new AbortController();
    const requestId = randomId();
    activeStreamRef.current = { sessionId, requestId, controller };
    // This function is invoked by send/approval handlers, never during render.
    const startedAt = Date.now();
    streamAbortRef.current = controller;

    updateSession(sessionId, (session) => ({
      ...session,
      status: "streaming",
      pendingApproval: undefined,
      messages: session.messages.map((message) =>
        message.id === assistantMessageId ? { ...message, status: "streaming", activity: approval && message.activity ? { ...message.activity, status: "running", sampledAt: startedAt } : { id: assistantMessageId, startedAt, sampledAt: startedAt, elapsedMs: 0, status: "running" }, parts: message.parts?.map(part => part.type === "tool-call" && part.approval && approval ? { ...part, approval: { ...part.approval, approved: approval.approved } } : part) } : message,
      ),
    }));

    let interrupted: "cancelled" | "error" | "incomplete" = "incomplete";
    try {
      const response = await fetch("/api/agent/stream", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          sessionId,
          requestId,
          message: userText,
          authToken,
          modelId: selectedModel?.id,
          approval,
          agentId: approval || sessionId.startsWith("run-") || sessionId.startsWith("channel-") ? undefined : fileContext?.agentId ?? sessions.find(session => session.id === sessionId)?.agentId ?? "main",
          fileIds: approval ? undefined : fileContext?.files.map(file => file.id),
          fileRefIds: approval ? undefined : fileContext?.references,
          skillIds: approval || sessionId.startsWith("run-") || sessionId.startsWith("channel-") ? undefined : sessions.find(session => session.id === sessionId)?.skillIds ?? [],
          mcpIds: approval || sessionId.startsWith("run-") || sessionId.startsWith("channel-") ? undefined : sessions.find(session => session.id === sessionId)?.mcpIds ?? [],
          model: selectedModel
            ? {
                id: selectedModel.id,
                provider: selectedModel.provider,
                name: selectedModel.modelName,
                endpoint: selectedModel.endpoint,
              }
            : undefined,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({})) as { detail?: string };
        throw new Error(payload.detail ?? `请求失败（HTTP ${response.status}）`);
      }
      if (!response.body) {
        throw new Error("No stream body returned.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (controller.signal.aborted || streamAbortRef.current !== controller) break;
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        buffer = buffer.replace(/\r\n/g, "\n");
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        frames.forEach((frame) => {
          if (controller.signal.aborted || streamAbortRef.current !== controller) return;
          const eventLine = frame.split("\n").find((line) => line.startsWith("event:"));
          const dataLine = frame.split("\n").find((line) => line.startsWith("data:"));
          if (!eventLine || !dataLine) return;

          const eventName = eventLine.replace("event:", "").trim();
          const payload = JSON.parse(dataLine.replace("data:", "").trim()) as ServerEvent;

          if (payload.type === "run_activity") {
            updateSession(sessionId, session => ({ ...session, messages: session.messages.map(message => message.id === assistantMessageId ? { ...message, activity: mergeRunTiming(message.activity, payload.activity) } : message) }));
            return;
          }
          if (payload.type === "token_usage") {
            updateSession(sessionId, session => ({ ...session, messages: session.messages.map(message => message.id === assistantMessageId ? { ...message, tokenUsage: payload.usage } : message) }));
            return;
          }
          if (payload.type === "files_updated") {
            updateSession(sessionId, session => ({ ...session, messages: session.messages.map(message => message.id === assistantMessageId ? { ...message, files: payload.files } : message) }));
            return;
          }
          if (payload.type === "message_parts") {
            updateSession(sessionId, session => ({ ...session, messages: session.messages.map(message => message.id === assistantMessageId ? { ...message, parts: payload.parts, content: payload.content ?? message.content } : message) }));
            return;
          }

          if (eventName === "token" && payload.type === "token") {
            appendAssistantText(sessionId, assistantMessageId, payload.text);
            return;
          }

          if (eventName === "approval_required" && payload.type === "approval_required") {
            appendEvent(sessionId, {
              type: "approval",
              title: payload.title,
              detail: payload.detail,
              level: "warning",
            });
            updateSession(sessionId, (session) => ({
              ...session,
              status: "waiting_approval",
              pendingApproval: payload.approval,
              messages: session.messages.map((message) =>
                message.id === assistantMessageId
                  ? { ...message, status: "waiting_approval" }
                  : message,
              ),
            }));
            return;
          }

          if (eventName === "done" && payload.type === "done") {
            if (!approval && payload.level !== "warning") updateSession(sessionId, session => ({ ...session, skillIds: [], mcpIds: [], mockShopIds: [],guideTargetShop:undefined }));
            if (payload.level === "warning") setSessionMessage(payload.detail);
            appendEvent(sessionId, {
              type: "done",
              title: payload.title,
              detail: payload.detail,
              level: payload.level ?? "success",
            });
            updateSession(sessionId, (session) => ({
              ...session,
              status: "ready",
              messages: session.messages.map((message) =>
                message.id === assistantMessageId ? { ...message, status: "ready", activity: payload.run_status && message.activity ? settleRun(message.activity, payload.run_status) : message.activity } : message,
              ),
            }));
            return;
          }

          if ("title" in payload && "detail" in payload) {
            appendEvent(sessionId, {
              type: payload.type as StreamEvent["type"],
              title: payload.title,
              detail: payload.detail,
              level: "level" in payload ? payload.level : undefined,
            });
          }
        });
      }
    } catch (error) {
      if (controller.signal.aborted || (error as Error).name === "AbortError") {
        interrupted = "cancelled";
        updateSession(sessionId, session => ({ ...session, status: streamAbortRef.current === controller ? "ready" : session.status, messages: session.messages.map(message => message.id === assistantMessageId ? { ...message, status: "ready" } : message) }));
        return;
      }
      interrupted = "error";
      setSessionMessage("流式连接中断，已保留当前会话状态，可重新发送或继续。");
      appendEvent(sessionId, {
        type: "state",
        title: "Stream interrupted",
        detail: "流式连接中断，已保留当前会话状态，可重新发送或继续。",
        level: "warning",
      });
      updateSession(sessionId, (session) => ({ ...session, status: "ready" }));
    } finally {
      updateSession(sessionId, session => ({ ...session,
        status: streamAbortRef.current === controller && session.status === "streaming" ? "ready" : session.status,
        messages: session.messages.map(message => message.id === assistantMessageId && (message.status === "streaming" || message.activity?.status === "running") ? { ...message, status: "ready", activity: message.activity?.status === "running" ? settleRun(message.activity, interrupted) : message.activity } : message),
      }));
      updateSession(sessionId, session => ({ ...session, messages: session.messages.map(message => message.id === assistantMessageId && message.tokenUsage?.status === "running" ? { ...message, tokenUsage: { ...message.tokenUsage, status: "incomplete" } } : message) }));
      if (streamAbortRef.current === controller) streamAbortRef.current = null;
      if (activeStreamRef.current?.controller === controller) activeStreamRef.current = null;
    }
  };

  const sendMessage = async (event?: FormEvent<HTMLFormElement>, textOverride?: string, files: StudioFile[] = [], references: string[] = [], sessionOverride?:Session) => {
    event?.preventDefault();
    const targetSession=sessionOverride??currentSession;
    if (!targetSession || (!(textOverride ?? input).trim() && !files.length) || targetSession.status !== "ready") return;
    if (targetSession.demo) {
      const userText = (textOverride ?? input).trim() || "请处理所附文件。";
      setInput("");
      const task=scheduleFromConversation(userText,createId('schedule'));
      let reply=targetSession.localExpert ? `我了解了。${targetSession.installedShare?.memories.length?`我会参考已带入的会话记忆：${targetSession.installedShare.memories.join("；")}。\n\n`:""}我们会围绕 **${targetSession.localExpert.name}** 的职责继续完善：\n\n${userText}\n\n你希望这项工作按什么步骤处理，或者采用什么输出格式？可以直接告诉我。` : "已记录你的补充，可继续完善任务要求。";
      if(task)reply=`已创建定时任务 **${task.name}**，每天 ${task.config.time} 执行。可在右侧「定时任务」查看。`;
      if(userText===ORGANIZE_SKILL_PROMPT){
        const skill=skillFromConversation(targetSession.agentName||'智能体',targetSession.messages,createId('skill'));
        try{saveLocalSkillImport(currentUser?.id??'guest',targetSession.agentId||'main',skill);reply=`已将对话中的工作方式整理为技能 **${skill.name}**，可在右侧「技能 → 自定义」中查看。`;}catch{reply='技能保存失败，请稍后重试。';}
      }
      const pinned=readSkillPin(currentUser?.id??"guest",targetSession.id);
      if(pinned)reply=`本会话优先规则：**${pinned.name}**。\n\n${reply}`;
      updateSession(targetSession.id, session => ({ ...session, updatedAt: new Date().toISOString(),localSchedules:task?[...(session.localSchedules||[]),task]:session.localSchedules,messages: [
        ...session.messages,
        { id: createId("msg"), role: "user", content: userText, files, createdAt: new Date().toISOString() },
        { id: createId("msg"), role: "assistant", content: reply, createdAt: new Date().toISOString() },
      ] }));
      return;
    }
    if (!currentUser) {
      setShowAuthModal(true);
      return;
    }
    if (!selectedModel) {
      setSettingsTab("models");
      setView("settings");
      setModelMessage("先保存一条模型配置，再开始 Agent 对话。");
      return;
    }

    let resources: { id: string; kind: string; name: string }[] = [];
    if (targetSession.skillIds?.length || targetSession.mcpIds?.length) {
      try {
        const options = await consoleApi<Record<string, { id: string; name: string }[]>>(authToken, `chat-resource-options?agent_id=${encodeURIComponent(targetSession.agentId ?? "main")}&session_id=${encodeURIComponent(targetSession.id)}`);
        resources = ([ ["skill_ids", "skill", targetSession.skillIds], ["mcp_ids", "mcp", targetSession.mcpIds] ] as const).flatMap(([key, kind, ids]) => (ids ?? []).map(id => ({ id, kind, name: options[key]?.find(item => item.id === id)?.name ?? t("资源不可用") })));
      } catch { setSessionMessage("资源加载失败，请重试。"); return; }
    }
    if(targetSession.guideTargetShop&&!targetSession.guideTargetShop.presentationMock)resources.push({id:targetSession.guideTargetShop.id,kind:"shop",name:targetSession.guideTargetShop.name});
    const userText = (textOverride ?? input).trim() || "请处理所附文件。";
    const assistantMessageId = createId("msg");
    setInput("");

    updateSession(targetSession.id, (session) => ({
      ...session,
      title: !session.customTitle && session.messages.length <= 1 ? userText.slice(0, 20) : session.title,
      messages: [
        ...session.messages,
        { id: createId("msg"), role: "user", content: userText, files, resources, createdAt: new Date().toISOString() },
        { id: assistantMessageId, role: "assistant", content: "", status: "streaming", createdAt: new Date().toISOString() },
      ],
      updatedAt: new Date().toISOString(),
    }));

    await streamAgent(targetSession.id, userText, assistantMessageId, undefined, { files, references, agentId:targetSession.agentId });
  };

  const sendStoreTask=async(task:StoreTask)=>{
    if(isLocalExpert(task.agent.id)){const expert=readLocalExperts(currentUser?.id??'guest').find(item=>item.id===task.agent.id);if(expert){openLocalExpertChat(expert,task.text);return;}}
    if(!currentUser||!authToken){setShowAuthModal(true);throw new Error("请先登录后发送任务。");}
    if(!selectedModel){setSettingsTab("models");setView("settings");throw new Error("请先配置对话模型。");}
    const epoch=accountEpochRef.current;
    const prepared=await prepareStoreTask(authToken,task);
    if(epoch!==accountEpochRef.current)throw new Error("账号已切换，请重新发送任务。");
    const fresh:Session={...defaultSession(),guideTargetShop:task.targetShop?{id:task.targetShop.id,name:task.targetShop.name,platform:task.agent.name.split(" ")[0],site:task.targetShop.site,presentationMock:true}:undefined,id:prepared.sessionId,persisted:true,agentId:task.agent.id,agentName:task.agent.name,agentAvatar:task.agent.config.avatar??"✦",skillIds:[],mcpIds:[],mockShopIds:[]};
    setSessions(old=>[fresh,...old.filter(session=>!isSessionDraft(session))]);setCurrentSessionId(fresh.id);setView("task");setMobileNav(false);setSessionMessage("");
    await sendMessage(undefined,prepared.message,prepared.files,[],fresh);
  };

  const continueWithApproval = async (approved: boolean) => {
    if (!currentSession?.pendingApproval) return;
    const lastAssistant = [...currentSession.messages]
      .reverse()
      .find((message) => message.role === "assistant");

    if (!lastAssistant) return;

    await streamAgent(
      currentSession.id,
      currentSession.messages.filter((message) => message.role === "user").at(-1)?.content ?? "",
      lastAssistant.id,
      {
        id: currentSession.pendingApproval.id,
        approved,
      },
    );
  };

  const [assetNavOpen, setAssetNavOpen] = useState(true);

  const [feedbackRequest, setFeedbackRequest] = useState<{target:FeedbackTarget;messageId?:string;accountId:string;mode:"dislike"|"report";image?:FeedbackImage}|null>(null);
  const reportFeedback = (target:FeedbackTarget,messageId?:string,mode:"dislike"|"report"="report",image?:FeedbackImage) => setFeedbackRequest({target,messageId,mode,image,accountId:currentUser?.id??"guest"});
  const reportSession = async (session:Session) => {
    const epoch = accountEpochRef.current;
    try {
      const full = session.summaryOnly ? fromBackendSession((await consoleApi<{session:BackendSession}>(authToken, `sessions/${encodeURIComponent(session.id)}`)).session) : session;
      if(epoch !== accountEpochRef.current) return;
      reportFeedback(feedbackTarget(full, selectedModel?.modelName));
    } catch { toast.error("会话记录加载失败，请重试后上报。"); }
  };
  const branchConversation = (messageId:string) => {
    if(!currentSession) return;
    const source=currentSession;
    const messages=feedbackTarget(source).messages;
    const index=messages.findIndex(message=>message.id===messageId);
    if(index<0) return;
    const fresh={...defaultSession(),title:`${source.title} · 分支`, agentId:source.agentId,agentName:source.agentName,agentAvatar:source.agentAvatar, messages:source.messages.slice(0,index+1),demo:true};
    if(source.creativeJob) Object.assign(fresh,{creativeJob:{...source.creativeJob,id:fresh.id,title:fresh.title,messages:source.creativeJob.messages.slice(0,index+1)}});
    setSessions(previous=>[fresh,...previous]); setCurrentSessionId(fresh.id);setInput("");setView("task");setMobileNav(false);
    toast.success("已创建分支对话");
  };

  const [demoSharing,setDemoSharing]=useState<AgentShareSnapshot|null>(null);
  const [groupExpertBusy,setGroupExpertBusy]=useState<{accountId:string;groupId:string}|null>(null);
  const [groupExpertDialog,setGroupExpertDialog]=useState<{accountId:string;agent:AgentProfile;sessionId?:string}|null>(null);
  const groupExpertPending=!!groupExpertBusy&&groupExpertBusy.accountId===currentUser?.id;
  const manageGroupExpert=async(group:SessionAgentGroup<Session>,kind:'share'|'copy',serverAgent?:AgentProfile)=>{
    if(kind==='share'){
      const local=group.sessions.find(session=>session.expertTrainingDemo||session.installedShare||session.localExpert?.config.demo);
      if(local){const imports=readLocalSkillImports(currentUser?.id??'guest',group.agentId||'main');const base=local.installedShare||(local.expertTrainingDemo?createShareSnapshot(demoAgentProfile,demoCustomSkills,[{id:'demo-tiktok',name:'TikTok for Business'}],demoMemorySummaries):createShareSnapshot(local.localExpert!,[],[],[]));setDemoSharing({...base,skills:[...imports,...base.skills.filter(skill=>!imports.some(item=>item.id===skill.id))]});setMobileNav(false);return;}
    }
    if(!authToken||!currentUser){setShowAuthModal(true);return;}
    if(groupExpertPending||sessionBusyId)return;
    const epoch=accountEpochRef.current,accountId=currentUser.id;
    setGroupExpertBusy({accountId,groupId:group.id});
    try{
      let agentId=group.creative?'creative':group.agentId;
      if(group.id.startsWith('legacy:')){
        const result=await consoleApi<{agents:AgentProfile[]}>(authToken,'agents');
        if(epoch!==accountEpochRef.current)return;
        const matches=result.agents.filter(agent=>agent.name===group.name);
        if(matches.length!==1)throw new Error('无法确定该会话对应的智能体，请在能力市场中选择。');
        agentId=matches[0].id;
      }
      const localAgent=group.sessions.find(session=>session.localExpert)?.localExpert ?? (group.sessions.some(session=>session.expertTrainingDemo)?demoAgentProfile:undefined);
      const prepared=(kind==='share'||localAgent)?await resolveAgentForSharing({accountId,agentId,localAgent,serverAgent,request:(path,method,body)=>consoleApi(authToken,path,method,body)}):undefined;
      const result=kind==='share'
        ?{agent:prepared!}
        :await consoleApi<{agent:AgentProfile}>(authToken,`agents/${encodeURIComponent(prepared?.id??agentId)}/clone`,'POST',{});
      if(epoch!==accountEpochRef.current)return;
      if(kind==='copy'){
        await startAgentChat(result.agent,false,true);
        if(epoch===accountEpochRef.current)toast.success('智能体已复制并就绪，开始对话吧。');
      }else{
        setGroupExpertDialog({accountId,agent:result.agent,sessionId:group.sessions.some(session=>session.id===currentSession?.id)?currentSession?.id:undefined});
        setMobileNav(false);
      }
    }catch(cause){if(epoch===accountEpochRef.current)toast.error(cause instanceof Error?cause.message:'操作失败，请重试。');}
    finally{if(epoch===accountEpochRef.current)setGroupExpertBusy(null);}
  };
  const shareSessionAgent=(agent?:AgentProfile)=>{
    if(!currentSession)return;
    const group=groupSessionsByAgent([currentSession])[0];
    if(group)void manageGroupExpert(group,'share',agent);
  };
  const createAgentGroupChat = (group: SessionAgentGroup<Session>) => {
    if (group.creative) {
      setCreationRequest({mode:group.sessions[0].creativeJob?.mode === "video" ? "video" : "image",id:Date.now()});
      setView("create"); setMobileNav(false);
      return;
    }
    const template = group.sessions[0];
    if(template.localExpert){openLocalExpertChat(template.localExpert);return;}
    const fresh: Session = {...defaultSession(),title:`${group.name} · ${t("新对话")}`,agentId:group.agentId,agentName:group.name,agentAvatar:template.agentAvatar,skillIds:[],mcpIds:[],mockShopIds:[]};
    setSessions(previous => [fresh,...previous.filter(session => !isSessionDraft(session)).map(session => session.id === currentSession?.id ? {...session,draftInput:input} : session)]);
    setCurrentSessionId(fresh.id); setInput(""); setView("task"); setMobileNav(false); setSessionMessage("");
  };
  const deleteAgentSessions = async (targets: Session[]) => {
    if (sessionBusyId) throw new Error("请等待当前会话操作完成。");
    const epoch = accountEpochRef.current;
    setSessionBusyId("batch-delete");
    try {
      const { deleted, failed } = await deleteSessionBatch({
        sessions:targets,
        assertScope:() => { if (epoch !== accountEpochRef.current) throw new Error("账号已切换，请重新打开会话列表。"); },
        deleteOne:async session => {
          const latest = sessions.find(item => item.id === session.id);
          if (!latest || latest.status !== "ready") throw new Error("会话正在运行或已不可用。");
          if (authToken && !latest.demo && (latest.persisted || latest.messages.length)) await consoleApi(authToken,`sessions/${encodeURIComponent(latest.id)}`,"DELETE");
        },
        onDeleted:removed => {
          rememberDeleted(removed);
          setSessions(previous => previous.filter(session => !removed.includes(session.id)));
        },
      });
      if (deleted.includes(selectedSessionId)) { setCurrentSessionId(""); setInput(""); setView("store"); }
      if (deleted.length) toast.success(`已删除 ${deleted.length} 条会话。`);
      return failed;
    } finally { setSessionBusyId(""); }
  };

  const [incomingScheduleEdit,setIncomingScheduleEdit]=useState<{key:number;id:string}>();
  const [incomingTemplate,setIncomingTemplate]=useState<{id:number;draft:IncomingScheduleTemplate}>();
  const installAgentSnapshot=useCallback((snapshot:AgentShareSnapshot)=>{
        const now=new Date().toISOString();
        const agent:AgentProfile={...snapshot.agent,id:`local-expert-${randomId()}`,builtin:false,config:{...snapshot.agent.config,demo:true}};
        const installedSnapshot=snapshot.platform?{...snapshot,agent:{...snapshot.agent,name:'个人技能助手',config:{...snapshot.agent.config,description:'使用你安装的个人技能，帮你处理工作。'}}}:snapshot;
        if(snapshot.platform){agent.name=installedSnapshot.agent.name;agent.config.description=installedSnapshot.agent.config.description;}
        const welcome=sharedAgentWelcome(installedSnapshot);
        const prompts=snapshot.skills.length?snapshot.skills.slice(0,3).map(skill=>({prompt:skill.name.includes("刊登规范")?"帮我生成一份美妆商品刊登草稿":skill.name.includes("检查清单")?"帮我检查新品刊登资料":`帮我使用「${skill.name}」处理一个任务`})):[{prompt:'帮我整理商品资料'},{prompt:'分析我的店铺经营情况'}];
        const fresh:Session={...defaultSession(),demo:true,localExpert:agent,installedShare:snapshot,agentId:agent.id,agentName:agent.name,agentAvatar:agent.config.avatar,title:`认识${agent.name}`,sourceKind:'custom-expert',createdAt:now,updatedAt:now,messages:[{id:createId('msg'),role:'user',content:snapshot.platform?'安装分享的个人技能，开始新对话。':'安装这个智能体，开始新对话。',createdAt:now},{id:createId('msg'),role:'assistant',content:welcome,createdAt:now,parts:[{type:'text',text:welcome},{type:'data',name:'suggest_prompts',data:prompts}]}]};
        const namespace=`${storageKey}:${currentUser?.id??'guest'}`;
        const cached=JSON.parse(localStorage.getItem(namespace)||'[]') as Session[];
        localStorage.setItem(namespace,JSON.stringify([fresh,...(Array.isArray(cached)?cached:[]).filter(item=>!isSessionDraft(item))]));localStorage.setItem(`${namespace}:selected`,fresh.id);
        saveLocalExpert(currentUser?.id??'guest',agent);
        setSessions(previous=>[fresh,...previous.filter(item=>!isSessionDraft(item))]);setCurrentSessionId(fresh.id);setView('task');setInput('');setMobileNav(false);
  },[currentUser?.id]);
  const installHandled=useRef(false);
  useEffect(()=>{
    if(!sessionsHydrated||installHandled.current||new URLSearchParams(window.location.search).get('demo')!=='agent-installed')return;
    installHandled.current=true;
    queueMicrotask(()=>{
      try{
        const encoded=sessionStorage.getItem(installedShareKey);
        if(!encoded)throw new Error('未找到安装内容，请重新打开分享链接。');
        installAgentSnapshot(decodeShareSnapshot(encoded));
        sessionStorage.removeItem(installedShareKey);window.history.replaceState({},'',window.location.pathname);
      }catch(cause){toast.error(cause instanceof Error?cause.message:'安装失败，请重试。');}
    });
  },[sessionsHydrated,currentUser?.id,toast,installAgentSnapshot]);
  const importExpertFromLink=async(link:string)=>{
    const parsed=parseAgentImportLink(link),epoch=accountEpochRef.current;
    if(parsed.kind==='snapshot'){
      installAgentSnapshot(decodeShareSnapshot(parsed.encoded));
      setNewExpertOpen(false);return;
    }
    if(!authToken)throw new Error('请先登录后导入智能体。');
    let agent:AgentProfile|undefined;
    if(parsed.kind==='request'){
      const result=await consoleApi<{status:string;agent?:AgentProfile}>(authToken,`agent-shares/${encodeURIComponent(parsed.id)}`);
      if(result.status!=='approved')throw new Error(result.status==='rejected'?'该分享未通过审核。':'该分享正在审核，通过后可导入。');
      agent=result.agent;
    }else{
      const result=await consoleApi<{agents:AgentProfile[]}>(authToken,'agents');
      agent=result.agents.find(item=>parsed.kind==='release'?item.config._team_agent_id===parsed.id:item.builtin&&item.id===parsed.id);
    }
    if(epoch!==accountEpochRef.current)return;
    if(!agent)throw new Error('该智能体不可访问，请检查链接和共享范围。');
    await startAgentChat(agent,false,true);setNewExpertOpen(false);
  };
  const linkedAgentHandled=useRef('');
  const demoSessionHandled=useRef('');
  useEffect(()=>{
    if(!sessionsHydrated)return;
    const params=new URLSearchParams(window.location.search);
    const wantsDemo=params.get('demo')==='expert-training'||params.get('session')===expertTrainingDemoSessionId;
    if(!wantsDemo||demoSessionHandled.current===expertTrainingDemoSessionId)return;
    if(!sessions.some(session=>session.id===expertTrainingDemoSessionId&&!wasDeleted(session.id)))return;
    demoSessionHandled.current=expertTrainingDemoSessionId;
    queueMicrotask(()=>{setCurrentSessionId(expertTrainingDemoSessionId);setInput('');setView('task');setMobileNav(false);});
    params.delete('demo');
    params.delete('session');
    const next=params.toString();
    window.history.replaceState({},'',next?`${window.location.pathname}?${next}`:window.location.pathname);
  },[sessionsHydrated,sessions]);
  useEffect(()=>{
    if(!authToken||!sessionsHydrated)return;
    const params=new URLSearchParams(window.location.search);
    const release=params.get('agent-release'),request=params.get('agent-share'),platform=params.get('platform-agent');
    const identity=release||request||platform;
    const key=`${currentUser?.id}:${release?'release':request?'request':'platform'}:${identity}`;
    if(!identity||linkedAgentHandled.current===key)return;
    const controller=new AbortController();
    const openShared=async()=>{
      let agent:AgentProfile|undefined;
      if(request){
        const result=await consoleApi<{status:string;agent?:AgentProfile}>(authToken,`agent-shares/${encodeURIComponent(request)}`,'GET',undefined,controller.signal);
        if(controller.signal.aborted)return;
        if(result.status!=='approved'){
          linkedAgentHandled.current=key;
          if(result.status==='rejected')toast.error('此智能体的共享申请未通过审核。');
          else toast.info('此智能体正在等待审核，Owner 或管理员通过后可使用此链接。');
          return;
        }
        agent=result.agent;
      }else if(platform==='creative'){
        linkedAgentHandled.current=key;setCreationRequest({mode:'image',id:Date.now()});setView('create');return;
      }else{
        const result=await consoleApi<{agents:AgentProfile[]}>(authToken,'agents','GET',undefined,controller.signal);
        agent=result.agents.find(item=>release?item.config._team_agent_id===release:item.id===platform&&item.builtin);
      }
      if(controller.signal.aborted)return;
      linkedAgentHandled.current=key;
      if(!agent){toast.error('此智能体不可访问，请确认企业成员权限。');return;}
      const fresh={...defaultSession(),agentId:agent.id,agentName:agent.name,agentAvatar:agent.config.avatar,title:`${agent.name} · 新对话`};
      setSessions(previous=>[fresh,...previous.filter(session=>!isSessionDraft(session))]);
      setCurrentSessionId(fresh.id);setInput('');setView('task');
    };
    void openShared().catch(cause=>{if(!controller.signal.aborted)toast.error(cause.message);});
    return()=>controller.abort();
  },[authToken,sessionsHydrated,currentUser?.id,toast]);
  const copyConversation=async()=>{if(!currentSession)return;try{await navigator.clipboard.writeText(currentSession.messages.filter(m=>m.role==='user'||m.role==='assistant').map(m=>`## ${m.role==='user'?'你':currentSession.agentName||'助手'}\n\n${m.content}`).join('\n\n'));toast.success('会话内容已复制。');}catch{toast.error('复制失败，请检查剪贴板权限。');}};
  const archiveConversation=async()=>{if(!currentSession)return;const epoch=accountEpochRef.current;setSessionBusyId(currentSession.id);try{if(authToken&&!currentSession.demo)await consoleApi(authToken,`sessions/${encodeURIComponent(currentSession.id)}`,'PUT',{archived:!currentSession.archived,create_if_missing:true});if(epoch!==accountEpochRef.current)return;updateSession(currentSession.id,item=>({...item,archived:!item.archived}));toast.success(currentSession.archived?'会话已恢复。':'会话已归档，可通过搜索找到并恢复。');if(!currentSession.archived)setView('store');}catch(e){toast.error((e as Error).message);}finally{setSessionBusyId('');}};
  const [shopDialog,setShopDialog]=useState(false);
  const openShopBackend=()=>{
    if(!currentSession)return;
    const fromPublication=currentSession.messages.map(m=>readPublicationMessage(m.content)).find(Boolean)?.shop;
    const platform=currentSession.guideTargetShop?.platform||fromPublication?.platform;
    const url=platform&&shopBackendUrl(platform);
    if(url)window.open(url,'_blank','noopener,noreferrer');
    else setShopDialog(true);
  };
  const conversationModelControl = <label className="modelSelect">
                      <ModelPicker
                        value={selectedModel?.id ?? ""}
                        onValueChange={value => void setDefaultModel(value)}
                        disabled={!currentUser || modelSettings.length === 0 || currentSession?.status !== "ready"}
                        aria-label={t("选择默认模型")}
                        placeholder={selectedModel ? selectedModelLabel : t(selectedModelLabel)}
                        models={modelSettings.map(model => ({ id: model.id, name: model.displayName || model.modelName, provider: model.provider, modelName: model.modelName, isDefault: model.isDefault, description: t(`${model.modelName}${model.isDefault ? t(" · 默认模型") : ""}`), keywords: [model.modelName, model.provider] }))}
                      />
                    </label>;
  const headerActions={onCopy:()=>void copyConversation(),onBranch:()=>{const message=currentSession&&feedbackTarget(currentSession).messages.findLast(m=>m.role==='assistant'&&currentSession.messages.find(item=>item.id===m.id)?.status!=='streaming');if(message)branchConversation(message.id);else toast.info('完成一轮对话后可创建分支。');},onArchive:()=>void archiveConversation(),onDelete:()=>{if(currentSession)prepareSessionAction(currentSession,'delete');},onShop:openShopBackend,archived:currentSession?.archived};
  const expertPanel=currentSession&&!currentSession.expertTrainingDemo&&<ExpertPanel pinDisabled={currentSession.status!=="ready"} accountId={currentUser?.id??"guest"} sessionId={currentSession.id} refreshKey={`${currentSession.messages.length}:${currentSession.status}`} onEditSchedule={id=>{setIncomingScheduleEdit({key:Date.now(),id});setView("schedule");}} onScheduleAction={currentSession.localExpert?(item,action)=>setSessions(previous=>previous.map(session=>session.agentId===currentSession.agentId?{...session,localSchedules:action==='delete'?(session.localSchedules||[]).filter(task=>task.id!==item.id):(session.localSchedules||[]).map(task=>task.id===item.id?action==='edit'?item:{...task,enabled:action==='enable'}:task)}:session)):undefined} onShare={shareSessionAgent} shareBusy={groupExpertPending} key={currentSession.id} token={currentSession.localExpert?"":authToken} overrideData={currentSession.localExpert?{agent:currentSession.localExpert,knowledge:[],skills:currentSession.installedShare?.skills||[],mcps:(currentSession.installedShare?.tools||[]).map(tool=>({...tool,enabled:false,config:{needs_setup:true}})),schedules:sessions.filter(session=>session.agentId===currentSession.agentId).flatMap(session=>session.localSchedules||[]),memories:(currentSession.installedShare?.memories||[]).map((content,index)=>({id:`shared-memory-${index}`,name:content,content}))}:undefined} agentId={currentSession.creativeJob?'creative':currentSession.agentId??'main'} name={currentSession.creativeJob?'创作助手':currentSession.agentName??'MoonClaw 助手'} avatar={currentSession.agentAvatar} onPrompt={prompt=>{setInput(prompt);requestAnimationFrame(()=>document.querySelector<HTMLTextAreaElement>('textarea[aria-label="任务消息"]')?.focus());}} onRead={name=>setInput(`请读取《${name}》，结合当前会话给出建议。`)}/>;

  const draftAgentControl = currentSession && !hasConversation && <AgentPicker key={`${currentSession.id}:${currentUser?.id}`} token={authToken} id={currentSession.agentId ?? "main"} name={(currentSession.agentId ?? "main") === "main" ? "MoonClaw 助手" : currentSession.agentName} avatar={currentSession.agentAvatar} disabled={currentSession.status !== "ready" || currentSession.id.startsWith("run-") || currentSession.id.startsWith("channel-")} hasHistory={currentSession.messages.some(message => message.role === "user")} onSelect={selectChatAgent} accountId={currentUser?.id??"guest"} onCreateExpert={()=>setNewExpertOpen(true)} onManage={() => { setCapabilityTab("agent"); setView("plugins"); }} />;

  return (
    <ConversationFeedbackContext.Provider value={{target:currentSession ? feedbackTarget(currentSession,selectedModel?.modelName) : null,accountId:currentUser?.id??"guest",report:reportFeedback,branch:branchConversation}}>
    <main className={`shell figmaShell creativeShell ${mobileNav ? "navOpen" : ""}`}>
      {mobileNav && <StudioButton className="navBackdrop" aria-label={t("关闭导航")} onClick={() => setMobileNav(false)} />}
      <aside id="workspace-sidebar" className={`sidebar figmaSidebar ${sidebarStyles.sidebar}`} data-collapsed={sidebarCollapsed} aria-label={t("XIXI Agent Studio 导航")}>
        <div className="brand"><div className="brandMark"><Image src="/xixi-agent-logo.png" alt="XIXI Agent Studio Logo" width={36} height={36} loading="eager" unoptimized /></div><div><h1>XIXI <span>创作空间</span></h1></div><StudioButton className={sidebarStyles.toggle} aria-label={t("收起侧栏")} title={t("收起侧栏")} aria-expanded={!sidebarCollapsed} aria-controls="workspace-sidebar" onClick={() => setSidebarCollapsed(true)}><PanelLeftClose size={17}/></StudioButton><StudioButton className={sidebarStyles.restore} aria-label={t("展开侧栏")} title={t("展开侧栏")} aria-expanded={!sidebarCollapsed} aria-controls="workspace-sidebar" onClick={() => setSidebarCollapsed(false)}><Image src="/xixi-agent-logo.png" alt="" width={30} height={30} loading="eager" unoptimized/><PanelLeftOpen size={21}/></StudioButton></div>

        <p className="navGroupLabel">{t("工作空间")}</p>

        <nav className="primaryNav">
          <StudioButton aria-label={t("新建任务")} title={t("新建任务")} className={`navItem${view === "store" || view === "create" ? " active" : ""}`} aria-current={view === "store" || view === "create" ? "page" : undefined} onClick={() => { setView("store"); setMobileNav(false); }}><span className="navIcon"><DiamondPlus size={18}/></span><span>{t("新建任务")}</span></StudioButton>
          <CapabilityNav active={view === "plugins" || view === "explore"} value={view === "explore" ? "explore" : capabilityTab} onNavigate={tab => { if (tab === "explore") setView("explore"); else { if (tab) setCapabilityTab(tab); setView("plugins"); } setMobileNav(false); }}/>
          <StudioButton aria-label={t("自动化")} title={t("自动化")} className={`navItem${view === "schedule" ? " active" : ""}`} aria-current={view === "schedule" ? "page" : undefined} onClick={() => { setView("schedule"); setMobileNav(false); }}><span className="navIcon"><AlarmClock size={18}/></span><span>{t("自动化")}</span></StudioButton>
          <StudioButton className={`navItem${["assets", "products", "knowledge"].includes(view) ? " agentNavCurrent" : ""}`} aria-label="资产" title="资产" aria-expanded={assetNavOpen} aria-controls="asset-secondary-nav" onClick={() => setAssetNavOpen(open => !open)}><span className="navIcon"><LibraryBig size={18}/></span><span>资产</span><ChevronRight size={14} style={{ marginLeft: "auto", transform: assetNavOpen ? "rotate(90deg)" : undefined }}/></StudioButton>
          <div id="asset-secondary-nav" className="agentSecondaryNav" hidden={!assetNavOpen}>
            {([{key: "assets", label: "素材库", icon: Images}, {key: "products", label: "采集箱", icon: Package}, {key: "knowledge", label: "知识库", icon: BookOpen}] as const).map(({key, label, icon: Icon}) => <StudioButton key={key} aria-label={t(label)} title={t(label)} className={`navItem${view === key ? " active" : ""}`} aria-current={view === key ? "page" : undefined} onClick={() => { setView(key); setMobileNav(false); }}><span className="navIcon"><Icon size={16}/></span><span>{label}</span></StudioButton>)}
          </div>
        </nav>

        <StudioButton className={sidebarStyles.railSearch} aria-label={t("搜索任务")} title={t("搜索任务")} onClick={() => { setSessionSearch(""); setShowTaskSearch(true); }}><Search size={18}/></StudioButton>
        <section className="sessionPane"><div className="paneTitle"><span>{t("任务")}</span><StudioButton aria-label={t("搜索任务")} onClick={()=>{setSessionSearch("");setShowTaskSearch(true);}}><Search size={16}/></StudioButton></div>

          <div className="sessionList">
            <AgentSessionList key={currentUser?.id ?? "guest"} accountId={currentUser?.id ?? "guest"} sessions={filteredSessions} busy={!!sessionBusyId||groupExpertPending} onCreate={createAgentGroupChat} onShare={group=>void manageGroupExpert(group,'share')} onCopy={group=>void manageGroupExpert(group,'copy')} onDelete={deleteAgentSessions} renderSession={session => <div key={session.id} className={`sessionItem ${session.id === selectedSessionId && view === "task" ? "selected" : ""}`}>
            <Hint content={session.title}><StudioButton className="sessionOpen"  onClick={() => { if (currentSession) updateSession(currentSession.id, item => ({ ...item, draftInput: input })); if (session.summaryOnly) { void openSession(session.id); } else { setCurrentSessionId(session.id); setInput(session.draftInput ?? ""); setView("task"); setMobileNav(false); } }}>{session.pinned ? <Pin size={12} className="sessionPin" aria-label={t("已置顶")} /> : <span className="sessionDot" />}<strong>{session.title}</strong>{session.status !== "ready" && <em>{session.status === "waiting_approval" ? t("待确认") : t("运行中")}</em>}</StudioButton></Hint>
            <DropdownMenu><DropdownMenuTrigger asChild><StudioButton type="button" className="sessionMenuTrigger" aria-label={`${t("管理会话")}：${session.title}`} disabled={sessionBusyId === session.id}><MoreHorizontal size={16} /></StudioButton></DropdownMenuTrigger><DropdownMenuContent data-ui-popup="menu" className="xixiDropdownPopup" align="start" side="right" sideOffset={8}>
              <DropdownMenuItem onSelect={() => void toggleSessionPin(session)} disabled={!!sessionBusyId}>{session.pinned ? <PinOff /> : <Pin />}{t(session.pinned ? "取消置顶" : "置顶会话")}</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => prepareSessionAction(session, "rename")} disabled={session.status !== "ready" || !!sessionBusyId}><Pencil />{t("重命名会话")}</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void reportSession(session)}><Flag />{t("问题反馈")}</DropdownMenuItem>
              <DropdownMenuItem className="sessionDeleteItem" onSelect={() => prepareSessionAction(session, "delete")} disabled={session.status !== "ready" || !!sessionBusyId}><Trash2 />{t("删除会话")}</DropdownMenuItem>
            </DropdownMenuContent></DropdownMenu>
          </div>} />
            {(sessionListLoading || sessionListError || sessionListHasMore) && <StudioButton type="button" className="sessionLoadMore" disabled={sessionListLoading || !!sessionBusyId} onClick={() => {
              if (sessionListError) refreshSessionPages();
              else void Promise.all(sessionGroups.filter(group => sessionPages[group].hasMore).map(group => loadSessionPage(group, sessionPages[group].limit)));
            }}>{t(sessionListLoading ? "加载中…" : sessionListError ? "重新加载" : "加载更多会话")}</StudioButton>}
          </div>
        </section>


        <div className={sidebarStyles.profileFooter}>
        {currentUser ? <AccountMenu key={currentUser.id} userId={currentUser.id} onOverview={() => { setView("overview"); setMobileNav(false); }} onSettings={() => { setSettingsTab("profile"); setView("settings"); setMobileNav(false); }}>
          <StudioButton className={view === "settings" ? "profile active" : "profile"} aria-label={`${currentUser.username}，账户菜单`} title={currentUser.username}>
            <span className="navIcon"><SquareUser /></span>
            <strong>{currentUser.username}</strong>
            <span className={`serviceBadge profileService ${serviceStatus === "服务在线" ? "online" : ""}`}><i />{t(serviceStatus)}</span>
          </StudioButton>
        </AccountMenu> : <StudioButton className="profile" aria-label={t("登录你的工作空间")} title={t("登录你的工作空间")} onClick={() => setShowAuthModal(true)}>
          <span className="navIcon"><SquareUser /></span><strong>{t("登录你的工作空间")}</strong>
        </StudioButton>}
        <NotificationInbox key={currentUser?.id ?? "guest"} userId={currentUser?.id ?? "guest"} userName={currentUser?.username ?? "访客"} joinedAt={currentUser?.created_at ? Date.parse(currentUser.created_at) : undefined} />
        </div>
      </aside>

      <section className="workspace figmaWorkspace">
        <div hidden={view !== "store"} className="storeEntryHost" style={{ height: "100%", minHeight: 0, minWidth: 0 }}><StoreEntry key={currentUser?.id??"guest"} embedded onNewExpert={()=>setNewExpertOpen(true)} onMoreExperts={()=>{setCapabilityTab("agent");setView("plugins");}} taskTabs={<TaskModeTabs value="store" onChange={mode => { if (mode === "store") return; setCreationRequest({mode, id:Date.now()}); setView("create"); }}/>} modelControl={<ModelPicker value={selectedModel?.id ?? ""} onValueChange={value => void setDefaultModel(value)} disabled={!currentUser || modelSettings.length === 0} aria-label={t("选择默认模型")} placeholder={selectedModel ? selectedModelLabel : t(selectedModelLabel)} models={modelSettings.map(model => ({ id:model.id, name:model.displayName || model.modelName, provider:model.provider, modelName:model.modelName, isDefault:model.isDefault, keywords:[model.modelName, model.provider] }))}/>} onConversation={prompt=>{const fresh={...defaultSession(),agentId:"main",agentName:"MoonClaw 助手",title:prompt,messages:[{id:createId("msg"),role:"user" as Role,content:prompt,createdAt:new Date().toISOString()}]};setSessions(previous=>[fresh,...previous.filter(session=>!isSessionDraft(session))]);setCurrentSessionId(fresh.id);setInput("");setView("task");}} onCreate={()=>{setCreationRequest({mode:"image",id:Date.now()});setView("create");}} onSend={sendStoreTask} token={authToken} accountId={currentUser?.id ?? "guest"} /></div>
        <div hidden={view !== "create" && view !== "explore" && view !== "assets" && view !== "products" && !(view === "task" && currentSession?.creativeJob)} className="creativeStudioHost"><CreativeStudio onStore={() => setView("store")} creationRequest={creationRequest} token={authToken} claimShopMocks={claimShopMocks || mockAuth} onPublishToStore={openProductPublication} view={view === "task" && currentSession?.creativeJob ? "conversation" : view === "explore" || view === "assets" || view === "products" ? view : "create"} onNavigate={setView} conversation={currentSession?.creativeJob} onSession={saveCreativeSession} expertPanel={expertPanel} conversationHeader={currentSession?.creativeJob ? (fileToggle,onExpert)=><ConversationHeader {...headerActions} onExpert={onExpert} key={currentSession.id} title={currentSession.title} agentName="创作助手" disabled={!!sessionBusyId} navigation={<StudioButton className="mobileMenu" aria-label={t("展开导航")} onClick={() => setMobileNav(true)}>☰</StudioButton>} fileToggle={fileToggle} onRename={title => editSession({target:currentSession,kind:"rename",title})} onExport={() => downloadFile(`${currentSession.title}.md`, currentSession.messages.map(message => `## ${message.role === "user" ? t("你") : "创作助手"}\n\n${message.content}`).join("\n\n"))} /> : undefined} /></div>
        {view !== "task" && <StudioButton className="mobileMenu scheduleMobileNav" aria-label={t("展开导航")} onClick={() => setMobileNav(true)}>☰</StudioButton>}

        {view === "task" && currentSession && !currentSession.creativeJob && currentSession.expertTrainingDemo && (
          <ExpertTrainingDemo
            accountId={currentUser?.id??"guest"}
            onShareAgent={shareSessionAgent}
            shareBusy={groupExpertPending}
            sessionId={currentSession.id}
            onMessagesChange={messages => setSessions(previous => {
              const nextMessages: Message[] = messages.map((message, index) => ({ id: `${currentSession.id}:training:${index}`, role: message.role, content: message.text, createdAt: currentSession.createdAt }));
              const existing = previous.find(session => session.id === currentSession.id);
              if (!existing || JSON.stringify(existing.messages) === JSON.stringify(nextMessages)) return previous;
              return previous.map(session => session.id === currentSession.id ? { ...session, messages: nextMessages } : session);
            })}
            modelControl={conversationModelControl}
            onManageResources={tab => { setCapabilityTab(tab); setView("plugins"); }}
            key={currentSession.id}
            embedded
            token={authToken}
            agentName={t(currentSession.agentName ?? expertTrainingDemoSessionSeed.agentName)}
            agentAvatar={currentSession.agentAvatar}
            header={(filePanelToggle, onExpert) => (
              <ConversationHeader
                {...headerActions}
                onExpert={onExpert}
                key={currentSession.id}
                title={currentSession.title}
                agentName={t(currentSession.agentName ?? expertTrainingDemoSessionSeed.agentName)}
                agentAvatar={currentSession.agentAvatar}
                disabled={!!sessionBusyId}
                navigation={<StudioButton className="mobileMenu" aria-label={t("展开导航")} onClick={() => setMobileNav(true)}>☰</StudioButton>}
                fileToggle={filePanelToggle}
                onRename={title => editSession({ target: currentSession, kind: "rename", title })}
                onExport={() => downloadFile(`${currentSession.title}.md`, "智能体训练会话 Demo（前端 Mock 剧本）")}
              />
            )}
          />
        )}

        {view === "task" && currentSession && !currentSession.creativeJob && !currentSession.expertTrainingDemo && (
          <AssistantConversation
            header={(filePanelToggle,onExpert) => <ConversationHeader {...headerActions} onExpert={onExpert} key={currentSession.id}
              title={currentSession.title} agentName={t(currentSession.agentName ?? "MoonClaw 助手")} agentAvatar={currentSession.agentAvatar}
              disabled={currentSession.status !== "ready" || !!sessionBusyId}
              navigation={<StudioButton className="mobileMenu" aria-label={t("展开导航")} onClick={() => setMobileNav(true)}>☰</StudioButton>}
              fileToggle={filePanelToggle} onRename={title => editSession({ target: currentSession, kind: "rename", title })}
              onExport={() => downloadFile(`${currentSession.title}.md`, currentSession.messages.map(message => `## ${message.role === "user" ? t("你") : "Agent"}\n\n${message.content}`).join("\n\n"))}
            />}
            accountId={currentUser?.id ?? "guest"} token={authToken} sessionId={currentSession.id} key={currentSession.id} messages={currentSession.messages} status={currentSession.status} input={input} onInputChange={setInput} onSend={(text, files, references) => sendMessage(undefined, text, files, references)} onCancel={stopRun} onApproval={continueWithApproval}
            expertPanel={expertPanel} agentControl={draftAgentControl}

            welcome={<div className="heroCopy"><h2>{t("有什么可以帮你？")}</h2></div>}
            tags={<>{currentSession.guideTargetShop&&<span className="guideSelectedShop">{currentSession.guideTargetShop.platform} · {currentSession.guideTargetShop.name}<StudioButton aria-label="移除目标店铺" onClick={()=>updateSession(currentSession.id,session=>({...session,guideTargetShop:undefined}))}>×</StudioButton></span>}<ChatSkillPicker key={`tags-${currentSession.id}-${currentUser?.id}-${currentSession.agentId}`} token={currentSession.localExpert?"":authToken} agentId={currentSession.agentId ?? "main"} sessionId={currentSession.id} shopValue={currentSession.mockShopIds ?? []} onShopChange={ids => updateSession(currentSession.id, session => ({ ...session, mockShopIds: ids }))} mcpValue={currentSession.mcpIds ?? []} onMcpChange={ids => updateSession(currentSession.id, session => ({ ...session, mcpIds: ids }))} onManageMcps={() => { setCapabilityTab("mcp"); setView("plugins"); }} value={currentSession.skillIds ?? []} onChange={ids => updateSession(currentSession.id, session => ({ ...session, skillIds: ids }))} onManage={() => { setCapabilityTab("skill"); setView("plugins"); }} disabled={currentSession.status !== "ready" || currentSession.id.startsWith("run-") || currentSession.id.startsWith("channel-")} tagsOnly /></>}
            leftTools={<><ChatSkillPicker key={`picker-${currentSession.id}-${currentUser?.id}-${currentSession.agentId}`} onUpload={() => document.getElementById("chat-file-upload")?.click()} onUploadFolder={() => document.getElementById("chat-folder-upload")?.click()} onWorkflows={() => { setCapabilityTab("workflow"); setView("plugins"); }} token={currentSession.localExpert?"":authToken} agentId={currentSession.agentId ?? "main"} sessionId={currentSession.id} shopValue={currentSession.mockShopIds ?? []} onShopChange={ids => updateSession(currentSession.id, session => ({ ...session, mockShopIds: ids }))} mcpValue={currentSession.mcpIds ?? []} onMcpChange={ids => updateSession(currentSession.id, session => ({ ...session, mcpIds: ids }))} onManageMcps={() => { setCapabilityTab("mcp"); setView("plugins"); }} value={currentSession.skillIds ?? []} onChange={ids => updateSession(currentSession.id, session => ({ ...session, skillIds: ids }))} onManage={() => { setCapabilityTab("skill"); setView("plugins"); }} disabled={currentSession.status !== "ready" || currentSession.id.startsWith("run-") || currentSession.id.startsWith("channel-")} />
                    </>}
            rightTools={conversationModelControl}
          />
        )}

        <div className="scheduleView" hidden={view !== "schedule"}>{<ScheduleConsole incomingEdit={incomingScheduleEdit} incomingTemplate={incomingTemplate} key={authToken} isActive={view === "schedule"} userId={currentUser?.id ?? "anonymous"} token={authToken} onLogin={() => setShowAuthModal(true)} onOpenSession={id => void openSession(id)} onModels={() => { setSettingsTab("models"); setView("settings"); }} onManageResources={tab => { setCapabilityTab(tab); setView("plugins"); }} />}</div>
        {view === "knowledge" && <KnowledgeConsole key={authToken} token={authToken} onLogin={() => setShowAuthModal(true)} />}
        {(view === "overview" || view === "plugins") && <StudioConsole onScheduleTemplate={draft=>{setIncomingTemplate({id:Date.now(),draft});setView("schedule");}} view={view} onStartAgentChat={(agent,initialize) => startAgentChat(agent,false,initialize)} capabilityTab={capabilityTab} onCapabilityTabChange={setCapabilityTab} token={authToken} onLogin={() => setShowAuthModal(true)} onOpenSession={id => void openSession(id)} />}

        {view === "settings" && (
          <section className="settingsShell">
            <aside className="settingsSidebar" aria-label={t("个人设置导航")}>
              <StudioButton
                className={settingsTab === "profile" ? "settingsNavItem active" : "settingsNavItem"}
                onClick={() => setSettingsTab("profile")}
              >
                {t("个人中心")}</StudioButton>
              <StudioButton
                className={settingsTab === "models" ? "settingsNavItem active" : "settingsNavItem"}
                onClick={() => setSettingsTab("models")}
              >
                {t("模型设置")}</StudioButton>
              <StudioButton className={settingsTab === "channels" ? "settingsNavItem active" : "settingsNavItem"} onClick={() => setSettingsTab("channels")}>{t("远程助理")}</StudioButton>
              <StudioButton className={settingsTab === "memory" ? "settingsNavItem active" : "settingsNavItem"} onClick={() => setSettingsTab("memory")}>{t("记忆文件")}</StudioButton>
              <StudioButton className={settingsTab === "appearance" ? "settingsNavItem active" : "settingsNavItem"} onClick={() => setSettingsTab("appearance")}>{t("外观")}</StudioButton>
              <StudioButton className={settingsTab === "about" ? "settingsNavItem active" : "settingsNavItem"} onClick={() => setSettingsTab("about")}>{t("关于")}</StudioButton>
            </aside>

            {settingsTab === "memory" && <StudioConsole view="memory" capabilityTab={capabilityTab} onCapabilityTabChange={setCapabilityTab} token={authToken} onLogin={() => setShowAuthModal(true)} onOpenSession={id => void openSession(id)} />}
            {settingsTab === "appearance" && <AppearanceSettings />}
            {settingsTab === "about" && <AboutSettings />}
            {settingsTab === "channels" && <ChannelSettings key={authToken} token={authToken} onLogin={() => setShowAuthModal(true)} onModels={() => setSettingsTab("models")} onOpenSession={id => void openSession(id)} />}

            {settingsTab === "profile" && (
              <section className="contentPanel settingsContent">

                <h3>{t("个人中心")}</h3>
                {currentUser ? (
                  <ProfileSettings key={`${currentUser.id}:${authToken}`} user={currentUser} token={authToken} mock={mockAuth} onUserChange={updateProfileUser} onLogout={logout} />
                ) : (
                  <div className="profileSummary">
                    <span>{t("未登录")}</span>
                    <p>{t("点击左下角「请先登录」或下方按钮打开登录/注册弹窗。")}</p>
                    <StudioButton type="button" onClick={() => setShowAuthModal(true)}>
                      {t("登录 / 注册")}</StudioButton>
                  </div>
                )}
              </section>
            )}

            {settingsTab === "models" && (
              <section className="settingsContentGrid">
                <form className="contentPanel authPanel" onSubmit={saveModelSetting}>

                  <h3>{editingModelId ? t("编辑模型接入") : t("新增模型接入")}</h3>
                  {!currentUser && <p className="formHint warning">{t("请先登录后再保存模型设置。")}</p>}
                  <label>
                    {t("模型提供方")}
                    <SelectField
                      aria-label={t("模型提供方")}
                      value={modelForm.provider}
                      onValueChange={value => changeProvider(value as SupportedProvider)}
                      options={providerOptions.map(provider => ({ value: provider.value, label: <span className="modelProviderLabel"><ModelLogo provider={provider.value} />{t(provider.label)}</span> }))}
                    />
                  </label>
                  <div className="modelConfigProvider"><ModelLogo provider={modelForm.provider} modelName={modelForm.modelName} /><div><strong>{selectedProviderOption.label}</strong><span>{t("配置模型名称、接口和访问密钥")}</span></div></div>
                  <p className="providerHint">{t(selectedProviderOption.hint)}{modelForm.provider === "deepseek" && <> <a href="https://api-docs.deepseek.com/zh-cn/" target="_blank" rel="noreferrer">{t("DeepSeek 官方文档")} ↗</a></>}</p>
                  <label>
                    {t("配置名称")}<StudioInput
                      value={modelForm.displayName}
                      onChange={(event) =>
                        setModelForm((previous) => ({ ...previous, displayName: event.target.value }))
                      }
                      placeholder={modelForm.provider === "deepseek" ? t("例如：我的 DeepSeek 模型") : t("例如：我的 Kimi 主力模型")}
                    />
                  </label>
                  {modelForm.provider === "deepseek" && <label>{t("DeepSeek 模型")}<SelectField aria-label={t("DeepSeek 模型")} value={["deepseek-flash", "deepseek-v4-pro"].includes(modelForm.modelName) ? modelForm.modelName : "custom"} onValueChange={value => setModelForm(previous => ({ ...previous, modelName: value === "custom" ? "" : value }))} options={[{ value: "deepseek-flash", label: "DeepSeek Flash · deepseek-flash" }, { value: "deepseek-v4-pro", label: "DeepSeek V4 Pro · deepseek-v4-pro" }, { value: "custom", label: t("自定义模型名称") }]} /></label>}
                  {(modelForm.provider !== "deepseek" || !["deepseek-flash", "deepseek-v4-pro"].includes(modelForm.modelName)) && <label>
                    Model
                    <StudioInput
                      value={modelForm.modelName}
                      onChange={(event) =>
                        setModelForm((previous) => ({ ...previous, modelName: event.target.value }))
                      }
                      placeholder={selectedProviderOption.defaultModel || "填写模型名称或 Endpoint ID"}
                    />
                  </label>}
                  <label>
                    Endpoint
                    <StudioInput
                      value={modelForm.endpoint}
                      onChange={(event) =>
                        setModelForm((previous) => ({ ...previous, endpoint: event.target.value }))
                      }
                      placeholder={selectedProviderOption.endpointPlaceholder || selectedProviderOption.defaultEndpoint}
                    />
                  </label>
                  <label>
                    API Key {selectedProviderOption.apiKeyOptional ? t("（可选）") : ""}
                    <StudioInput
                      type="password"
                      value={modelForm.apiKey}
                      onChange={(event) =>
                        setModelForm((previous) => ({ ...previous, apiKey: event.target.value }))
                      }
                      placeholder={editingModelId ? t("留空保留原密钥") : t("输入 API Key，保存后可用于会话")}
                    />
                  </label>
                  <label className="checkboxLine">
                    <StudioInput
                      type="checkbox"
                      checked={modelForm.makeDefault}
                      onChange={(event) =>
                        setModelForm((previous) => ({ ...previous, makeDefault: event.target.checked }))
                      }
                    />
                    {t("设为默认模型")}</label>

                  <div className="formActions">
                    <StudioButton type="submit" disabled={!currentUser}>
                      {editingModelId ? t("保存修改") : t("保存为新配置")}
                    </StudioButton>
                    {editingModelId && (
                      <StudioButton className="ghost" type="button" onClick={cancelModelEdit}>
                        {t("取消编辑")}</StudioButton>
                    )}
                  </div>
                </form>

                <section className="contentPanel modelListPanel">
                  <div className="panelHeader">
                    <div>

                      <h3>{t("已保存模型")}</h3>
                    </div>
                  </div>
                  <div className="modelList">
                    {modelSettings.length === 0 && (
                      <div className="emptyState">
                        <strong>{t("暂无模型配置")}</strong>
                        <p>{t("保存第一条模型后，新建任务 chatbox 里的模型下拉框会出现真实选项。")}</p>
                      </div>
                    )}
                    {modelSettings.map((model) => (
                      <article key={model.id} className={`modelCard${model.isDefault ? " isDefault" : ""}`}>
                        <div className="modelCardIdentity"><ModelLogo provider={model.provider} modelName={model.modelName} /><div className="modelCardCopy">
                          <strong>{model.displayName || model.modelName}</strong>
                          <span>
                            {modelBrandNames[modelBrand(model.provider, model.modelName)]} · {model.modelName}
                          </span>
                          <em>{model.endpoint || t("默认接口")} · {model.apiKeyPreview}</em>
                        </div></div>
                        <div className="modelCardActions">

                          <div>
                            <StudioButton type="button" onClick={() => void testModelSetting(model)}>
                              {modelTestStates[model.id]?.status === "testing" ? t("测试中") : t("测试连接")}
                            </StudioButton>
                            <StudioButton type="button" onClick={() => editModelSetting(model)}>{t("编辑")}</StudioButton>
                            <StudioButton type="button" onClick={() => void deleteModelSetting(model)}>{t("删除")}</StudioButton>
                            <StudioButton
                              type="button"
                              className={model.isDefault ? "modelDefault active" : "modelDefault"}
                              onClick={() => void setDefaultModel(model.id)}
                            >
                              {model.isDefault ? t("默认") : t("设为默认")}
                            </StudioButton>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              </section>
            )}
          </section>
        )}
      </section>

      {newExpertOpen&&<ExpertCreateDialog key={currentUser?.id??"guest"} onClose={()=>setNewExpertOpen(false)} onConfirm={createExpertFromConversation} onImport={importExpertFromLink}/>}
      {shopDialog&&currentSession&&<ShopBackendDialog token={authToken} agentId={currentSession.agentId??'main'} agentName={currentSession.agentName??'MoonClaw 助手'} allowMocks={claimShopMocks||mockAuth} onClose={()=>setShopDialog(false)}/>}
      {demoSharing&&<DemoAgentShareDialog accountId={currentUser?.id??"guest"} snapshot={demoSharing} onClose={()=>setDemoSharing(null)}/>}
      {authToken&&groupExpertDialog&&groupExpertDialog.accountId===currentUser?.id&&<AgentShareDialog key={`${groupExpertDialog.accountId}:${groupExpertDialog.agent.id}`} token={authToken} sessionId={groupExpertDialog.sessionId} agent={groupExpertDialog.agent} onClose={()=>setGroupExpertDialog(null)}/>}
      {showTaskSearch&&<TaskSearchDialog query={sessionSearch} onQuery={setSessionSearch} tasks={searchResults} loading={sessionGroups.some(g=>searchPages[g].loading)} error={sessionGroups.some(g=>searchPages[g].error)} hasMore={sessionGroups.some(g=>searchPages[g].hasMore)} onRetry={refreshSearch} onLoadMore={()=>{for(const g of sessionGroups)if(searchPages[g].hasMore)void loadSearchPage(g,searchPages[g].limit);}} onClose={()=>{setShowTaskSearch(false);setSessionSearch("");}} onSelect={id=>{const found=sessions.find(x=>x.id===id);if(!found)return;if(currentSession)updateSession(currentSession.id,item=>({...item,draftInput:input}));setShowTaskSearch(false);setSessionSearch("");if(found.summaryOnly)void openSession(id);else{setCurrentSessionId(id);setInput(found.draftInput??"");setView("task");setMobileNav(false);}}}/>}
      {sessionAction && actionSession && <StudioOverlay label={t("会话管理")} onClose={() => setSessionAction(null)} isDismissable={!(!!sessionBusyId)}><form className="authModal" onSubmit={event => { event.preventDefault(); void editSession(); }}><div className="modalHeader"><h3>{sessionAction.kind === "rename" ? t("重命名会话") : t("删除会话")}</h3><StudioButton type="button" className="closeButton" disabled={!!sessionBusyId} onClick={() => setSessionAction(null)}>×</StudioButton></div>{sessionAction.kind === "rename" ? <label>{t("会话标题")}<StudioInput required maxLength={100} autoFocus value={renameTitle} onChange={event => setRenameTitle(event.target.value)} /></label> : <p><strong>{actionSession.title}</strong><br />{t("会话及消息将永久删除。你可以先导出一份副本。")}</p>}<StudioButton type="submit" disabled={!!sessionBusyId}>{sessionAction.kind === "rename" ? t("保存标题") : t("确认删除")}</StudioButton><StudioButton type="button" className="linkButton" disabled={!!sessionBusyId} onClick={() => setSessionAction(null)}>{t("取消")}</StudioButton></form></StudioOverlay>}
      {showAuthModal && (
        <StudioOverlay label={t("登录账户")} onClose={() => setShowAuthModal(false)}>
          <form className="authModal" onSubmit={event => void submitAuth(event)} onMouseDown={(event) => event.stopPropagation()}>
            <div className="modalHeader">
              <div>

                <h3>{authMode === "login" ? t("登录") : t("注册")}</h3>
              </div>
              <StudioButton type="button" className="closeButton" onClick={() => setShowAuthModal(false)}>
                ×
              </StudioButton>
            </div>
            <label>
              {t("用户名")}<StudioInput
                value={authUsername}
                onChange={(event) => setAuthUsername(event.target.value)}
                placeholder={t("至少 4 位英文/数字")}
                autoFocus
              />
            </label>
            <label>
              {t("密码")}<StudioInput
                type="password"
                value={authPassword}
                onChange={(event) => setAuthPassword(event.target.value)}
                placeholder={t("至少 6 位")}
              />
            </label>

            <div className={authStyles.actions}>
              <StudioButton type="submit" disabled={authBusy}>{authMode === "login" ? "真实登录" : "真实注册并登录"}</StudioButton>
              <StudioButton type="button" disabled={authBusy} onClick={() => void submitAuth(undefined, true)}>离线工作空间</StudioButton>
            </div>
            <StudioButton
              type="button"
              className="linkButton"
              onClick={() => {
                setAuthMode(authMode === "login" ? "register" : "login");
                setAuthMessage("");
              }}
            >
              {authMode === "login" ? t("没有账号？去注册") : t("已有账号？去登录")}
            </StudioButton>
            <p className={authStyles.note}>登录账号以连接工作空间；离线模式不保存账号密码。</p>
          </form>
        </StudioOverlay>
      )}
    </main>
    {feedbackRequest && feedbackRequest.accountId === (currentUser?.id??"guest") && <ConversationFeedbackDialog key={`${currentUser?.id}:${feedbackRequest.target.sessionId}:${feedbackRequest.messageId??"session"}:${feedbackRequest.mode}:${feedbackRequest.image?.id??""}`} target={feedbackRequest.target} messageId={feedbackRequest.messageId} accountId={feedbackRequest.accountId} token={authToken} image={feedbackRequest.image} mode={feedbackRequest.mode} onClose={()=>setFeedbackRequest(null)}/>}
    </ConversationFeedbackContext.Provider>
  );
}
