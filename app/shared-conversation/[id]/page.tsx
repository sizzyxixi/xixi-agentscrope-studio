"use client";
import {useEffect,useState} from 'react';
import Link from "next/link";
import {useParams} from 'next/navigation';
import {consoleApi} from '@/lib/console-api';
export default function SharedConversation(){
 const params=useParams<{id:string}>();const [snapshot,setSnapshot]=useState<{title:string;messages:{role:string;content:string}[]}|null>(null),[error,setError]=useState('');
 useEffect(()=>{let token='';try{token=JSON.parse(localStorage.getItem('agentscope-studio-auth-v1')||'null')?.token||'';}catch{}const controller=new AbortController();void consoleApi<typeof snapshot>(token,`conversation-shares/${encodeURIComponent(params.id)}`,'GET',undefined,controller.signal).then(setSnapshot).catch(e=>{if(!controller.signal.aborted)setError(e.message);});return()=>controller.abort();},[params.id]);
 return <main style={{maxWidth:820,margin:'0 auto',padding:32,color:'var(--ink)'}}><Link href="/">返回工作空间</Link>{error?<p role="alert">{error} 请先登录有权访问此企业的账号。</p>:snapshot?<><h1>{snapshot.title}</h1><p>只读会话快照</p>{snapshot.messages.map((message,index)=><article key={index} style={{padding:'20px 0',borderTop:'1px solid var(--line)'}}><strong>{message.role==='user'?'用户':'助手'}</strong><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{message.content}</p></article>)}</>:<p>正在读取分享…</p>}</main>;
}
