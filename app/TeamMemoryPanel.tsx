"use client";
import { useRef, useState } from 'react';
import { Check, MessageSquarePlus, X } from 'lucide-react';
import { useToast } from '@/components/OperationFeedback';
import { FormDialog, FormDialogFooter, formDialogClasses as f } from '@/components/hero-ui/form-dialog';
import { TEAM_MEMORY_PROMPT, type TeamMemoryState } from './team-memory-state';
import s from './expert-panel.module.css';
export function TeamMemoryPanel({data,onReview,onPrompt}:{data:TeamMemoryState;onReview?:(id:string,decision:'approved'|'rejected',note?:string)=>Promise<void>|void;onPrompt?:(prompt:string)=>void}){
  const toast=useToast(),processing=useRef(false);
  const [busy,setBusy]=useState(''),[rejecting,setRejecting]=useState(''),[note,setNote]=useState('');
  async function review(id:string,decision:'approved'|'rejected'){
    if(processing.current||!onReview)return;processing.current=true;setBusy(id);
    try{await onReview(id,decision,decision==='rejected'?note.trim():'');setRejecting('');setNote('');toast.success(decision==='approved'?'已写入团队记忆。':'已驳回申请。');}catch(error){toast.error(error instanceof Error?error.message:'操作失败，请重试。');}finally{processing.current=false;setBusy('');}
  }
  if(!data.visible)return null;
  return <section className={s.group} aria-label="团队记忆"><div className={s.heading}><h3>记忆摘要</h3></div>{data.summaries.length?<ul className={s.memoryList}>{data.summaries.map(item=><li key={item.id}>{item.content}</li>)}</ul>:<p className={s.empty}>暂无团队记忆</p>}
    {!!data.requests.length&&<div className={s.memoryRequests}><h3>{data.can_review?'记忆审批':'我的申请'}</h3>{data.requests.map(request=><article key={request.id} className={s.memoryRequest} aria-label={`${request.applicant_name}的记忆申请`}><header><span>{request.applicant_name}</span><small data-status={request.status}>{request.status==='pending'?'待管理员审批':'未通过'}</small></header><p>{request.content}</p>{request.note&&<p className={s.reviewNote}>审批意见：{request.note}</p>}{data.can_review&&request.status==='pending'&&<div className={s.memoryReviewActions}><button type="button" disabled={!!busy||!onReview} onClick={()=>{setRejecting(request.id);setNote('');}}><X size={13}/>驳回</button><button type="button" disabled={!!busy||!onReview} onClick={()=>void review(request.id,'approved')}><Check size={13}/>{busy===request.id?'处理中…':'通过'}</button></div>}</article>)}</div>}
    {onPrompt&&<button type="button" className={s.memoryPrompt} onClick={()=>onPrompt(TEAM_MEMORY_PROMPT)}><MessageSquarePlus size={14}/>从对话整理记忆</button>}
    {rejecting&&<FormDialog title="驳回记忆申请" onClose={()=>{if(!busy)setRejecting('');}} busy={!!busy}><form onSubmit={event=>{event.preventDefault();void review(rejecting,'rejected');}}><label className={s.rejectionReason}>审批意见<textarea aria-label="审批意见" maxLength={500} rows={3} placeholder="填写原因，便于成员补充（可选）" value={note} onChange={event=>setNote(event.target.value)}/></label><FormDialogFooter><button type="button" className={f.secondaryButton} disabled={!!busy} onClick={()=>setRejecting('')}>取消</button><button type="submit" className={f.primaryButton} disabled={!!busy}>{busy?'处理中…':'确认驳回'}</button></FormDialogFooter></form></FormDialog>}
  </section>;
}
