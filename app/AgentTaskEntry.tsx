"use client";
import { useEffect, useState } from 'react';
import {useRouter} from 'next/navigation';
import { ArrowRight, Globe2, Store, RotateCcw } from 'lucide-react';
import { agentOnboardingStorageKey } from '@/lib/agent-task-entry';
import { emptyGuideProfile, type GuideProfile } from '@/lib/new-user-guide';
import { StudioButton } from './StudioControls';
import s from './new-user-guide.module.css';
export function AgentTaskEntry({accountId,onStart,onUnopened,editingProfile,onProfileSave}:{accountId:string;onStart:(profile?:GuideProfile|null)=>void;onUnopened?:()=>void;editingProfile?:GuideProfile;onProfileSave?:(profile:GuideProfile)=>void}){
 const router=useRouter();
 const [completed,setCompleted]=useState(false);
 useEffect(()=>{const id=requestAnimationFrame(()=>{try{setCompleted(!!JSON.parse(localStorage.getItem(agentOnboardingStorageKey(accountId))||'null')?.completed);}catch{}});return()=>cancelAnimationFrame(id);},[accountId]);
 const choose=(opened:boolean)=>{
  const profile={...emptyGuideProfile(),stage:opened?'已开店，期待出单':'还未开店'};
  if(editingProfile){onProfileSave?.(profile);return;}
  try{localStorage.setItem(agentOnboardingStorageKey(accountId),JSON.stringify({completed:true,profile}));}catch{}
  try{const key=`moonclaw-quick-start-v2:${accountId}`;localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)||'{}'),hidden:false}));}catch{}
  setCompleted(true);
  if(opened)onStart(profile);else if(onUnopened)onUnopened();else router.push('/new-user-guide/examples/undecided');
 };
 return <section className={s.root} aria-label="新用户指引"><header className={s.choiceHeading}><h1>新用户指引</h1>{completed&&<StudioButton onClick={()=>setCompleted(false)}><RotateCcw size={15}/>重新演示</StudioButton>}</header><div className={s.choiceIntro}><h2>你目前是否已经开店？</h2><p>选择你的经营阶段，开始下一步。</p></div><div className={s.choices}>{[{title:'未开店',description:'了解开店流程，找到适合自己的经营方向',icon:Globe2,opened:false},{title:'已开店',description:'连接店铺，从选品、刊登到商品内容制作',icon:Store,opened:true}].map(({title,description,icon:Icon,opened})=><StudioButton key={title} className={s.choiceCard} onClick={()=>choose(opened)}><Icon size={28}/><strong>{title}</strong><span>{description}</span><ArrowRight size={19}/></StudioButton>)}</div></section>;
}
