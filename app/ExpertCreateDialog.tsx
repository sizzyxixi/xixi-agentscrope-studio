"use client";
import { useRef, useState, type FormEvent } from "react";
import { Check, Link2 } from "lucide-react";
import { FormDialog, FormDialogFooter, formDialogClasses as f } from "@/components/hero-ui/form-dialog";
import { ExpertAvatar, expertAvatarValue, type ExpertAvatarStyle } from "./ExpertAvatar";
import type { NewExpertDraft } from "./expert-local-store";
import s from "./expert-create.module.css";
export function ExpertCreateDialog({ onClose, onConfirm, onImport }: { onImport?: (link:string)=>void|Promise<void>; onClose: () => void; onConfirm: (draft: NewExpertDraft) => void | Promise<void> }) {
  const [link,setLink]=useState("");
  const [operation,setOperation]=useState<"create"|"import">("create");
  const [name, setName] = useState(""), [description, setDescription] = useState("");
  const [style, setStyle] = useState<ExpertAvatarStyle>("line"), [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const submitting = useRef(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); if (submitting.current || !name.trim()) return;
    submitting.current = true; setOperation("create"); setBusy(true); setError("");
    try { await onConfirm({ name: name.trim(), description: description.trim(), avatar: expertAvatarValue(style, index) }); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "创建失败，请重试。"); }
    finally { submitting.current = false; setBusy(false); }
  }
  async function importLink(){
    if(submitting.current||!link.trim()||!onImport)return;
    submitting.current=true;setOperation('import');setBusy(true);setError('');
    try{await onImport(link.trim());}catch(cause){setError(cause instanceof Error?cause.message:'导入失败，请重试。');}finally{submitting.current=false;setBusy(false);}
  }
  return <FormDialog title="新建智能体" description="先认识你的智能体，其他工作方式可以在对话中慢慢完善。" onClose={onClose} busy={busy} className={s.dialog}>{onImport&&<section className={s.importSection} aria-label="通过链接导入智能体"><label htmlFor="agent-import-link">导入链接</label><div className={s.importRow}><Link2 size={16}/><input id="agent-import-link" type="url" placeholder="粘贴智能体分享链接" value={link} disabled={busy} onChange={event=>{setLink(event.target.value);setError('');}} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();void importLink();}}}/><button type="button" disabled={busy||!link.trim()} onClick={()=>void importLink()}>{busy&&operation==='import'?'导入中…':'导入'}</button></div>{error&&operation==='import'&&<p role="alert" className={s.importError}>{error}</p>}<div className={s.orCreate}><span>或创建新的智能体</span></div></section>}<form onSubmit={event => void submit(event)}>
    <div className={s.body}><label className={s.field}><span><i>*</i> 名称</span><input autoFocus required maxLength={100} placeholder="请输入智能体名称" value={name} disabled={busy} onChange={event => setName(event.target.value)}/></label>
      <fieldset className={s.avatars} disabled={busy}><legend>头像</legend><div className={s.avatarRow}><span className={s.preview}><ExpertAvatar value={expertAvatarValue(style,index)}/></span><div className={s.avatarOptions}>
        <div className={s.styles} role="group" aria-label="头像风格">{([['line','线条'],['pixel','像素'],['3d','3D']] as const).map(([value,label])=><button key={value} type="button" aria-pressed={style===value} onClick={()=>setStyle(value)}>{label}</button>)}</div>
        <div className={s.choices} role="radiogroup" aria-label="选择智能体头像">{Array.from({length:6},(_,choice)=><button type="button" role="radio" aria-checked={index===choice} aria-label={`头像 ${choice+1}`} key={choice} onClick={()=>setIndex(choice)}><ExpertAvatar value={expertAvatarValue(style,choice)}/>{index===choice&&<span><Check size={9}/></span>}</button>)}</div>
      </div></div></fieldset>
      <label className={s.field}><span>能力描述</span><textarea maxLength={300} rows={3} placeholder="描述这个智能体的职责、处理方式和适用场景…" value={description} disabled={busy} onChange={event=>setDescription(event.target.value)}/></label>
      {error&&operation==='create'&&<p role="alert" className={s.error}>{error}</p>}
    </div><FormDialogFooter><button className={f.secondaryButton} type="button" disabled={busy} onClick={onClose}>取消</button><button className={f.primaryButton} type="submit" disabled={busy||!name.trim()}>{busy&&operation==='create'?'创建中…':'创建'}</button></FormDialogFooter>
  </form></FormDialog>;
}
