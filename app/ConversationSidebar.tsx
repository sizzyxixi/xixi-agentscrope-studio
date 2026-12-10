"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Files, UserRound, Maximize2, Minimize2, PanelRightClose, FileText, X } from "lucide-react";
import { useConversationDocuments } from "./ConversationDocuments";
import { KnowledgeDocumentReader } from "./KnowledgeDocumentReader";
import { clampSidebarWidth, sidebarWidthBounds } from "./conversation-sidebar-size";
import s from "./conversation-workspace.module.css";
export type ConversationPanelTab = "artifacts" | "expert";
export function useConversationPanel(key: string) {
  const [open,setOpen]=useState(false);
  const [tab,setTab]=useState<ConversationPanelTab>("artifacts");
  useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem(`conversation-panel-v2:${key}`)||"null");if(saved){queueMicrotask(()=>{setOpen(!!saved.open);setTab(saved.tab==="expert"?"expert":"artifacts");});}}catch{}},[key]);
  const change=(nextOpen:boolean,nextTab=tab)=>{setOpen(nextOpen);setTab(nextTab);try{localStorage.setItem(`conversation-panel-v2:${key}`,JSON.stringify({open:nextOpen,tab:nextTab}));}catch{}};
  return {open,tab,toggle:()=>change(!open),show:(next:ConversationPanelTab)=>change(true,next),select:(next:ConversationPanelTab)=>change(open,next),close:()=>change(false)};
}
export function ConversationSidebar({open,tab,onTab,artifacts,expert,width,onWidth,onClose}:{open:boolean;tab:ConversationPanelTab;onTab:(tab:ConversationPanelTab)=>void;artifacts:ReactNode;expert:ReactNode;count?:number;width?:number;onWidth?:(width:number)=>void;onClose?:()=>void}){
  const panelId=useId();
  const [expanded,setExpanded]=useState(false);
  const sidebarRef=useRef<HTMLElement>(null);
  const dragRef=useRef<{pointerId:number;x:number;width:number}|null>(null);
  const [localWidth,setLocalWidth]=useState(420),[availableWidth,setAvailableWidth]=useState(0),[overlay,setOverlay]=useState(false),[dragging,setDragging]=useState(false);
  useEffect(()=>{try{const saved=Number(localStorage.getItem('conversation-sidebar-width'));if(saved>0)queueMicrotask(()=>setLocalWidth(saved));}catch{}},[]);
  useEffect(()=>{if(!open)return;const host=sidebarRef.current?.parentElement;if(!host)return;const observer=new ResizeObserver(()=>{setAvailableWidth(host.clientWidth);setOverlay(window.matchMedia('(max-width:850px)').matches);});observer.observe(host);return()=>observer.disconnect();},[open]);
  useEffect(()=>{if(!dragging)return;const cursor=document.body.style.cursor,selection=document.body.style.userSelect;document.body.style.cursor='col-resize';document.body.style.userSelect='none';return()=>{document.body.style.cursor=cursor;document.body.style.userSelect=selection;};},[dragging]);
  useEffect(()=>{if(!open){dragRef.current=null;queueMicrotask(()=>setDragging(false));}},[open]);
  const requestedWidth=width??localWidth;
  const panelWidth=availableWidth?clampSidebarWidth(requestedWidth,availableWidth,overlay):requestedWidth;
  const bounds=sidebarWidthBounds(availableWidth||960,overlay);
  const changeWidth=(value:number)=>{const next=clampSidebarWidth(value,availableWidth||960,overlay);setLocalWidth(next);onWidth?.(next);try{localStorage.setItem('conversation-sidebar-width',String(next));}catch{}};

  const documents=useConversationDocuments();
  const active=documents?.documents.find(item=>item.id===documents.activeId);
  useEffect(()=>{if(!open||!documents?.activeId)return;const target=document.getElementById(`${panelId}-${documents.activeId}`);target?.scrollIntoView({block:"nearest",inline:"nearest"});target?.focus({preventScroll:true});},[open,documents?.activeId,panelId]);
  if(!open)return null;
  const select=(id:string)=>{if(id==='artifacts'||id==='expert'){documents?.selectDocument(null);onTab(id);}else documents?.selectDocument(id);};
  const ids=['artifacts','expert',...(documents?.documents.map(item=>item.id)||[])];
  const keyboard=(event:React.KeyboardEvent<HTMLElement>,id:string)=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const index=ids.indexOf(id),next=event.key==='Home'?ids[0]:event.key==='End'?ids.at(-1)!:ids[(index+(event.key==='ArrowRight'?1:-1)+ids.length)%ids.length];select(next);document.getElementById(`${panelId}-${next}`)?.focus();};
  return <aside ref={sidebarRef} className={`${s.sidebar} ${expanded?s.expanded:""}`} style={{width:panelWidth}} aria-label="会话侧边栏">
    {!expanded&&<div className={s.resize} role="separator" aria-label="调整侧栏宽度" aria-orientation="vertical" aria-valuemin={bounds.min} aria-valuemax={bounds.max} aria-valuenow={panelWidth} tabIndex={0}
      onKeyDown={event=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();changeWidth(event.key==='Home'?bounds.min:event.key==='End'?bounds.max:panelWidth+(event.key==='ArrowLeft'?20:-20));}}}
      onPointerDown={event=>{if(event.button!==0)return;event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);dragRef.current={pointerId:event.pointerId,x:event.clientX,width:panelWidth};setDragging(true);}}
      onPointerMove={event=>{const drag=dragRef.current;if(drag?.pointerId===event.pointerId)changeWidth(drag.width+drag.x-event.clientX);}}
      onPointerUp={event=>{dragRef.current=null;setDragging(false);if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);}}
      onPointerCancel={()=>{dragRef.current=null;setDragging(false);}} onLostPointerCapture={()=>{dragRef.current=null;setDragging(false);}}/>}

    <div className={s.sidebarHeader}><div className={s.tabs} role="tablist" aria-label="会话侧栏内容">{([['artifacts','产物',Files],['expert','智能体',UserRound]] as const).map(([id,label,Icon])=><button type="button" key={id} id={`${panelId}-${id}`} role="tab" aria-selected={!active&&tab===id} aria-controls={`${panelId}-panel`} tabIndex={!active&&tab===id?0:-1} className={!active&&tab===id?s.active:""} onClick={()=>select(id)} onKeyDown={event=>keyboard(event,id)}><Icon size={15}/>{label}</button>)}
      {documents?.documents.map(item=><div key={item.id} className={`${s.documentTab} ${active?.id===item.id?s.selectedDocument:""}`}><button type="button" role="tab" id={`${panelId}-${item.id}`} aria-selected={active?.id===item.id} aria-controls={`${panelId}-panel`} tabIndex={active?.id===item.id?0:-1} title={item.name} onClick={()=>select(item.id)} onKeyDown={event=>keyboard(event,item.id)}><FileText size={15}/><span>{item.name}</span></button><button type="button" aria-label={`关闭阅读 ${item.name}`} onClick={()=>{const wasActive=documents.activeId===item.id;documents.closeDocument(item.id);if(wasActive)requestAnimationFrame(()=>document.getElementById(`${panelId}-${tab}`)?.focus());}}><X size={13}/></button></div>)}
    </div><div className={s.sidebarActions}><button type="button" aria-label={expanded?"还原侧边栏":"展开侧边栏"} title={expanded?"还原侧边栏":"展开侧边栏"} aria-pressed={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</button>{onClose&&<button type="button" aria-label="关闭会话侧边栏" title="收起侧边栏" onClick={()=>{setExpanded(false);onClose();}}><PanelRightClose size={17}/></button>}</div></div>
    <div className={s.panel} id={`${panelId}-panel`} role="tabpanel" aria-labelledby={`${panelId}-${active?.id||tab}`} tabIndex={0}>{active?<KnowledgeDocumentReader key={active.id} document={active} onBack={()=>select('expert')}/>:tab==='artifacts'?artifacts:expert}</div>
  </aside>;
}
