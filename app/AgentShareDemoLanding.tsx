"use client";
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Check, Share2, Plug } from 'lucide-react';
import { AgentAvatar } from './AgentAvatar';
import { DemoAgentShareDialog } from './DemoAgentShareDialog';
import { createShareSnapshot, decodeShareSnapshot, demoCustomSkills, demoMemorySummaries, encodeShareSnapshot, installedShareKey, type AgentShareSnapshot } from './agent-experience-data';
import s from './agent-share-demo.module.css';
const example=createShareSnapshot({id:'expert-tiktok-beauty-demo',name:'美妆 TikTok 刊登专家',enabled:true,builtin:false,content:'你是美妆 TikTok 刊登专家，帮助用户整理商品资料、按规则生成刊登草稿。',config:{avatar:'✦',description:'负责美妆品类在 TikTok 店铺的商品刊登、规则沉淀与投放协同。'}},demoCustomSkills,[{id:'tiktok',name:'TikTok for Business'}],demoMemorySummaries);
export function AgentShareDemoLanding(){
  const router=useRouter();
  const [snapshot,setSnapshot]=useState<AgentShareSnapshot>(example),[loading,setLoading]=useState(true),[error,setError]=useState(''),[share,setShare]=useState(false),[linked,setLinked]=useState(false),[installing,setInstalling]=useState(false);
  useEffect(()=>{
    const load=()=>{try{setLinked(!!window.location.hash);setSnapshot(window.location.hash?decodeShareSnapshot(window.location.hash.slice(1)):new URLSearchParams(window.location.search).get('type')==='platform'?createShareSnapshot({...example.agent,name:'TikTok 店铺运营',builtin:true},example.skills,example.tools,example.memories):example);setError('');setShare(false);setInstalling(false);}catch{setError('分享链接无效或内容不完整，请联系分享者重新获取。');}finally{setLoading(false);}};
    queueMicrotask(load);window.addEventListener('hashchange',load);return()=>window.removeEventListener('hashchange',load);
  },[]);
  function install(){if(installing)return;setInstalling(true);setError('');try{sessionStorage.setItem(installedShareKey,encodeShareSnapshot(snapshot));router.push('/?demo=agent-installed');}catch{setInstalling(false);setError('无法保存安装状态，请允许浏览器存储后重试。');}}
  return <main className={s.page}><header className={s.topbar}><a href="/expert-training-demo"><ArrowLeft size={15}/>返回工作台</a></header><article className={s.landing}>
    {loading?<p className={s.empty}>正在读取分享内容…</p>:error?<><h1>暂时无法打开</h1><p role="alert" className={s.error}>{error}</p><Link href="/">返回工作台</Link></>:<><div className={s.hero}><AgentAvatar value={snapshot.agent.config.avatar} className={s.avatar}/><div><h1>{snapshot.platform?'个人技能分享':snapshot.agent.name}</h1><small>{snapshot.platform?`适用于 ${snapshot.agent.name}`:'自定义智能体 · 西之月团队分享'}</small></div></div><p className={s.intro}>{snapshot.platform?'安装个人构建的技能，在新的对话中使用。平台智能体及其内置技能不包含在分享内容中。':snapshot.agent.config.description}</p>
      <section className={s.section}><h2 className={s.label}>安装后可以做什么</h2><ul className={s.assetList}>{snapshot.skills.map(skill=><li key={skill.id}><Check size={15}/>{skill.name}</li>)}{!snapshot.skills.length&&<li>通过对话整理工作目标、补充执行规则</li>}</ul></section>
      {!!snapshot.tools.length&&<section className={s.section}><h2 className={s.label}>附带工具模板</h2><ul className={s.assetList}>{snapshot.tools.map(tool=><li key={tool.id}><Plug size={15}/>{tool.name}</li>)}</ul><p className={s.caption}>安装后使用你自己的账号连接工具。</p></section>}
      <section className={s.section}><h2 className={s.label}>会话记忆</h2>{snapshot.memories.length?<><p>分享者选择携带以下总结，新对话将参考这些背景。</p><ul className={s.memoryPreview}>{snapshot.memories.map(memory=><li key={memory}>{memory}</li>)}</ul></>:<p>此次分享未附带会话记忆。</p>}</section>
      <button type="button" className={s.primary} disabled={installing} onClick={install}>{installing?'正在安装…':snapshot.platform?'安装技能并开始对话':'安装智能体并开始对话'}</button><p className={s.notes}>安装后自动开启新对话。技能和记忆独立保存，后续不会被分享者覆盖。</p>
    </>}
  </article>{!linked&&!loading&&!error&&<div className={s.demoTools}><button type="button" onClick={()=>setShare(true)}><Share2 size={12}/> 分享智能体</button></div>}{share&&<DemoAgentShareDialog key={snapshot.platform?'platform':'custom'} snapshot={snapshot} onClose={()=>setShare(false)}/>}</main>;
}
