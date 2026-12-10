"use client";
import {useEffect,useState} from 'react';
import {FormDialog,FormDialogFooter,formDialogClasses as f} from '@/components/hero-ui/form-dialog';
import {consoleApi} from '@/lib/console-api';
import type {IncomingScheduleTemplate} from './ScheduleConsole';
import s from './conversation-workspace.module.css';
export function AgentTemplatesDialog({token,releaseId,onClose,onPrepare}:{token:string;releaseId:string;onClose:()=>void;onPrepare?:(draft:IncomingScheduleTemplate)=>void}){
 const [templates,setTemplates]=useState<{id:string;name:string;content:string}[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState('');
 useEffect(()=>{const c=new AbortController();void consoleApi<{templates:typeof templates}>(token,`team-agents/${releaseId}/templates`,'GET',undefined,c.signal).then(r=>setTemplates(r.templates)).catch(e=>{if(!c.signal.aborted)setError(e.message);});return()=>c.abort();},[token,releaseId]);
 return <FormDialog title="定时任务模板" onClose={onClose} busy={!!busy}><div className={s.shareBody}><p>模板会创建为自己的任务，确认模型、店铺和执行时间后保存，初始保持暂停。</p>{error&&<p role="alert" className={s.error}>{error}</p>}{!templates.length&&!error&&<p>这个智能体没有附带任务模板。</p>}{templates.map(item=><section className={s.contribution} key={item.id}><strong>{item.name}</strong><p>{item.content}</p><button className={f.secondaryButton} disabled={!!busy||!onPrepare} onClick={()=>{setBusy(item.id);void consoleApi<{draft:IncomingScheduleTemplate}>(token,`team-agents/${releaseId}/templates/${item.id}/prepare`,'POST',{}).then(r=>{onPrepare?.(r.draft);onClose();}).catch(e=>setError(e.message)).finally(()=>setBusy(''));}}>用模板创建我的任务</button></section>)}</div><FormDialogFooter><button className={f.secondaryButton} onClick={onClose}>关闭</button></FormDialogFooter></FormDialog>;
}
