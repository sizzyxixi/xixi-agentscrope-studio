"use client";
import { randomId } from '../../lib/browser-id';

import Image from "next/image";
import { TaskEntryHeader } from "../TaskEntryHeader";
import { useEffect, useRef, useState, type ReactNode, type ChangeEvent, type ClipboardEvent, type DragEvent } from "react";
import { Compass, ChevronRight, Send, FileText, Paperclip, Plus, Sparkles, Store, X } from "lucide-react";
import type { AgentProfile } from "../AgentEditor";
import { TargetShopPicker, type TargetShop } from "./TargetShopPicker";
import { StoreAgentPicker } from "./StoreAgentPicker";
import { useLocalExperts } from "../use-local-experts";
import marketPreview from "./market-preview.json";
import {NewUserGuideDialog} from "./NewUserGuideDialog";
import {GuideHomeRecommendations} from "../GuideHomeRecommendations";
import {type StoreHomeState,storeHomeConnectedShops,guideListingAgentId,guidePromptParts} from "@/lib/guide-quick-start";
import {restoreGuide,emptyGuideProfile} from "@/lib/new-user-guide";
import s from "./store-demo.module.css";
import { publicationAgentId, publicationPrompt, publicationSkuCards, removePublicationSku, type ProductPublicationContext } from "../product-publication";

type Agent = Pick<AgentProfile, "id" | "name" | "enabled" | "config">;
type Attachment = { id: string; file: File };
export type StoreTask = { agent: Agent; text: string; files: File[]; targetShop: TargetShop | null; publication?: ProductPublicationContext };
const initialAgents: Agent[] = marketPreview;
const promptGroups = [
  { id: "selection", name: "本土现货", prompts: [
    { label: "趋势爆品", text: "帮我推荐 TikTok 近 30 天内在美区的美容护理趋势爆品。" },
    { label: "趋势爆品", text: "帮我查看 TikTok 美妆品类中利润空间较好的新品窗口机会。请按利润空间从高到低排序，并给出推荐理由。" },
    { label: "新品机会", text: "帮我找美国本土有价格竞争优势、能快速起量的优质现货。" },
    { label: "本土现货", text: "根据我提供的商品资料，整理适合 TikTok Shop 美区的刊登草稿，包含标题、卖点、详情描述和待补充的商品属性。" },
    { label: "本土现货", text: "帮我推荐 TikTok 近 30 天内在美区的美容护理趋势爆品。" },
  ] },
  { id: "listing", name: "一键刊登", prompts: [
    { label: "新品上架", text: "根据我提供的商品资料，整理适合 TikTok Shop 美区的刊登草稿，包含标题、卖点、详情描述和待补充的商品属性。" },
    { label: "标题优化", text: "帮我优化这款商品的标题和核心卖点，让表达更符合目标市场买家的搜索与阅读习惯。" },
    { label: "多语刊登", text: "帮我把这款商品资料整理成英文刊登文案，保留准确的规格参数，并列出需要确认的信息。" },
  ] },
  { id: "opening", name: "开店引导", prompts: [
    { label: "平台选择", text: "我想开始做跨境电商，请结合我的预算、货源和目标市场，帮我比较适合入驻的平台。" },
    { label: "开店准备", text: "我准备开一家 TikTok Shop，请帮我梳理需要核实的入驻条件、准备资料和开店步骤。" },
    { label: "起步计划", text: "帮我制定新店前 30 天的经营计划，按周拆解选品、商品上架、内容准备和复盘任务。" },
  ] },
] as const;
type PromptGroup = typeof promptGroups[number]["id"];

function Artwork({ agent }: { agent: Agent }) {
  const [failed, setFailed] = useState(false);
  const src = agent.id === "main" ? "/store/moonclaw.png" : agent.config.avatar;
  return <span className={s.artwork}>
    {src && (src.startsWith("https://") || src.startsWith("/")) && !failed ?
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" onError={() => setFailed(true)} /> : <Store size={22} strokeWidth={1.5} />}
  </span>;
}

export default function StoreEntry({ embedded = false, token = "", accountId = "guest", onSend, publicationContext, onConversation,onCreate,onNewExpert,onMoreExperts,taskTabs,modelControl }: { embedded?: boolean; taskTabs?: ReactNode; modelControl?: ReactNode; token?: string; accountId?: string; onSend?:(task:StoreTask)=>Promise<void>; publicationContext?: ProductPublicationContext;onConversation?:(prompt:string)=>void;onCreate?:()=>void;onNewExpert?:()=>void;onMoreExperts?:()=>void }) {
  const [guideOpen,setGuideOpen]=useState(false);
  const [homeState,setHomeState]=useState<StoreHomeState|null>(null);
  const [homeRevision,setHomeRevision]=useState(0);
  const [guideProfile,setGuideProfile]=useState(emptyGuideProfile);
  useEffect(()=>{
    const frame=requestAnimationFrame(()=>{
      try{
        const record=JSON.parse(localStorage.getItem(`agent-profile-onboarding-v1:${accountId}`)||'null');
        setGuideProfile(restoreGuide(record,JSON.parse(localStorage.getItem(`moonclaw-workbench-demo-v1:${accountId}`)||'null')).profile);
        const welcomeKey=`moonclaw-welcome-seen-v1:${accountId}`;
        if(accountId!=='guest'&&!publicationContext&&!record?.completed&&!localStorage.getItem(welcomeKey)){
          localStorage.setItem(welcomeKey,'1');
          setGuideOpen(true);
        }
      }catch{setGuideProfile(emptyGuideProfile());}
    });
    return()=>cancelAnimationFrame(frame);
  },[accountId,publicationContext]);
  const [agents, setAgents] = useState<Agent[]>(initialAgents);
  const localExperts=useLocalExperts(accountId);
  const [target, setTarget] = useState<{ agentId: string; accountId: string; shop: TargetShop | null } | null>(() => publicationContext ? {
    agentId: publicationAgentId(publicationContext.shop.platform), accountId,
    shop: { id: publicationContext.shop.id, name: publicationContext.shop.name, site: publicationContext.shop.site, type: '', authorized: true },
  } : null);
  const [selectedId, setSelectedId] = useState(publicationContext ? publicationAgentId(publicationContext.shop.platform) : "main");
  const [promptSlots,setPromptSlots]=useState<string[]>([]);
  const highlightsRef=useRef<HTMLDivElement>(null);
  const [text, setText] = useState(publicationContext ? publicationPrompt(publicationContext) : "");
  const [attachedPublication, setAttachedPublication] = useState(publicationContext);
  const [files, setFiles] = useState<Attachment[]>([]);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [promptGroup, setPromptGroup] = useState<PromptGroup>("selection");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const sendingRef = useRef(false);
  const dragDepth = useRef(0);
  const contextAgentId = publicationContext ? publicationAgentId(publicationContext.shop.platform) : '';
  const publicationAgent = publicationContext && !agents.some(agent=>agent.id===contextAgentId) ? { id:contextAgentId,name:`${publicationContext.shop.platform} 店铺运营`,enabled:true,config:{description:`${publicationContext.shop.platform} 店铺运营智能体`} } : null;
  const availableAgents=[...localExperts,...agents.filter(agent=>!localExperts.some(local=>local.id===agent.id))];
  const visibleAgents = publicationAgent ? [...availableAgents,publicationAgent] : availableAgents;
  const displayState=homeState??(guideProfile.stage==='还未开店'?'unopened':'opened');
  const recommendedAgents=displayState==='connected'?visibleAgents.filter(agent=>agent.enabled&&storeHomeConnectedShops.some(shop=>guideListingAgentId(shop.platform)===agent.id)):[];
  const current = visibleAgents.find(agent => agent.id === selectedId) ?? visibleAgents[0];

  useEffect(() => {
    if (publicationContext) {
      inputRef.current?.focus({ preventScroll: true });
      inputRef.current?.setSelectionRange(inputRef.current.value.length, inputRef.current.value.length);
    }
  }, [publicationContext]);

  useEffect(() => {
    const controller = new AbortController();
    async function loadMarket() {
      try {
        if (!token) return;
        const response = await fetch("/api/console/agents", { headers: { authorization: `Bearer ${token}` }, signal: controller.signal });
        if (!response.ok) throw new Error("market unavailable");
        const result = await response.json() as { agents: Agent[] };
        if (controller.signal.aborted) return;
        setAgents(result.agents.filter(agent => agent.enabled));
      } catch {
        // Keep the official preview catalogue available when the market is offline.
      }
    }
    void loadMarket();
    return () => controller.abort();
  }, [token]);

  useEffect(() => {
    const element = inputRef.current;
    if (element) { element.style.height = "auto"; element.style.height = `${Math.min(Math.max(element.scrollHeight, 96), 300)}px`; }
  }, [text]);

  function choose(agent: Agent) {
    if (sendingRef.current || !agent.enabled || (attachedPublication && agent.id !== current?.id)) return;
    if (agent.id !== current?.id) {
      setTarget(null);
      setAttachedPublication(undefined);
    }
    setSelectedId(agent.id);
    setError("");
    inputRef.current?.focus({ preventScroll: true });
  }

  function addFiles(incoming: File[]) {
    const valid = incoming.filter(file => file.size <= 20 * 1024 * 1024);
    setFiles(previous => {
      const unique = valid.filter(file => !previous.some(item => item.file.name === file.name && item.file.size === file.size && item.file.lastModified === file.lastModified));
      return [...previous, ...unique.map(file => ({ id: randomId(), file }))].slice(0, 10);
    });
    setError(valid.length !== incoming.length ? "单个附件请控制在 20 MB 以内。" : files.length + incoming.length > 10 ? "每次最多添加 10 个附件。" : "");
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    addFiles(Array.from(event.target.files ?? []));
    event.target.value = "";
    inputRef.current?.focus();
  }

  function onPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const pasted = Array.from(event.clipboardData.files);
    if (pasted.length) { event.preventDefault(); addFiles(pasted); }
  }

  function onDrop(event: DragEvent<HTMLFormElement>) {
    event.preventDefault(); dragDepth.current = 0; setDragging(false);
    if (!sending) addFiles(Array.from(event.dataTransfer.files));
  }

  async function submit() {
    if ((!text.trim() && !files.length) || sendingRef.current || !current) return;
    sendingRef.current=true;setSending(true);setError("");
    try {
      if(!onSend)throw new Error("请从店铺经营工作台发起对话。");
      await onSend({agent:current,text:text.trim(),files:files.map(item=>item.file),publication:attachedPublication,targetShop:target?.agentId===current.id&&target.accountId===accountId?target.shop:null});
      setText("");setPromptSlots([]);setFiles([]);setAttachedPublication(undefined);
    } catch(error) {setError(error instanceof Error?error.message:"发送失败，请重试。");}
    finally {sendingRef.current=false;setSending(false);}
  }

  const agentOrder = ["main", "official-amazon", "official-lazada", "official-temu", "official-shein"];
  const baseAgents = [...visibleAgents].sort((a, b) => {
    const rank = (id: string) => { const index = agentOrder.indexOf(id); return index < 0 ? agentOrder.length : index; };
    return rank(a.id) - rank(b.id);
  });

  return <div className={`${s.page}${embedded ? ` ${s.embedded}` : ""}`}>
    {!attachedPublication&&<div className={s.homeActions}><button type="button" className={s.guideTrigger} onClick={()=>setGuideOpen(true)}><Compass size={15}/>新用户指引</button><div className={s.homeStates} role="group" aria-label="首页展示状态"><span>首页状态</span>{([{id:'unopened',label:'未开店'},{id:'opened',label:'已开店'},{id:'connected',label:'已连接店铺'}] as const).map(state=><button type="button" key={state.id} aria-pressed={displayState===state.id} disabled={sending} onClick={()=>{setHomeState(state.id);setHomeRevision(value=>value+1);setSelectedId('main');setTarget(null);setText('');setPromptSlots([]);setError('');}}>{state.label}</button>)}</div></div>}
    {guideOpen&&<NewUserGuideDialog onConfirm={opened=>{
      const next={...emptyGuideProfile(),stage:opened?'已开店，期待出单':'还未开店'};
      try{localStorage.setItem(`agent-profile-onboarding-v1:${accountId}`,JSON.stringify({completed:true,profile:next}));}catch{setError('经营阶段未能保存，刷新后需重新选择。');}
      setGuideProfile(next);setHomeState(opened?'opened':'unopened');setHomeRevision(value=>value+1);setSelectedId('main');setTarget(null);setText('');setPromptSlots([]);setGuideOpen(false);
      if(!opened)onConversation?.('帮我分析适合新手的跨境市场，优先考虑入驻门槛低、市场空间大、竞争相对缓和的平台，推荐几个适合的平台和目标市场。');
    }}/>}
    <main className={s.main}>
      <section className={s.workspace} aria-label="创建店铺经营任务">
        <TaskEntryHeader>{taskTabs}</TaskEntryHeader>
        <form className={`${s.composer} ${dragging ? s.dragging : ""}`} onSubmit={event => { event.preventDefault(); submit(); }} onDragEnter={event => { event.preventDefault(); dragDepth.current++; setDragging(true); }} onDragOver={event => event.preventDefault()} onDragLeave={() => { if (--dragDepth.current <= 0) { dragDepth.current = 0; setDragging(false); } }} onDrop={onDrop} aria-busy={sending}>
          <label className={s.srOnly} htmlFor="store-task">描述你的店铺经营任务</label>
          <div className={s.promptEditor}>{promptSlots.length>0&&<div ref={highlightsRef} className={s.promptHighlights} aria-hidden="true">{guidePromptParts(text,promptSlots).map((part,index)=>part.slot?<mark key={index}>{part.text}</mark>:part.text)}{'\n'}</div>}
          <textarea id="store-task" ref={inputRef} className={promptSlots.length&&text?s.highlightedInput:undefined} onScroll={event=>{if(highlightsRef.current){highlightsRef.current.scrollTop=event.currentTarget.scrollTop;highlightsRef.current.scrollLeft=event.currentTarget.scrollLeft;}}} value={text} onChange={event => { setText(event.target.value); }} onPaste={onPaste} disabled={sending} rows={3} placeholder={attachedPublication?"补充商品刊登要求…":"比如：帮我看看最近销量为什么下降，接下来该怎么调整…"} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); submit(); } }} />
          </div>
          {attachedPublication && <section className={s.publicationProducts} aria-label="已带入商品">
            <div className={s.attachments}>{publicationSkuCards(attachedPublication).map(card => <div key={JSON.stringify([card.productId, card.skuId])} className={`${s.file} ${s.productAttachment}`}>
              <span className={s.productThumb}>{card.image ? <Image src={card.image} alt={card.code} width={42} height={42} unoptimized/> : <Store size={22}/>}</span>
              <span><strong title={card.code}>{card.code}</strong></span>
              <button type="button" aria-label={`移除带入 SKU ${card.code}`} disabled={sending} onClick={() => setAttachedPublication(old => old ? removePublicationSku(old, card.productId, card.skuId) : old)}><X size={13}/></button>
            </div>)}</div>
          </section>}
          {files.length > 0 && <div className={s.attachments}>{files.map(item => <div key={item.id} className={s.file}><span className={s.fileIcon}><FileText size={19} /></span><span><strong title={item.file.name}>{item.file.name}</strong><small>{item.file.size < 1024 * 1024 ? `${Math.max(1, Math.round(item.file.size / 1024))} KB` : `${(item.file.size / 1024 / 1024).toFixed(1)} MB`} · 已添加</small></span><button type="button" aria-label={`移除附件 ${item.file.name}`} disabled={sending} onClick={() => setFiles(previous => previous.filter(file => file.id !== item.id))}><X size={13} /></button></div>)}</div>}
          <div className={s.tools}>
            <div className={s.leftTools}><button type="button" className={s.add} aria-label="添加附件" title="添加附件，也可拖入文件" onClick={() => fileRef.current?.click()} disabled={sending}><Plus size={22} strokeWidth={1.6} /></button><input ref={fileRef} type="file" multiple hidden onChange={onFileChange} /><StoreAgentPicker agents={baseAgents} value={current?.id} disabled={sending || !!attachedPublication} onChange={choose} onMore={onMoreExperts} onCreate={onNewExpert}/>{attachedPublication ? <span className={s.listingShop}><Store size={15}/>{attachedPublication.shop.name} · {attachedPublication.shop.site}</span> : current && <TargetShopPicker key={`${accountId}:${current.id}`} agentId={current.id} agentName={current.name} value={target?.agentId === current.id && target.accountId === accountId ? target.shop : null} disabled={sending} onChange={shop => { setTarget({ agentId: current.id, accountId, shop }); }} />}</div>
            <div className={s.rightTools}>{modelControl}<button type="button" onClick={submit} className={s.send} aria-label="发送任务" disabled={(!text.trim() && !files.length) || sending || !current}>{sending ? <span className={s.spinner} /> : <Send size={16} fill="currentColor" strokeWidth={1.5} />}</button></div>
          </div>
          {dragging && <div className={s.dropOverlay}><Paperclip size={25} /><strong>松开，添加经营资料</strong></div>}
        </form>
        <div aria-live="polite">{error && <p role="alert" className={s.error}>{error}</p>}</div>
        {!attachedPublication&&current&&<GuideHomeRecommendations key={homeRevision} previewState={displayState} onConnected={()=>{setHomeState("connected");}} accountId={accountId} token={token} profile={guideProfile} agentId={current.id} onPrompt={(prompt,slots)=>{setText(prompt);setPromptSlots(slots??[]);setTarget(null);inputRef.current?.focus();}} onCreate={()=>onCreate?.()} onConversation={onConversation}/>}
        {!attachedPublication&&current?.id==='main'&&recommendedAgents.length>0&&<section className={s.recommendedAgents} aria-label="已连接店铺智能体推荐"><header><h2>店铺运营智能体推荐</h2></header><div>{recommendedAgents.map(agent=><button type="button" key={agent.id} onClick={()=>choose(agent)}><Artwork agent={agent}/><span><strong>{agent.name}</strong><small>{agent.config.description}</small></span><ChevronRight size={17}/></button>)}</div></section>}
        {current?.id!=='main'&&<section className={s.promptGuide} aria-labelledby="store-prompt-heading">
          <h2 id="store-prompt-heading" className={s.srOnly}>尝试以下提示词</h2>
          <div className={s.promptTabs} role="tablist" aria-label="提示词分类">
            {promptGroups.map((group, index) => <button key={group.id} id={`store-prompt-tab-${group.id}`} type="button" role="tab" aria-selected={promptGroup === group.id} aria-controls={`store-prompt-panel-${group.id}`} tabIndex={promptGroup === group.id ? 0 : -1} onClick={() => setPromptGroup(group.id)} onKeyDown={event => {
              const next = event.key === "ArrowRight" ? (index + 1) % promptGroups.length : event.key === "ArrowLeft" ? (index + promptGroups.length - 1) % promptGroups.length : event.key === "Home" ? 0 : event.key === "End" ? promptGroups.length - 1 : null;
              if (next === null) return;
              event.preventDefault(); setPromptGroup(promptGroups[next].id);
              event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("button")[next]?.focus();
            }}>{group.name}</button>)}
          </div>
          {promptGroups.map(group => <div key={group.id} id={`store-prompt-panel-${group.id}`} role="tabpanel" aria-labelledby={`store-prompt-tab-${group.id}`} hidden={promptGroup !== group.id} className={s.promptList}>
            {group.prompts.map(prompt => <button key={`${prompt.label}:${prompt.text}`} type="button" className={s.promptItem} disabled={sending} onClick={() => { setText(prompt.text);setPromptSlots([]); setError(""); inputRef.current?.focus(); }}>
              <Sparkles size={16} strokeWidth={1.5} aria-hidden="true" /><span><strong>【{prompt.label}】</strong>{prompt.text}</span>
            </button>)}
          </div>)}
        </section>}
      </section>
    </main>
  </div>;
}
