"use client";
import { useEffect, useState } from 'react';
import { ArrowLeft, Plus, Search } from 'lucide-react';
import { FormDialog, FormDialogFooter, formDialogClasses as f } from '@/components/hero-ui/form-dialog';
import { Hint } from '@/components/hero-ui/tooltip';
import { consoleApi } from '@/lib/console-api';
import { connectorOptions, type SavedConnector, type ConnectorOption } from './connector-catalog';
import s from './expert-connector-picker.module.css';
export const CONNECTOR_PROMPT_PREFIX='根据提供的连接方式，帮我把这个工具连接进来。';
export function buildConnectorPrompt(connectionBlock:string){return `${CONNECTOR_PROMPT_PREFIX}\n\n${connectionBlock.trim()}`;}
export function ExpertConnectorPicker({token,onPrompt,connectedNames=[]}:{token:string;onPrompt:(prompt:string)=>void;connectedNames?:string[]}){
 const [open,setOpen]=useState(false),[custom,setCustom]=useState(false),[query,setQuery]=useState(''),[method,setMethod]=useState('');
 const [saved,setSaved]=useState<SavedConnector[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState(''),[revision,setRevision]=useState(0);
 useEffect(()=>{if(!open||!token)return;const controller=new AbortController();void consoleApi<{resources:SavedConnector[]}>(token,'resources?kind=mcp','GET',undefined,controller.signal).then(result=>{if(!controller.signal.aborted){setSaved(result.resources);setError('');}}).catch(cause=>{if(!controller.signal.aborted)setError(cause.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});return()=>controller.abort();},[open,token,revision]);
 const options=connectorOptions(saved).filter(item=>`${item.name} ${item.description}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
 function fill(block:string){onPrompt(buildConnectorPrompt(block));setOpen(false);}
 function choose(item:ConnectorOption){fill(item.resourceId?`工具：${item.name}\n连接方式：使用当前账号已保存的连接器配置（ID：${item.resourceId}）。`:`工具：${item.name}\n用途：${item.description}\n连接方式：请引导我完成官方 MCP 的接入与账号授权。`);}
 return <>
   <Hint content="添加连接器"><button type="button" className={s.addButton} aria-label="添加连接器" onClick={()=>{setCustom(false);setQuery('');setMethod('');setError('');setLoading(!!token);setOpen(true);}}><Plus size={15}/></button></Hint>
   {open&&<FormDialog title={custom?'自定义连接器':'添加连接器'} onClose={()=>setOpen(false)} className={s.dialog} headerActions={!custom?<button type="button" className={s.textAction} onClick={()=>setCustom(true)}><Plus size={14}/>自定义连接器</button>:<button type="button" className={s.textAction} onClick={()=>setCustom(false)}><ArrowLeft size={14}/>返回列表</button>}>
    {custom?<form onSubmit={event=>{event.preventDefault();if(method.trim())fill(`连接方式：\n${method.trim()}`);}}><label className={s.customField}>连接方式<textarea autoFocus aria-label="连接方式" rows={6} value={method} maxLength={6000} onChange={event=>setMethod(event.target.value)} placeholder="粘贴工具名称、MCP 配置或接入说明"/></label><FormDialogFooter><button type="button" className={f.secondaryButton} onClick={()=>setCustom(false)}>返回</button><button type="submit" className={f.primaryButton} disabled={!method.trim()}>填入聊天框</button></FormDialogFooter></form>:<div className={s.body}>
      <label className={s.search}><Search size={16}/><input autoFocus aria-label="搜索连接器" placeholder="搜索连接器" value={query} onChange={event=>setQuery(event.target.value)}/></label>
      {loading&&<p className={s.status} role="status">正在加载已保存的连接器…</p>}{error&&<p className={s.status} role="alert">已保存的连接器暂无法加载<button type="button" onClick={()=>{setLoading(true);setRevision(value=>value+1);}}>重试</button></p>}
      <div className={s.grid}>{options.map(item=>{const connected=connectedNames.some(name=>name.toLocaleLowerCase()===item.name.toLocaleLowerCase());return <button type="button" key={item.id} className={s.card} disabled={connected} aria-label={`${connected?'已连接':'添加'} ${item.name}`} onClick={()=>choose(item)}><span aria-hidden="true" className={`${s.logo} ${item.id==='tiktok-business'?s.tiktok:''}`} style={{background:item.id==='tiktok-business'?item.color:`${item.color}10`,color:item.id==='tiktok-business'?'#fff':item.color}}>{item.mark}</span><span className={s.meta}><strong>{item.name}</strong><span>{item.description}</span></span>{connected?<small className={s.connected}>已连接</small>:<span className={s.cardAdd} aria-hidden="true"><Plus size={17}/></span>}</button>;})}</div>
      {!options.length&&<p className={s.empty}>没有找到匹配的连接器</p>}
    </div>}
   </FormDialog>}
 </>;
}
