"use client";
import { useCallback, useEffect, useRef, useState } from 'react';
import { consoleApi } from '@/lib/console-api';
import { readSkillPin, saveSkillPin, skillPinChanged, type PinnedSkill } from './conversation-skill-pin';
export function useConversationSkillPin({accountId,sessionId,agentId,token}:{accountId:string;sessionId?:string;agentId:string;token:string}){
  const identity=`${accountId}:${sessionId}:${agentId}:${token}`;
  const active=useRef(identity);
  useEffect(()=>{active.current=identity;},[identity]);
  const processing=useRef(false);
  const [result,setResult]=useState<{identity:string;skill:PinnedSkill|null;error?:string}>();
  const [revision,setRevision]=useState(0),[saving,setSaving]=useState(false);
  useEffect(()=>{
    if(!sessionId)return;
    const controller=new AbortController();
    const local=()=>setResult({identity,skill:readSkillPin(accountId,sessionId)});
    if(!token){queueMicrotask(local);window.addEventListener(skillPinChanged,local);return()=>window.removeEventListener(skillPinChanged,local);}
    void consoleApi<{skill:PinnedSkill|null}>(token,`sessions/${encodeURIComponent(sessionId)}/pinned-skill`,'GET',undefined,controller.signal).then(({skill})=>{if(!controller.signal.aborted)setResult({identity,skill});}).catch(cause=>{if(!controller.signal.aborted)setResult({identity,skill:null,error:cause.message});});
    return()=>controller.abort();
  },[identity,accountId,sessionId,token,revision]);
  const setPinned=useCallback(async(skill:PinnedSkill|null)=>{
    if(!sessionId)throw new Error("请先创建会话。");
    if(processing.current)throw new Error("正在保存，请稍后重试。");
    processing.current=true;setSaving(true);
    try{
      if(token){const response=await consoleApi<{skill:PinnedSkill|null}>(token,`sessions/${encodeURIComponent(sessionId)}/pinned-skill`,'PUT',{agent_id:agentId,skill_id:skill?.id??null});if(active.current===identity)setResult({identity,skill:response.skill});}
      else{saveSkillPin(accountId,sessionId,skill);if(active.current===identity)setResult({identity,skill});}
    }finally{processing.current=false;setSaving(false);}
  },[accountId,sessionId,agentId,token,identity]);
  const current=result?.identity===identity?result:undefined;
  return {pinned:current?.skill??null,error:current?.error,loading:!!sessionId&&!current,saving,setPinned,retry:()=>setRevision(value=>value+1)};
}
