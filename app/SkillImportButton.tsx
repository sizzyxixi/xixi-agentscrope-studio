"use client";
import { useRef, useState } from 'react';
import { LoaderCircle, Plus } from 'lucide-react';
import { Hint } from '@/components/hero-ui/tooltip';
import { useToast } from '@/components/OperationFeedback';
import { consoleApi } from '@/lib/console-api';
import { bytesToBase64, MAX_SKILL_UPLOAD, parseLocalSkill, type ImportedSkill } from './skill-import';
import s from './expert-connector-picker.module.css';
export function SkillImportButton({token,agentId,sessionId,onImported}:{token:string;agentId:string;sessionId?:string;onImported:(skill:ImportedSkill)=>void}){
 const input=useRef<HTMLInputElement>(null),processing=useRef(false),toast=useToast();const [busy,setBusy]=useState(false);
 async function upload(file:File){
  if(processing.current)return;processing.current=true;setBusy(true);
  try{if(!/\.(md|zip)$/i.test(file.name))throw new Error('仅支持导入.md文件或.zip技能包。');if(!file.size||file.size>MAX_SKILL_UPLOAD)throw new Error('技能文件不能为空，且不能超过5MB。');const bytes=new Uint8Array(await file.arrayBuffer()),encoded=bytesToBase64(bytes);let skill:ImportedSkill;
   if(token)skill=(await consoleApi<{resource:ImportedSkill}>(token,'skills/import','POST',{agent_id:agentId,session_id:sessionId,filename:file.name,data:encoded})).resource;
   else{let parsed;try{parsed=await parseLocalSkill(file.name,bytes);}catch(error){throw new Error(error instanceof Error&&error.message?error.message:'无法读取技能文件。');}skill={id:`imported-skill-${crypto.randomUUID()}`,name:parsed.name,content:parsed.content,config:{origin:'user'},importFile:{filename:file.name,data:encoded}};}
   onImported(skill);toast.success(`已导入「${skill.name}」。`);
  }catch(error){toast.error(error instanceof Error?error.message:'技能导入失败，请重试。');}finally{processing.current=false;setBusy(false);if(input.current)input.current.value='';}
 }
 return <><input ref={input} type="file" hidden accept=".md,.zip" aria-label="选择技能文件" onChange={event=>{const file=event.target.files?.[0];if(file)void upload(file);}}/><Hint content="上传技能"><button type="button" className={s.addButton} title="上传技能" aria-label="上传技能" disabled={busy} onClick={()=>input.current?.click()}>{busy?<LoaderCircle size={14}/>:<Plus size={15}/>}</button></Hint></>;
}
