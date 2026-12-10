"use client";
import { useEffect, useRef, useState } from "react";
import { Building2, ChevronDown, Clock3, Link2 } from "lucide-react";
import { FormDialog, FormDialogFooter, formDialogClasses as f } from "@/components/hero-ui/form-dialog";
import { AlertDialog } from "@/components/hero-ui/dialog";
import { consoleApi } from "@/lib/console-api";
import { useToast } from "@/components/OperationFeedback";
import type { AgentProfile } from "./AgentEditor";
import { AgentShareAccess, AgentShareIdentity } from "./AgentShareAccess";
import { AgentShareReviewDetails } from "./AgentShareReviewDetails";
import { shareAccessSignature, sharePrimaryLabel, shareValidation, type AccessScope } from "./agent-share-state";
import { isBuiltinSkill } from "./agent-experience-data";
import s from "./agent-sharing.module.css";

type Team = { id: string; name: string; role: string };
type Member = { id: string; username: string; role: string };
type Resource = { id: string; name: string; kind?: string; builtin?:boolean; config?: { _team_resource?: string; session_id?:string; source?:string; package?:string; origin?:string } };
type Review = { id: string; name: string; source_id: string; release_id?: string; status: string; owner_vote: string | null; admin_vote: string | null; can_owner_review: boolean; can_admin_review: boolean; resources: Resource[]; documents: Resource[] };
type Data = { skills: Resource[]; mcps: Resource[]; knowledge: Resource[]; memories: Resource[]; schedules: Resource[] };
type Settings = { access_scope: AccessScope; share_invites: string[]; can_manage: boolean; owner_id: string; owner_name: string; current_user_id: string; source_id: string; team: Team | null; release_id: string | null };
type ShareLink = { kind: "platform" | "release" | "request"; id: string; status: string };
const initialScope = (agent: AgentProfile): AccessScope => agent.config._access_scope || (agent.config._team_agent_id ? "team" : "only_you");

export function AgentShareDialog({ token, agent, onClose, onChanged, mode = "share", sessionId }: { sessionId?:string; token: string; agent: AgentProfile; onClose: () => void; onChanged?: () => void; mode?: "share" | "contribute" | "reviews" }) {
  const toast = useToast();
  const [current, setCurrent] = useState(agent);
  const [settings, setSettings] = useState<Settings>();
  const [data, setData] = useState<Data>();
  const [members, setMembers] = useState<Member[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewLoading,setReviewLoading]=useState(true),[reviewError,setReviewError]=useState("");
  const [scope, setScope] = useState<AccessScope>(initialScope(agent));
  const [invites, setInvites] = useState<string[]>(agent.config._share_invites || []);
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [baseline, setBaseline] = useState(shareAccessSignature(initialScope(agent), agent.config._share_invites || []));
  const [assetsBaseline, setAssetsBaseline] = useState("{}");
  const [loading, setLoading] = useState(true), [resourceLoading, setResourceLoading] = useState(true), [memberLoading, setMemberLoading] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [resourceError, setResourceError] = useState(""), [memberError, setMemberError] = useState("");
  const [revision, setRevision] = useState(0), [memberRevision, setMemberRevision] = useState(0);
  const [showReviews, setShowReviews] = useState(mode === "reviews"), [openedReview, setOpenedReview] = useState("");
  const [copiedLink, setCopiedLink] = useState(""), [discard, setDiscard] = useState(false), [showTeamCreate, setShowTeamCreate] = useState(false), [teamName, setTeamName] = useState("");
  const processing = useRef(false);
  const selectionInitialized = useRef(false);
  const edited = useRef(false);
  const [linkPending,setLinkPending]=useState(false);
  const [platformRequestId,setPlatformRequestId]=useState('');
  const savedAccess = useRef(baseline);
  const contribution = mode === "contribute";
  const team = settings?.team;
  const published = !!settings?.release_id || !!current.config._team_agent_id;
  const canManage = settings?.can_manage ?? false;
  const signature = shareAccessSignature(scope, invites);
  const dirty = signature !== baseline || JSON.stringify(selected) !== assetsBaseline;
  const validation = shareValidation(scope, invites, !!team);
  const relevantReviews = reviews.filter(item => item.id===platformRequestId || item.source_id === (settings?.source_id || current.id) || (!!settings?.release_id && item.release_id === settings.release_id));
  const latestReview = relevantReviews.find(item => item.status === "pending") || relevantReviews[0];
  const pending = latestReview?.status === "pending" || linkPending;
  const primaryLabel = sharePrimaryLabel({ contribution, published, scope, dirty, pending });
  const selectedCount = Object.values(selected).reduce((sum, ids) => sum + ids.length, 0);
  const close = () => { if (busy) return; if (dirty && !showReviews) setDiscard(true); else onClose(); };

  useEffect(() => {
    const controller = new AbortController();
    const read = <T,>(path: string) => consoleApi<T>(token, path, "GET", undefined, controller.signal);
    void read<Settings>(`agents/${encodeURIComponent(current.id)}/share-settings`).then(result => {
      if (controller.signal.aborted) return;
      setSettings(result); if(result.team)setMemberLoading(true); if(!edited.current){setScope(result.access_scope);setInvites(result.share_invites);}
      const next = shareAccessSignature(result.access_scope, result.share_invites); setBaseline(next); savedAccess.current = next;
      setError(""); setLoading(false);
    }).catch(cause => { if (!controller.signal.aborted) { setError(cause.message); setLoading(false); } });
    void Promise.all([read<Data>(`agents/${encodeURIComponent(current.id)}/expert`), ...((contribution||current.builtin) ? [read<{resources: Resource[]}>("resources")] : [])]).then(([expert, all]) => {
      if (controller.signal.aborted) return;
      const available = all ? { ...expert, skills: all.resources.filter(item => item.kind === "skill" && !item.config?._team_resource), mcps: all.resources.filter(item => item.kind === "mcp" && !item.config?._team_resource) } : expert;
      available.skills=available.skills.filter(item=>!isBuiltinSkill(item));
      available.memories=available.memories.filter(item=>!!sessionId&&item.config?.session_id===sessionId);
      setData(available); setResourceError("");
      const defaults: Record<string,string[]> = { skill_ids: available.skills.map(item => item.id), mcp_ids: current.builtin?[]:available.mcps.map(item => item.id) };
      if(!selectionInitialized.current){setSelected(defaults);setAssetsBaseline(JSON.stringify(defaults));selectionInitialized.current=true;} setResourceLoading(false);
    }).catch(cause => { if (!controller.signal.aborted) { setResourceError(cause.message); setResourceLoading(false); } });
    void read<{requests: Review[]}>("team-agent-requests").then(result => { if (!controller.signal.aborted) {setReviews(result.requests);setReviewError("");setReviewLoading(false);} }).catch(cause => {if(!controller.signal.aborted){setReviewError(cause.message);setReviewLoading(false);}});
    return () => controller.abort();
  }, [token, current.id, current.config._team_agent_id, revision, contribution, sessionId, current.builtin]);

  useEffect(() => {
    if (!team) return;
    const controller = new AbortController();
    void consoleApi<{members: Member[]}>(token, `teams/${encodeURIComponent(team.id)}/members`, "GET", undefined, controller.signal).then(result => { if (!controller.signal.aborted) { setMembers(result.members); setMemberError(""); setMemberLoading(false); } }).catch(cause => { if (!controller.signal.aborted) { setMemberError(cause.message); setMemberLoading(false); } });
    return () => controller.abort();
  }, [token, team, memberRevision]);

  async function run(action: () => Promise<void>) {
    if (processing.current) return;
    processing.current = true; setBusy(true); setError("");
    try { await action(); } catch (cause) { setError(cause instanceof Error ? cause.message : "操作失败，请重试。"); }
    finally { processing.current = false; setBusy(false); }
  }
  function reload() { setLoading(true); setResourceLoading(true); setRevision(value => value + 1); }
  function changeScope(next: AccessScope) { edited.current=true; setScope(next); setCopiedLink(""); }
  function toggleMember(name: string) { setInvites(previous => scope!=="invited"?[...new Set([...previous,name])]:previous.includes(name)?previous.filter(item=>item!==name):[...previous,name]); changeScope("invited"); }
  const payload = () => ({ team_id: team?.id, access_scope:scope, share_invites:invites, skill_ids: selected.skill_ids || [], mcp_ids: current.builtin?[]:selected.mcp_ids || [], knowledge_ids: [], memory_ids: selected.memory_ids || [], template_ids: [] });
  async function persist() {
    let profile = current;
    if (profile.builtin) { profile = (await consoleApi<{agent: AgentProfile}>(token, `agents/${encodeURIComponent(profile.id)}/clone`, "POST", {})).agent; }
    if (savedAccess.current !== signature || current.builtin) {
      profile = (await consoleApi<{agent: AgentProfile}>(token, `agents/${encodeURIComponent(profile.id)}/access`, "PUT", { access_scope: scope, share_invites: invites })).agent;
      savedAccess.current = signature;
    }
    if(profile.id!==current.id)setCurrent(profile);
    return profile;
  }
  function markSaved() { edited.current=false; setBaseline(signature); setAssetsBaseline(JSON.stringify(selected)); window.dispatchEvent(new Event('agent-sharing-changed')); onChanged?.(); }
  async function submit() {
    if (!contribution && !dirty && (published || scope === "only_you")) { onClose(); return; }
    await run(async () => {
      if (contribution) {
        const result = await consoleApi<{request: Review}>(token, "team-agent-requests", "POST", { ...payload(), agent_id: current.id, release_id: current.config._team_agent_id || settings?.release_id });
        setReviews(previous => [result.request, ...previous.filter(item => item.id !== result.request.id)]); markSaved(); setShowReviews(true); toast.success("新增能力已提交审核。"); return;
      }
      if(current.builtin){if(scope==='only_you'){onClose();return;}await generatePlatformShare();return;}
      const profile = await persist();
      if (!published && scope !== "only_you") {
        const result = await consoleApi<{request: Review}>(token, "team-agent-requests", "POST", { ...payload(), agent_id: profile.id });
        setReviews(previous => [result.request, ...previous.filter(item => item.id !== result.request.id)]); toast.success("已提交共享审核，通过后所选成员即可使用。");
      } else toast.success("访问权限已保存。");
      markSaved();
    });
  }
  async function generatePlatformShare(){
    const result=await consoleApi<ShareLink>(token,`agents/${encodeURIComponent(current.id)}/share-link`,'POST',payload());
    const link=new URL('/',window.location.origin);link.searchParams.set(result.kind==='request'?'agent-share':'agent-release',result.id);setCopiedLink(link.toString());setLinkPending(result.status==='pending');setPlatformRequestId(result.id);markSaved();
    if(result.kind==='request'){const review=await consoleApi<{request:Review}>(token,`team-agent-requests/${encodeURIComponent(result.id)}`);setReviews(previous=>[review.request,...previous.filter(item=>item.id!==review.request.id)]);}
    toast.success('个人技能已提交共享审核。');return link.toString();
  }
  async function copyLink() {
    await run(async () => {
      if(current.builtin){const url=await generatePlatformShare();try{await navigator.clipboard.writeText(url);}catch{setError('链接已生成，自动复制失败，请手动复制。');}return;}
      const profile = canManage ? await persist() : current;
      const result = await consoleApi<ShareLink>(token, `agents/${encodeURIComponent(profile.id)}/share-link`, "POST", payload());
      const link = new URL("/", window.location.origin); link.searchParams.set({platform:"platform-agent", release:"agent-release", request:"agent-share"}[result.kind], result.id);
      setCopiedLink(link.toString()); markSaved();
      setLinkPending(result.status === "pending");
      if (result.kind === "request") void consoleApi<{request: Review}>(token, `team-agent-requests/${encodeURIComponent(result.id)}`).then(review => setReviews(previous => [review.request, ...previous.filter(item => item.id !== review.request.id)])).catch(()=>{});
      try { await navigator.clipboard.writeText(link.toString()); toast.success(result.status === "approved" ? "分享链接已复制。" : "链接已复制，审核通过后生效。"); }
      catch { setError("链接已生成，自动复制失败，请在下方手动复制。"); }
    });
  }
  const canAct = contribution || canManage || !!current.builtin;
  const disabled = busy || loading || !canAct;
  const needsAssets = contribution || (!published && scope !== "only_you");
  const canSubmit = !(scope!=='only_you'&&current.builtin&&!selected.skill_ids?.length) && !disabled && (!needsAssets || (!resourceLoading && !resourceError)) && (!validation || scope === "only_you") && (!contribution || selectedCount > 0) && !(pending && !dirty && !published);
  return <><FormDialog title={showReviews ? "共享审核" : contribution ? "新增共享能力" : "分享智能体"} onClose={close} busy={busy} className={s.dialog}>
    <div className={s.body}>
      {!showReviews&&!contribution&&<AgentShareIdentity agent={current}/>}
      {error && <div className={s.error} role="alert">{error}<button type="button" onClick={reload}>重新加载</button></div>}
      {showReviews ? <>
        {reviewLoading && <div className={s.empty} role="status">正在读取审核申请…</div>}{reviewError && <div className={s.error} role="alert">审核申请读取失败<button type="button" onClick={()=>{setReviewLoading(true);reload();}}>重试</button></div>}{!reviewLoading && !reviewError && !relevantReviews.length && <div className={s.empty}>暂无该智能体的共享申请。</div>}
        {relevantReviews.map(review => <section key={review.id} className={s.reviewCard}><div className={s.reviewTitle}><strong>{review.name}</strong><span data-status={review.status}>{review.status === "approved" ? "已通过" : review.status === "rejected" ? "已驳回" : "待审核"}</span></div><button type="button" className={s.textButton} aria-expanded={openedReview === review.id} onClick={() => setOpenedReview(previous => previous === review.id ? "" : review.id)}>查看共享内容<ChevronDown size={14}/></button>{openedReview === review.id && <AgentShareReviewDetails token={token} requestId={review.id}/>}{(["owner","admin"] as const).map(role => <div className={s.voteRow} key={role}><span>{role === "owner" ? "Owner" : "管理员"}</span><small>{review[`${role}_vote`] === "approved" ? "已通过" : review[`${role}_vote`] === "rejected" ? "已驳回" : "待审核"}</small>{review.status === "pending" && !review[`${role}_vote`] && review[`can_${role}_review`] && <>{(["approved","rejected"] as const).map(decision => <button type="button" key={decision} disabled={busy} className={s.textButton} onClick={() => void run(async () => { const result = await consoleApi<{request: Review}>(token, `team-agent-requests/${review.id}/review`, "POST", {role,decision}); setReviews(previous => previous.map(item => item.id === review.id ? result.request : item));setLinkPending(false); onChanged?.(); })}>{decision === "approved" ? "通过" : "驳回"}</button>)}</>}</div>)}</section>)}
      </> : <>
        {!contribution&&<AgentShareAccess teamName={team?.name} ownerName={settings?.owner_name||"我"} ownerId={settings?.owner_id} ownerIsYou={settings?.owner_id===settings?.current_user_id} scope={scope} invites={invites} members={members} disabled={disabled} loading={memberLoading} error={memberError} onRetry={()=>{setMemberLoading(true);setMemberRevision(value=>value+1);}} onScope={changeScope} onToggleMember={toggleMember}/>}
        {loading && <div className={s.notice} role="status"><Clock3 size={16}/>正在读取共享设置…</div>}
        {!loading && !team && <div className={s.notice}><Building2 size={17}/><div><strong>加入企业后即可共享给成员</strong><p>当前仅你可用。</p>{!showTeamCreate ? <button type="button" className={s.textButton} onClick={() => setShowTeamCreate(true)}>创建企业团队</button> : <form className={s.createTeam} onSubmit={event => { event.preventDefault(); void run(async () => { await consoleApi(token,"teams","POST",{name:teamName.trim()}); setShowTeamCreate(false); reload(); }); }}><input aria-label="企业名称" placeholder="输入企业名称" maxLength={80} value={teamName} onChange={event => setTeamName(event.target.value)}/><button type="submit" disabled={busy || !teamName.trim()}>创建</button></form>}</div></div>}
        {!loading&&validation&&scope!=="only_you"&&<p className={s.validation} role="status">{validation}</p>}
        {pending&&!contribution&&<div className={s.compactStatus}><Clock3 size={14}/><span>待审核</span><button type="button" className={s.textButton} onClick={()=>setShowReviews(true)}>查看审核</button></div>}
        {latestReview?.status==='rejected'&&!published&&<p className={s.validation}>共享申请已驳回</p>}
        {resourceLoading?<p className={s.help} role="status">正在加载…</p>:resourceError?<p className={s.validation} role="alert">内容加载失败<button type="button" className={s.textButton} onClick={reload}>重试</button></p>:!contribution&&!!data?.memories.length&&<div className={s.memoryOption}><label><input type="checkbox" disabled={busy||!canAct||published} checked={!!selected.memory_ids?.length} onChange={event=>{edited.current=true;setCopiedLink('');setSelected(previous=>({...previous,memory_ids:event.target.checked?data.memories.map(item=>item.id):[]}));}}/>附带当前会话记忆</label></div>}
        {copiedLink&&<label className={s.linkBox}><input aria-label="分享链接" readOnly value={copiedLink} onFocus={event=>event.currentTarget.select()}/></label>}

      </>}
    </div>
    <FormDialogFooter className={s.footer}>
      {!showReviews&&!contribution&&<button type="button" className={s.copyLink} disabled={busy||loading||scope==='only_you'||!!validation||resourceLoading||!!resourceError||!!current.builtin&&!selected.skill_ids?.length} onClick={()=>void copyLink()}><Link2 size={15}/>{busy?'处理中…':'复制链接'}</button>}
      {showReviews&&<button type="button" className={s.textButton} disabled={busy} onClick={()=>setShowReviews(false)}>返回分享</button>}
      <div className={s.footerRight}>{!showReviews && <button type="button" className={s.textButton} disabled={busy} onClick={close}>取消</button>}{!showReviews ? <button type="button" className={f.primaryButton} disabled={canAct ? !canSubmit : busy || loading} onClick={() => canAct ? void submit() : onClose()}>{busy ? "处理中…" : canAct ? primaryLabel : "完成"}</button> : <button type="button" className={f.primaryButton} disabled={busy} onClick={onClose}>完成</button>}</div>
    </FormDialogFooter>
  </FormDialog>
  <AlertDialog.Root open={discard} onOpenChange={setDiscard}><AlertDialog.Portal><AlertDialog.Overlay className={`studio-dialog-overlay ${s.discardOverlay}`}/><AlertDialog.Content className={`studio-confirm ${s.discardDialog}`}><AlertDialog.Title>放弃尚未保存的修改？</AlertDialog.Title><AlertDialog.Description>保留上次保存的设置。</AlertDialog.Description><div><AlertDialog.Cancel asChild><button type="button" className={f.secondaryButton}>继续编辑</button></AlertDialog.Cancel><button type="button" className={f.primaryButton} onClick={onClose}>放弃修改</button></div></AlertDialog.Content></AlertDialog.Portal></AlertDialog.Root>
  </>;
}
