"use client";
import { useEffect, useId, useState } from "react";
import { ChevronRight, Clock3, MessageSquarePlus, Pin, PinOff, Pencil, Pause, Play, Share2, Trash2 } from "lucide-react";
import { AgentAvatar } from "./AgentAvatar";
import { AgentShareDialog } from "./AgentShareDialog";
import { ExpertConnectorPicker, buildConnectorPrompt } from "./ExpertConnectorPicker";
import { StudioButton } from "./StudioControls";
import { consoleApi } from "@/lib/console-api";
import { guideAgentCatalog } from "./GuideHomeRecommendations";
import { useToast } from "@/components/OperationFeedback";
import { AlertDialog } from "@/components/hero-ui/dialog";
import { FormDialog, FormDialogFooter, formDialogClasses as f } from "@/components/hero-ui/form-dialog";
import { useConversationDocuments } from "./ConversationDocuments";
import { scheduleFrequency, isSchedulePaused, type ScheduleSummary } from "./expert-panel-data";
import { CREATE_SCHEDULE_PROMPT, ORGANIZE_SKILL_PROMPT } from "./conversation-capability-actions";
import { demoCustomSkills, builtinSkills, isBuiltinSkill, isAgentCreatedSkill, type AgentSkill } from "./agent-experience-data";
import { Hint } from "@/components/hero-ui/tooltip";
import { useConversationSkillPin } from "./use-conversation-skill-pin";
import { SkillImportButton } from "./SkillImportButton";
import { localSkillImportsChanged, readLocalSkillImports, saveLocalSkillImport, type ImportedSkill } from "./skill-import";
import { TeamMemoryPanel } from "./TeamMemoryPanel";
import { isTeamMemoryVisible, type TeamMemoryState } from "./team-memory-state";
import type { AgentProfile } from "./AgentEditor";
import s from "./expert-panel.module.css";

export type ExpertResource = ScheduleSummary & { id: string; name: string; builtin?:boolean; content?: string; kb_id?: string; preview?: string; revision?: number; config?: ScheduleSummary['config'] & { needs_setup?: boolean; connected?: boolean; source?: string; package?: string; origin?: string; created_by?: string; generated_by?: string } };
export type ExpertData = { agent: AgentProfile; skills: ExpertResource[]; mcps: ExpertResource[]; knowledge: ExpertResource[]; memories: ExpertResource[]; schedules: ExpertResource[]; team_memory?:TeamMemoryState };
export type ExpertScheduleAction = 'pause'|'enable'|'delete'|'edit';
const creativeExpert: AgentProfile={id:"creative",name:"创作助手",content:"",enabled:true,builtin:true,config:{avatar:"✦",description:"协助完成图片与视频创作，整理创意、参考资料和生成结果。"}};
const panelTabs=[['skills','技能'],['tools','工具'],['automation','定时任务'],['memory','记忆']] as const;
export function ExpertPanel({token,agentId="main",name,avatar,overrideData,onPrompt,onShare,shareBusy=false,onEditSchedule,onScheduleAction,onTeamMemoryReview,refreshKey=0,accountId="guest",sessionId,pinDisabled=false}: {
  accountId?:string;sessionId?:string;pinDisabled?:boolean;
  onTeamMemoryReview?:(id:string,decision:'approved'|'rejected',note?:string)=>void|Promise<void>;
  refreshKey?:string|number;token:string;agentId?:string;name:string;avatar?:string;overrideData?:ExpertData;
  onRead?:(name:string)=>void;onPrompt?:(prompt:string)=>void;onShare?:(agent?:AgentProfile,skills?:AgentSkill[])=>void;shareBusy?:boolean;
  onEditSchedule?:(id:string)=>void;onScheduleAction?:(item:ExpertResource,action:ExpertScheduleAction)=>void|Promise<void>;
}) {
  const id=useId(),documents=useConversationDocuments(),toast=useToast();
  const [imports,setImports]=useState<{key:string;skills:ImportedSkill[]}>();
  const importKey=`${accountId}:${agentId}`,localMode=!!overrideData||!token;
  useEffect(()=>{if(!localMode)return;const load=()=>setImports({key:importKey,skills:readLocalSkillImports(accountId,agentId)});queueMicrotask(load);window.addEventListener(localSkillImportsChanged,load);return()=>window.removeEventListener(localSkillImportsChanged,load);},[localMode,importKey,accountId,agentId]);
  const pin=useConversationSkillPin({accountId,sessionId,agentId,token:localMode?'':token});
  const pinLocked=pinDisabled||pin.loading||pin.saving||!!pin.error||!sessionId||!!sessionId?.startsWith('run-')||!!sessionId?.startsWith('channel-');
  async function togglePin(item:AgentSkill|null){try{await pin.setPinned(item);toast.success(item?`本会话已固定「${item.name}」。`:'已取消固定技能。');}catch(cause){toast.error(cause instanceof Error?cause.message:'固定失败，请重试。');}}
  const [tab,setTab]=useState<typeof panelTabs[number][0]>('skills');
  const [result,setResult]=useState<{token:string;agentId:string;data?:ExpertData;error?:string}>();
  const [revision,setRevision]=useState(0),[share,setShare]=useState(false),[busy,setBusy]=useState(''),[deleting,setDeleting]=useState<ExpertResource|null>(null);
  const [editing,setEditing]=useState<{item:ExpertResource;name:string;frequency:string}|null>(null);
  const [updates,setUpdates]=useState<Record<string,{enabled?:boolean;deleted?:boolean}>>({});
  useEffect(()=>{if(!token||overrideData)return;const controller=new AbortController();void consoleApi<ExpertData>(token,`agents/${encodeURIComponent(agentId)}/expert`,'GET',undefined,controller.signal).then(data=>{if(!controller.signal.aborted){setResult({token,agentId,data});setUpdates({});}}).catch(cause=>{if(!controller.signal.aborted)setResult({token,agentId,error:cause.message});});return()=>controller.abort();},[token,agentId,revision,overrideData,refreshKey]);
  useEffect(()=>{if(!token||overrideData)return;const refresh=()=>setRevision(value=>value+1);window.addEventListener('agent-sharing-changed',refresh);return()=>window.removeEventListener('agent-sharing-changed',refresh);},[token,overrideData]);
  const current=result?.token===token&&result.agentId===agentId?result:undefined,data=overrideData??current?.data;
  const agent=data?.agent??(agentId==='creative'?creativeExpert:guideAgentCatalog.find(item=>item.id===agentId));
  const platformSkills=data?.skills.filter(isBuiltinSkill)||[];
  const builtins=platformSkills.length?platformSkills:builtinSkills;
  const imported=imports?.key===importKey?imports.skills:[];
  const customSkills=[...imported,...(data?.skills.filter(item=>!isBuiltinSkill(item))??(!token?demoCustomSkills:[])).filter(item=>!imported.some(skill=>skill.id===item.id))];
  function skillImported(skill:ImportedSkill){if(localMode){saveLocalSkillImport(accountId,agentId,skill);setImports({key:importKey,skills:readLocalSkillImports(accountId,agentId)});}else{setResult(previous=>previous?.data?{...previous,data:{...previous.data,skills:[skill,...previous.data.skills]}}:previous);setRevision(value=>value+1);}}

  const memoryVisible=isTeamMemoryVisible(agent,data?.team_memory);
  const memoryState=data?.team_memory??{visible:memoryVisible,can_review:false,summaries:[],requests:[]};
  const tabs=panelTabs.filter(([key])=>key!=='memory'||memoryVisible);
  const activeTab=tab==='memory'&&!memoryVisible?'skills':tab;
  async function reviewMemory(requestId:string,decision:'approved'|'rejected',note=''){
    if(onTeamMemoryReview){await onTeamMemoryReview(requestId,decision,note);return;}
    if(overrideData||!token)throw new Error('当前无法审批，请稍后重试。');
    const next=await consoleApi<TeamMemoryState>(token,`agents/${encodeURIComponent(agentId)}/team-memory/${encodeURIComponent(requestId)}/review`,'POST',{decision,note});
    setResult(previous=>previous?.data&&previous.token===token&&previous.agentId===agentId?{...previous,data:{...previous.data,team_memory:next}}:previous);
    setRevision(value=>value+1);
  }
  const schedules=(data?.schedules||[]).filter(item=>!updates[item.id]?.deleted).map(item=>({...item,...updates[item.id]}));
  function viewSkill(item:AgentSkill){documents?.openDocument({id:`skill:${item.id}`,name:item.name,kind:'skill',sourceLabel:isBuiltinSkill(item)?'平台内置技能':isAgentCreatedSkill(item)?'自定义 · 由智能体创建':'自定义技能',token,content:item.content||`# ${item.name}\n\n${item.config?.description||'该技能暂无详细说明。'}`});}
  const skillList=(items:AgentSkill[])=>items.map(item=><div key={item.id} className={s.skillItem} data-pinned={pin.pinned?.id===item.id}><button type="button" className={s.skillRow} onClick={()=>viewSkill(item)}><strong>{item.name}</strong>{isAgentCreatedSkill(item)&&<small>由智能体创建</small>}</button>{sessionId&&<Hint content={pin.pinned?.id===item.id?'取消固定':'固定到本会话'}><button type="button" className={s.pinSkill} aria-label={`${pin.pinned?.id===item.id?'取消固定':'固定到本会话'} ${item.name}`} aria-pressed={pin.pinned?.id===item.id} disabled={pinLocked} onClick={()=>void togglePin(pin.pinned?.id===item.id?null:item)}>{pin.pinned?.id===item.id?<Pin size={14} fill="currentColor"/>:<Pin size={14}/>}</button></Hint>}</div>);
  async function act(item:ExpertResource,action:ExpertScheduleAction){
    if(busy)return;
    if(action==='edit'){if(onScheduleAction&&overrideData)setEditing({item,name:item.name,frequency:scheduleFrequency(item)});else if(onEditSchedule)onEditSchedule(item.id);else onPrompt?.(`请编辑定时任务「${item.name}」，当前执行频率：${scheduleFrequency(item)}。`);return;}
    setBusy(item.id);
    try{
      if(onScheduleAction)await onScheduleAction(item,action);
      else if(token&&!overrideData){if(action==='delete')await consoleApi(token,`resources/${encodeURIComponent(item.id)}`,'DELETE');else{const latest=item.revision===undefined?(await consoleApi<{resource:ExpertResource}>(token,`resources/${encodeURIComponent(item.id)}`)).resource:item;await consoleApi(token,`resources/${encodeURIComponent(item.id)}/schedule-state`,'POST',{enabled:action==='enable',revision:latest.revision});}}
      else if(overrideData)throw new Error('当前任务暂不支持此操作。');
      else throw new Error('请先登录。');
      if(!overrideData)setUpdates(previous=>({...previous,[item.id]:action==='delete'?{deleted:true}:{enabled:action==='enable'}}));setDeleting(null);setRevision(value=>value+1);toast.success(action==='delete'?'定时任务已删除。':action==='enable'?'定时任务已启用。':'定时任务已暂停。');
    }catch(cause){toast.error(cause instanceof Error?cause.message:'操作失败，请重试。');}finally{setBusy('');}
  }
  return <div className={s.expert}>
    <div className={s.identity}><AgentAvatar className={s.avatar} value={agent?.config.avatar??avatar}/><strong>{agent?.name??name}</strong><StudioButton className="iconButton" aria-label="分享智能体" title="分享智能体" disabled={shareBusy||(!onShare&&(!token||!agent))} onClick={()=>onShare?onShare(data?.agent,customSkills):setShare(true)}><Share2 size={17}/></StudioButton></div>
    <p className={s.description}>{agent?.config.description||"协助完成当前会话任务。"}</p>
    {!overrideData&&current?.error&&<p className={s.empty}>智能体资料暂未连接。<button type="button" onClick={()=>setRevision(value=>value+1)}>重试</button></p>}
    <div className={s.tabs} role="tablist" aria-label="智能体能力">{tabs.map(([key,label])=><button type="button" key={key} role="tab" id={`${id}-${key}`} aria-selected={activeTab===key} aria-controls={`${id}-panel`} tabIndex={activeTab===key?0:-1} onClick={()=>setTab(key)} onKeyDown={event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const index=tabs.findIndex(item=>item[0]===key),next=event.key==='Home'?tabs[0]:event.key==='End'?tabs[tabs.length-1]:tabs[(index+(event.key==='ArrowRight'?1:tabs.length-1))%tabs.length];setTab(next[0]);document.getElementById(`${id}-${next[0]}`)?.focus();}}>{label}</button>)}</div>
    <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${activeTab}`} className={s.content}>
      {activeTab==='skills'&&<>{pin.error&&<p role="alert" className={s.empty}>固定技能暂未加载。<button type="button" onClick={pin.retry}>重试</button></p>}{pin.pinned&&<div className={s.pinnedRule}><Pin size={14}/><div><small>本会话优先规则</small><button type="button" onClick={()=>viewSkill(pin.pinned!)}>{pin.pinned.name}</button>{pin.pinned.unavailable&&<span>技能已不可用，请更换或取消固定</span>}</div><Hint content="取消固定"><button type="button" className={s.unpin} aria-label="取消本会话固定技能" disabled={pinLocked} onClick={()=>void togglePin(null)}><PinOff size={14}/></button></Hint></div>}<section className={s.group} aria-label="平台内置技能"><h3>平台内置技能</h3>{skillList(builtins)}</section><section className={s.group} aria-label="自定义技能"><div className={s.heading}><h3>自定义</h3><div className={s.skillHeadingActions}>{onPrompt&&<button type="button" className={s.organizeSkill} onClick={()=>onPrompt(ORGANIZE_SKILL_PROMPT)}><MessageSquarePlus size={13}/>从对话整理技能</button>}<SkillImportButton token={localMode?"":token} agentId={agentId} sessionId={sessionId} onImported={skillImported}/></div></div>{customSkills.length?skillList(customSkills):<p className={s.empty}>想留下你的工作方式，直接在对话里说「创建技能」。</p>}</section></>}
      {activeTab==='tools'&&<section className={s.group} aria-label="连接器"><div className={s.heading}><h3>连接器</h3>{onPrompt&&<ExpertConnectorPicker token={overrideData?"":token} onPrompt={onPrompt} connectedNames={(data?.mcps||[]).filter(item=>!item.config?.needs_setup&&item.enabled!==false&&item.config?.connected!==false).map(item=>item.name)}/>}</div>{!data?.mcps.length?<p className={s.empty}>暂无连接器，可添加已有工具或自定义连接方式。</p>:data.mcps.map(item=>{const connected=!item.config?.needs_setup&&item.enabled!==false&&item.config?.connected!==false;return <div key={item.id} className={s.connector}><strong>{item.name}</strong>{connected?<span className={s.connected}>已连接</span>:<button type="button" disabled={!onPrompt} onClick={()=>onPrompt?.(buildConnectorPrompt(`工具：${item.name}\n连接方式：${item.content||item.config?.description||'请引导我完成该工具的授权与连接。'}`))}>连接</button>}</div>;})}</section>}
      {activeTab==='memory'&&memoryVisible&&<TeamMemoryPanel data={memoryState} onPrompt={onPrompt} onReview={reviewMemory}/>}
      {activeTab==='automation'&&<section className={s.group} aria-label="定时任务"><h3>定时任务</h3>{!schedules.length?<StudioButton className={s.createSchedule} disabled={!onPrompt} onClick={()=>onPrompt?.(CREATE_SCHEDULE_PROMPT)}><Clock3 size={16}/><span>创建定时任务</span><ChevronRight size={15}/></StudioButton>:schedules.map(item=>{const paused=isSchedulePaused(item);return <div className={s.scheduleRow} key={item.id}><div><strong title={item.name}>{item.name}</strong><p>{scheduleFrequency(item)}{paused&&<span className={s.paused}>已暂停</span>}</p></div><div className={s.hoverActions}><button type="button" disabled={!!busy} aria-label={`编辑 ${item.name}`} onClick={()=>void act(item,'edit')}><Pencil size={13}/><span>编辑</span></button><button type="button" disabled={!!busy} aria-label={`删除 ${item.name}`} onClick={()=>setDeleting(item)}><Trash2 size={13}/><span>删除</span></button><button type="button" disabled={!!busy} aria-label={`${paused?'启用':'暂停'} ${item.name}`} onClick={()=>void act(item,paused?'enable':'pause')}>{paused?<Play size={13}/>:<Pause size={13}/>}<span>{paused?'启用':'暂停'}</span></button></div></div>;})}</section>}
    </div>
    {share&&agent&&<AgentShareDialog token={token} agent={agent} onClose={()=>setShare(false)}/>}
    {editing&&<FormDialog title="编辑定时任务" onClose={()=>setEditing(null)} busy={!!busy}><form onSubmit={event=>{event.preventDefault();if(busy||!editing.name.trim()||!editing.frequency.trim())return;setBusy(editing.item.id);void Promise.resolve(onScheduleAction?.({...editing.item,name:editing.name.trim(),config:{...editing.item.config,frequency:undefined,time:undefined,description:editing.frequency.trim()}},'edit')).then(()=>{setEditing(null);toast.success('定时任务已更新。');}).catch(cause=>toast.error(cause instanceof Error?cause.message:'更新失败，请重试。')).finally(()=>setBusy(''));}}><div className={s.editBody}><label>任务名称<input aria-label="任务名称" required maxLength={100} value={editing.name} onChange={event=>setEditing({...editing,name:event.target.value})}/></label><label>执行频率<input aria-label="执行频率" required placeholder="例如：每天早上 8 点" value={editing.frequency} onChange={event=>setEditing({...editing,frequency:event.target.value})}/></label></div><FormDialogFooter><button type="button" className={f.secondaryButton} disabled={!!busy} onClick={()=>setEditing(null)}>取消</button><button type="submit" className={f.primaryButton} disabled={!!busy||!editing.name.trim()||!editing.frequency.trim()}>{busy?'保存中…':'保存'}</button></FormDialogFooter></form></FormDialog>}
    <AlertDialog.Root open={!!deleting} onOpenChange={open=>{if(!open&&!busy)setDeleting(null);}}><AlertDialog.Portal><AlertDialog.Overlay className="studio-dialog-overlay"/><AlertDialog.Content className="studio-confirm"><AlertDialog.Title>删除定时任务？</AlertDialog.Title><AlertDialog.Description>{deleting?.name}，删除后将停止后续执行。</AlertDialog.Description><div><AlertDialog.Cancel asChild><button type="button" className={f.secondaryButton} disabled={!!busy}>取消</button></AlertDialog.Cancel><button type="button" className={f.primaryButton} disabled={!!busy} onClick={()=>deleting&&void act(deleting,'delete')}>{busy?'删除中…':'删除'}</button></div></AlertDialog.Content></AlertDialog.Portal></AlertDialog.Root>
  </div>;
}
