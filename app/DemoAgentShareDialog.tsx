"use client";
import { useEffect, useState } from 'react';
import { Link2 } from 'lucide-react';
import { FormDialog, FormDialogFooter, formDialogClasses as f } from '@/components/hero-ui/form-dialog';
import { useToast } from '@/components/OperationFeedback';
import { createShareSnapshot, encodeShareSnapshot, type AgentShareSnapshot } from './agent-experience-data';
import { AgentShareAccess, AgentShareIdentity } from './AgentShareAccess';
import { readDemoShareAccess, saveDemoShareAccess, shareValidation, type AccessScope } from './agent-share-state';
import s from './agent-sharing.module.css';
const members=[{id:'lin',username:'林晓'},{id:'chen',username:'陈晨'},{id:'wang',username:'王悦'}];
export function DemoAgentShareDialog({snapshot,onClose,accountId="guest"}:{snapshot:AgentShareSnapshot;onClose:()=>void;accountId?:string}) {
  const toast=useToast();
  const [memory,setMemory]=useState(false),[link,setLink]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [scope,setScope]=useState<AccessScope>('only_you'),[invites,setInvites]=useState<string[]>([]);
  useEffect(()=>{queueMicrotask(()=>{const access=readDemoShareAccess(accountId,snapshot.agent.id);setScope(access.scope);setInvites(access.invites);});},[accountId,snapshot.agent.id]);
  const save=()=>saveDemoShareAccess(accountId,snapshot.agent.id,{scope,invites});
  const finish=()=>{try{save();toast.success('访问权限已保存。');onClose();}catch{setError('保存失败，请重试。');}};
  const validation=shareValidation(scope,invites,true);
  const change=()=>{setLink('');setError('');};
  const copy=async()=>{if(busy)return;setBusy(true);setError('');try{save();const selected=createShareSnapshot(snapshot.agent,snapshot.skills,snapshot.tools,memory?snapshot.memories:[]);const url=new URL('/agent-share-demo',window.location.origin);url.hash=encodeShareSnapshot(selected);setLink(url.toString());await navigator.clipboard.writeText(url.toString());toast.success('链接已复制。');}catch{setError('复制失败，请手动复制链接。');}finally{setBusy(false);}};
  return <FormDialog title="分享智能体" onClose={onClose} className={s.dialog} busy={busy}>
    <div className={s.body}>
      <AgentShareIdentity agent={snapshot.agent}/>
      <AgentShareAccess teamName="西之月" ownerName="我" members={members} scope={scope} invites={invites} disabled={busy} onScope={next=>{change();setScope(next);}} onToggleMember={name=>{change();setInvites(previous=>scope!=="invited"?[...new Set([...previous,name])]:previous.includes(name)?previous.filter(item=>item!==name):[...previous,name]);setScope('invited');}}/>
      {!!snapshot.memories.length&&<div className={s.memoryOption}><label><input type="checkbox" checked={memory} disabled={busy} onChange={event=>{change();setMemory(event.target.checked);}}/>附带当前会话记忆</label>{memory&&<ul>{snapshot.memories.map(item=><li key={item}>{item}</li>)}</ul>}</div>}
      {validation&&<p className={s.validation} role="status">{validation}</p>}{error&&<p role="alert" className={s.validation}>{error}</p>}
      {link&&<div className={s.linkFallback}>{error&&<input aria-label="分享链接" readOnly value={link} onFocus={event=>event.target.select()}/>}<a href={link} target="_blank" rel="noopener noreferrer">打开分享页</a></div>}
    </div>
    <FormDialogFooter className={s.footer}><button type="button" className={s.copyLink} disabled={busy||scope==='only_you'||!!validation||(snapshot.platform&&!snapshot.skills.length)} onClick={()=>void copy()}><Link2 size={15}/>{busy?'复制中…':'复制链接'}</button><div className={s.footerRight}><button type="button" className={s.textButton} disabled={busy} onClick={onClose}>取消</button><button type="button" className={f.primaryButton} disabled={busy||!!validation} onClick={finish}>{scope==='only_you'?'完成':'保存权限'}</button></div></FormDialogFooter>
  </FormDialog>;
}
