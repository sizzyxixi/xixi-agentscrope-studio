"use client";

import Image from 'next/image';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {ArrowLeft,ArrowRight,ArrowUp,Sparkles} from 'lucide-react';
import {StudioButton,StudioTextarea} from './StudioControls';
import {guideConversationExamples,guideExamplePlatforms,businessManagerQr,learningGuideNextSteps,type GuideExampleMessage} from './guide-conversation-data';
import type {GuideExampleKind} from '../lib/guide-experiences';
import s from './guide-experiences.module.css';

export function GuideConversationExample({kind,onBack,onHome}:{kind:GuideExampleKind;onBack:()=>void;onHome:()=>void}){
 const example=guideConversationExamples[kind];
 const managerPlatform=kind==='targeted'?'TikTok Shop 和 Temu':'TikTok';
 const [input,setInput]=useState('');
 const [continuation,setContinuation]=useState<GuideExampleMessage[]>([]);
 const end=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(continuation.length)end.current?.scrollIntoView({block:'end',behavior:'smooth'});},[continuation]);
 const appendTurn=(text:string,reply:string,nextSteps?:string[])=>{
  setContinuation(previous=>[...previous,{role:'user',text},{role:'assistant',text:reply,nextSteps}]);
 };
 const chooseNextStep=(id:string)=>{
  const step=learningGuideNextSteps.find(item=>item.id===id);
  if(step)appendTurn(step.prompt,step.reply,learningGuideNextSteps.filter(item=>item.id!==id).map(item=>item.id));
 };
 const send=(event?:FormEvent)=>{
  event?.preventDefault();
  const text=input.trim();
  if(!text)return;
  const step=kind==='learning'?learningGuideNextSteps.find(item=>item.prompt===text):undefined;
  appendTurn(text,step?.reply??(kind==='learning'?'可以，我们从你的情况出发。你目前有什么货源、熟悉哪些类目，每周能投入多少时间？了解这些后，我可以继续帮你梳理商品方向、目标市场或开店准备。':`我们可以继续准备 ${managerPlatform} 的入驻资料。请告诉我企业注册地、主营类目和现有履约安排，我会帮你梳理需要向第三方平台经理确认的问题。`),kind==='learning'?learningGuideNextSteps.map(item=>item.id):undefined);
  setInput('');
 };
 return <section className={s.example} aria-label="新用户对话示例">
  <header className={s.exampleHeader}>
   <StudioButton onClick={onBack}><ArrowLeft size={15}/>新用户指引</StudioButton>
   <div><strong>{example.title}</strong><span>{example.subtitle}</span></div>
   <StudioButton onClick={onHome}>店铺经营<ArrowRight size={15}/></StudioButton>
  </header>

  <div className={s.exampleScroll}>
   <div className={s.exampleBody}>
    <p className={s.exampleLabel}>{kind==='learning'?'对话示例 · 认识跨境经营与可用能力':'对话示例 · 开店政策按目标站点与主体核实'}</p>
    {[...example.messages,...continuation].map((message,i)=><article className={message.role==='user'?s.userMessage:s.assistantMessage} key={i} aria-label={message.role==='user'?'用户输入':'AI 回复'}>
     {message.role==='assistant'&&<div className={s.author}><Sparkles size={15}/>MoonClaw 助手</div>}
     <div className={s.markdown}><Markdown remarkPlugins={[remarkGfm]} components={{a:props=><a {...props} target="_blank" rel="noopener noreferrer"/>}}>{message.text}</Markdown></div>
     {message.nextSteps&&<div className={s.nextStepActions} role="group" aria-label="下一步指引">{message.nextSteps.map(id=>{
      const step=learningGuideNextSteps.find(item=>item.id===id);
      return step&&<StudioButton key={id} onClick={()=>chooseNextStep(id)}>{step.title}<ArrowRight size={16}/></StudioButton>;
     })}</div>}
     {message.managers&&<div className={s.managerGrid}>{message.managers.map(id=>{
      const manager=guideExamplePlatforms.find(item=>item.id===id)!;
      return <div className={s.manager} key={id}>
       <Image src={businessManagerQr} alt={`${manager.managerPlatform} 平台经理入驻咨询二维码`} width={180} height={180} unoptimized/>
       <div><span>第三方 · {manager.name} 平台经理</span><strong>联系 {manager.managerPlatform} 平台经理入驻</strong><p>咨询入驻条件、资料准备与开店流程。</p></div>
      </div>;
     })}</div>}
    </article>)}
    <div ref={end}/>
   </div>
  </div>
  <div className={s.exampleComposerDock}>
   <form className={s.exampleComposer} aria-label="对话输入框" onSubmit={send}>
    <StudioTextarea aria-label="对话消息" placeholder="发送消息…" value={input} onChange={event=>setInput(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();send();}}}/>
    <div><span><Sparkles size={15}/>MoonClaw 助手</span><StudioButton type="submit" aria-label="发送消息" disabled={!input.trim()}><ArrowUp size={18}/></StudioButton></div>
   </form>
  </div>
 </section>;
}
