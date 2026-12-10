"use client";
import { useEffect, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Download, FolderOpen, Link2 } from "lucide-react";
import { consoleApi } from "@/lib/console-api";
import { useToast } from "@/components/OperationFeedback";
import { PdfPreview, WordPreview } from "./FilePreview";
import type { OpenDocument } from "./conversation-document-state";
import s from "./expert-panel.module.css";
export function KnowledgeDocumentReader({ document, onBack }: { document: OpenDocument; onBack: () => void }) {
  const toast=useToast();
  const [text,setText]=useState(document.content ?? ""),[url,setUrl]=useState(""),[error,setError]=useState(""),[loading,setLoading]=useState(document.content===undefined&&!!document.kbId),[revision,setRevision]=useState(0),[downloading,setDownloading]=useState(false);
  const pdf=/\.pdf$/i.test(document.name),word=/\.docx$/i.test(document.name);
  const path=document.kbId?`knowledge-bases/${encodeURIComponent(document.kbId)}/documents/${encodeURIComponent(document.id)}`:undefined;
  useEffect(()=>{
    if(document.content!==undefined)return;
    if(!path)return;
    const controller=new AbortController();let objectUrl="";
    const load=async()=>{
      if(pdf||word){const response=await fetch(`/api/console/${path}/download`,{headers:{authorization:`Bearer ${document.token}`},signal:controller.signal});if(!response.ok)throw new Error("文件暂无法读取，请重试。");objectUrl=URL.createObjectURL(await response.blob());if(!controller.signal.aborted)setUrl(objectUrl);}
      else{const result=await consoleApi<{content:string}>(document.token||"",path,"GET",undefined,controller.signal);if(!controller.signal.aborted)setText(result.content);}
    };
    void load().then(()=>{if(!controller.signal.aborted){setError("");setLoading(false);}}).catch(cause=>{if(!controller.signal.aborted){setError(cause.message);setLoading(false);}});
    return()=>{controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl);};
  },[path,pdf,word,document.content,document.token,revision]);
  const download=async()=>{if(downloading)return;setDownloading(true);try{let blob:Blob;if(document.content!==undefined)blob=new Blob([document.content],{type:"text/plain;charset=utf-8"});else if(path){const response=await fetch(`/api/console/${path}/download`,{headers:{authorization:`Bearer ${document.token}`}});if(!response.ok)throw new Error("下载失败，请重试。");blob=await response.blob();}else throw new Error("文件暂无法下载。");const target=URL.createObjectURL(blob),a=window.document.createElement("a");a.href=target;a.download=document.name;a.click();setTimeout(()=>URL.revokeObjectURL(target),1000);}catch(cause){toast.error(cause instanceof Error?cause.message:"下载失败，请重试。");}finally{setDownloading(false);}};
  const visibleText=document.content??text;
  return <div className={s.reader}><div className={s.readerToolbar}><button type="button" onClick={onBack}><FolderOpen size={15}/>{document.kind==='skill'?'返回技能':'返回知识库'}</button><button type="button" disabled={downloading} onClick={()=>void download()}><Download size={15}/>{downloading?"下载中…":"下载到本地"}</button>{document.onReference&&<button type="button" onClick={document.onReference}><Link2 size={15}/>引用</button>}</div>
    {document.content===undefined&&loading?<p className={s.empty} role="status">正在读取文件…</p>:error?<p className={s.empty} role="alert">{error}<button type="button" onClick={()=>{setLoading(true);setRevision(value=>value+1);}}>重试</button></p>:pdf&&url?<PdfPreview url={url}/>:word&&url?<WordPreview url={url}/>:<div className={s.readerCanvas}><article className={s.paper}><p className={s.documentName}>{document.sourceLabel||document.name}</p>{visibleText?<Markdown remarkPlugins={[remarkGfm]} components={{a:props=><a {...props} target="_blank" rel="noopener noreferrer"/>,img:()=>null}}>{visibleText}</Markdown>:<p className={s.empty}>当前文件暂无可在线阅读的文字内容，可下载原文件查看。</p>}</article></div>}
  </div>;
}
