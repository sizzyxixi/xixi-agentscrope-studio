"use client";
import { useState } from 'react';
import { Select, ListBox } from '@heroui/react';
import { Building2, Check, ChevronDown, LockKeyhole, Search, Users, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/hero-ui/popover';
import { AgentAvatar } from './AgentAvatar';
import type { AgentProfile } from './AgentEditor';
import type { AccessScope } from './agent-share-state';
import s from './agent-sharing.module.css';
export type ShareMember={id:string;username:string};
export const shareAccessOptions=[
  {id:'only_you',title:'个人私有',detail:'仅你可以使用',icon:LockKeyhole},
  {id:'invited',title:'指定成员共享',detail:'仅你选择的企业成员可以使用',icon:Users},
  {id:'team',title:'全员共享',detail:'当前企业的所有成员可以使用',icon:Building2},
] as const;
export function AgentShareIdentity({agent}:{agent:AgentProfile}){
  return <div className={s.shareIdentity}><AgentAvatar value={agent.config.avatar} className={s.identityAvatar}/><div><strong>{agent.name}</strong>{agent.config.description&&<p>{agent.config.description}</p>}</div></div>;
}
export function AgentShareAccess({teamName,ownerName,ownerId,ownerIsYou=true,scope,invites,members,onScope,onToggleMember,disabled=false,loading=false,error='',onRetry}: {
  teamName?:string;ownerName:string;ownerId?:string;ownerIsYou?:boolean;scope:AccessScope;invites:string[];members:ShareMember[];onScope:(scope:AccessScope)=>void;onToggleMember:(username:string)=>void;disabled?:boolean;loading?:boolean;error?:string;onRetry?:()=>void;
}){
  const [open,setOpen]=useState(false),[query,setQuery]=useState('');
  const option=shareAccessOptions.find(item=>item.id===scope)!,Icon=option.icon;
  const matching=members.filter(member=>member.id!==ownerId&&member.username.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return <div className={s.accessSection}>
    <span className={s.fieldLabel}>谁可以使用</span>
    <Select aria-label="谁可以使用" selectedKey={scope} isDisabled={disabled} onSelectionChange={key=>{if(key)onScope(String(key) as AccessScope);}}>
      <Select.Trigger className={s.scopeTrigger}><span className={s.scopeIcon}><Icon size={19}/></span><span className={s.scopeText}><strong>{option.title}</strong><small>{scope==='team'&&teamName?`${teamName} · 所有成员`:option.detail}</small></span><ChevronDown size={16}/></Select.Trigger>
      <Select.Popover className={s.scopePopup} placement="bottom" offset={6}><ListBox aria-label="访问范围选项">{shareAccessOptions.map(item=>{const ItemIcon=item.icon;return <ListBox.Item id={item.id} key={item.id} textValue={item.title} isDisabled={item.id!=='only_you'&&!teamName} className={s.scopeOption}><span className={s.scopeIcon}><ItemIcon size={19}/></span><span className={s.scopeText}><strong>{item.title}</strong><small>{item.id==='team'&&teamName?`${teamName} · 所有成员`:item.detail}</small></span><ListBox.ItemIndicator className={s.scopeCheck}><Check size={17}/></ListBox.ItemIndicator></ListBox.Item>;})}</ListBox></Select.Popover>
    </Select>
    {scope==='invited'&&<div className={s.invitedSection}>
      <Popover open={open} onOpenChange={next=>{setOpen(next);if(next)setQuery('');}}><PopoverTrigger asChild><button type="button" className={s.memberTrigger} disabled={disabled||!teamName}><Search size={16}/><span>搜索并添加成员</span><span className={s.addMember}>添加</span></button></PopoverTrigger><PopoverContent className={s.memberPopup} align="start" sideOffset={6} aria-label="添加共享成员"><label className={s.search}><Search size={15}/><input autoFocus aria-label="搜索成员" placeholder="搜索成员" value={query} onChange={event=>setQuery(event.target.value)}/></label><div className={s.memberOptions}>
        {loading?<p role="status">正在加载…</p>:error?<p role="alert">{error}{onRetry&&<button type="button" onClick={onRetry}>重试</button>}</p>:matching.length?matching.map(member=><button type="button" key={member.id} disabled={!invites.includes(member.username)&&invites.length>=100} aria-pressed={invites.includes(member.username)} onClick={()=>onToggleMember(member.username)}><span className={s.personAvatar}>{member.username.slice(0,1).toUpperCase()}</span><span>{member.username}</span><span className={s.checkBox}>{invites.includes(member.username)&&<Check size={12}/>}</span></button>):<p>未找到匹配成员</p>}
      </div><div className={s.pickerFooter}><span>已选择 {invites.length} 位成员</span><button type="button" className={s.textButton} onClick={()=>setOpen(false)}>完成</button></div></PopoverContent></Popover>
      <div className={s.people}>{invites.map(name=><div key={name}><span className={s.personAvatar}>{name.slice(0,1).toUpperCase()}</span><strong>{name}</strong><span>可使用</span>{!disabled&&<button type="button" aria-label={`移除成员 ${name}`} onClick={()=>onToggleMember(name)}><X size={14}/></button>}</div>)}</div>
    </div>}
    <div className={s.ownerRow}><span className={s.personAvatar}>{ownerName.slice(0,1).toUpperCase()}</span><strong>{ownerName}{ownerIsYou&&ownerName!=='我'&&<small>（你）</small>}</strong><span>所有者</span></div>
  </div>;
}
