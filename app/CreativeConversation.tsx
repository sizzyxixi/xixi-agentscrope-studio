"use client";
import { ConversationLayout, ConversationViewport, ConversationMessages, ConversationMessage, ConversationText } from "./ConversationPrimitives";
import { UserMessageActions } from "./ConversationMessageActions";
import { ConversationArtifacts, ArtifactItem } from "./ConversationArtifacts";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/hero-ui/dropdown-menu";
import { ReplyActions, ConversationFeedbackContext } from "./ConversationFeedback";
import Image from "next/image";
import { videoProductCards } from "./product-video-context";
import { outputAssociations } from "./product-management";

import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { changeVideoPromptField,keepsSourceDuration,videoCountries,videoSettingsFromFields,type VideoSettings } from "./video-creation";
import {CreativeVideoResult} from "./CreativeVideoResult";
import {sampleVideoPoster,videoResultTrace} from "./video-session";
import { VideoPlanReview } from "./VideoPlanReview";
import { StructuredPrompt } from "./StructuredPrompt";
import { changePromptField, platformSetFields, promptFieldContext, serializeCreativePrompt, type PromptField } from "./creative-prompt";
import { CreativeTurn } from "./CreativeTurn";
import { creativeTurnTrace } from "./creative-turn";
import { copyCreativeMedia, downloadCreativeMedia } from "./creative-media-actions";
import { useToast } from "@/components/OperationFeedback";
import { ExpertPanel } from "./ExpertPanel";
import { ConversationSidebar,useConversationPanel } from "./ConversationSidebar";
import workspaceStyles from "./conversation-workspace.module.css";
import { StudioButton } from "./StudioControls";
import { ArrowLeft,PanelRight,Package,EllipsisVertical,Download,Link2 } from "lucide-react";
import { CreativeImageGroup } from "./CreativeImageGroup";
import { CreativeImageEditor } from "./CreativeImageEditor";
import { boxSvg, boxTemplates, svgUrl, type EditSubmission } from "./creative-editing";
import { CreationComposer } from "./CreationComposer";
import { ArchivePanel, MediaThumb } from "./CommercePanels";
import { useCommerceDemo } from "./CommerceDemoContext";
import { artwork, uid, type CreativeJob, type Media } from "./commerce-demo-data";
import s from "./creative-conversation.module.css";
import { MaterialTaskReferences, savedLibraryReferences } from "./MaterialTaskReferences";
import { normalizeGenerationModel } from "./generation-models";

type Props = {token?:string;job:CreativeJob;header?:(toggle:ReactNode,onExpert:()=>void)=>ReactNode;expertPanel?:ReactNode;onChange:(job:CreativeJob)=>void;onNavigate:(view:"products"|"assets")=>void;onOpenProduct:(id:string)=>void};
export function CreativeConversation({token="",job,header,expertPanel,onChange,onNavigate,onOpenProduct}:Props) {
  const feedback=useContext(ConversationFeedbackContext);
  const panel=useConversationPanel(job.id);
  const [previewId,setPreviewId]=useState('');
  const d=useCommerceDemo();
  const toast=useToast();
  const composerRef=useRef<HTMLFormElement>(null);
  const endRef=useRef<HTMLDivElement>(null);
  const initialParameters=job.promptFields??(job.tool==="平台套图"?changePromptField(platformSetFields(job.platform,job.language),"count",job.amount):[]);
  const [promptParameters,setPromptParameters]=useState<PromptField[]>(initialParameters);
  const [prompt,setPrompt]=useState("");
  const [ratio,setRatio]=useState(job.ratio);
  const [quality,setQuality]=useState(job.mode==="video"&&!["768P","1080P"].includes(job.quality)?"768P":job.quality);
  const [videoSettings,setVideoSettings]=useState<VideoSettings>(()=>videoSettingsFromFields(job.fields,job.language));
  const [model,setModel]=useState(()=>normalizeGenerationModel(job.mode,job.fields.model));
  const languageModel=job.fields.languageModel??"通用语言模型";
  const [tool,setTool]=useState<string|null>(job.tool==="自由创作"?null:job.tool);
  const [archive,setArchive]=useState<string[]>([]);
  const [editing,setEditing]=useState<{id:string;ids:string[];canvas?:boolean}|null>(null);
  useEffect(()=>{endRef.current?.scrollIntoView({block:"end",behavior:"instant"});},[job.id,job.messages.length]);
  const send=(request?:string)=>{
    const text=(request??prompt).trim();
    if(!text)return;
    const id=uid("output");
    const media:Media={id,name:`${job.title} · ${job.mediaIds.length+1}`,url:job.editorKind?(d.media.find(m=>m.id===job.mediaIds[job.mediaIds.length-1])?.url??artwork(text,job.mediaIds.length)):artwork(text,job.mediaIds.length),type:"image",source:"对话创作",jobId:job.id,createdAt:new Date().toISOString()};
    if(job.mode!=="video"){d.setMedia(old=>[media,...old]);d.setLinks(old=>[...old,...outputAssociations(job,[id],d.products)]);}
    onChange({...job,platform:promptFieldContext(promptParameters).platform??job.platform,language:job.mode==="video"?videoSettings.language:promptFieldContext(promptParameters).language??job.language,site:job.mode==="video"?videoSettings.country:job.site,amount:job.mode==="video"?(keepsSourceDuration(tool??"")?"原片":String(videoSettings.duration)):job.amount,promptFields:promptParameters,ratio,quality,tool:tool??"自由创作",fields:{...job.fields,model,languageModel,...(job.mode==="video"?{videoDuration:String(videoSettings.duration),videoCountry:videoSettings.country,videoLanguage:videoSettings.language,videoStage:"planning"}:{})},mediaIds:job.mode==="video"?job.mediaIds:[...job.mediaIds,id],messages:[...job.messages,{role:"user",text,libraryReferences:structuredClone(d.libraryReferences),promptFields:structuredClone(promptParameters),referenceIds:[...d.referenceMedia],productIds:[...d.referenceProducts],skuIds:[...d.referenceSkus],productReferenceImages:structuredClone(d.productReferenceImages)},{role:"assistant",text:job.mode==="video"?"已更新视频处理方案，请确认本轮调整要求。":"已根据你的要求调整。",mediaIds:job.mode==="video"?[]:[id],trace:creativeTurnTrace({...job,ratio,quality,tool:tool??"自由创作",site:job.mode==="video"?videoSettings.country:job.site},1,new Date().toISOString())}]});
    setPrompt("");d.setLibraryReferences([]);d.setReferenceMedia([]);d.setReferenceProducts([]);d.setReferenceSkus([]);
  };
  const applyEdit=(value:EditSubmission)=>{
    const source=d.media.find(m=>m.id===value.sourceId);if(!source)return;
    const previewId=uid("annotation"),outputId=uid("output"),now=new Date().toISOString();
    const reference:Media={id:previewId,name:`${source.name} · 编辑标注`,url:value.preview,type:"image",source:"编辑标注",jobId:job.id,createdAt:now};
    const output:Media={...source,id:outputId,name:`${job.editorKind==="packaging"?`SANTAL · ${boxTemplates.find(template=>template.id===value.document.template)?.name}展开图`:source.name.replace(/ · 版本 \d+$/, "")} · 版本 ${job.messages.filter(m=>m.role==="assistant").length+1}`,url:job.editorKind==="packaging"?svgUrl(boxSvg(value.document.template,value.document.width,value.document.height,value.document.depth)):job.editorKind==="layers"?value.preview:source.url,createdAt:now};
    d.setMedia(old=>[reference,{...output,parentId:source.id,version:(source.version||1)+1},...old]);
    d.setLinks(old=>[...old,...outputAssociations(job,[outputId],d.products)]);
    onChange({...job,mediaIds:[...job.mediaIds,outputId],documents:{...job.documents,...(job.editorKind==="image"?{[value.sourceId]:value.document}:{}),[outputId]:{...value.document,marks:[]}},messages:[...job.messages,{role:"user",text:value.instruction,promptFields:structuredClone(promptParameters),referenceIds:[previewId],editRequest:{sourceId:value.sourceId,document:value.document,instruction:value.instruction}},{role:"assistant",text:"已生成新的版本，原图已保留。",mediaIds:[outputId],trace:creativeTurnTrace(job,1,now)}]});
  };
  const generateVideo=()=>{
    const now=new Date().toISOString(),id=uid("video");
    const output:Media={id,name:`${job.title} · 版本 1`,url:"",placeholder:true,poster:sampleVideoPoster,type:"video",source:"视频创作",jobId:job.id,createdAt:now,duration:Number(job.amount)||6,width:1366,height:768,version:1};
    d.setMedia(old=>[output,...old]);
    onChange({...job,fields:{...job.fields,videoStage:"placeholder"},mediaIds:[...job.mediaIds,id],messages:[...job.messages,{role:"user",text:"确认视频方案。"},{role:"assistant",text:"视频方案已确认，可以先准备社媒发布内容。",mediaIds:[id],trace:videoResultTrace(now)}]});
  };
  const download=async(media:Media)=>{try{await downloadCreativeMedia(job,media);}catch{toast.error("图片下载失败，请重试。");}};
  const copy=async(media:Media)=>{try{await copyCreativeMedia(job,media);toast.success("图片已复制。");}catch{toast.error("复制失败，请下载图片后使用。");}};
  const reference=(media:Media)=>{d.setReferenceMedia(old=>[...new Set([...old,media.id])]);requestAnimationFrame(()=>composerRef.current?.querySelector("textarea")?.focus());};
  return <>
    <ConversationLayout conversationId={`${token}:${job.id}`} aria-label="创作会话" header={header?.(<StudioButton className="iconButton" aria-label={panel.open?'收起侧边栏':'打开侧边栏'} aria-expanded={panel.open} onClick={panel.toggle}><PanelRight size={18}/></StudioButton>,()=>panel.show('expert'))} sidebar={<ConversationSidebar onClose={panel.close} open={panel.open} tab={panel.tab} onTab={panel.select} expert={expertPanel??(token?<ExpertPanel token={token} agentId="creative" name="创作助手" onPrompt={prompt=>{setPrompt(prompt);requestAnimationFrame(()=>composerRef.current?.querySelector("textarea")?.focus());}} onRead={name=>{setPrompt(`请读取《${name}》，结合当前创作任务给出建议。`);requestAnimationFrame(()=>composerRef.current?.querySelector("textarea")?.focus());}}/>:null)} count={job.mediaIds.length} artifacts={previewId?<><div className={workspaceStyles.previewBack}><StudioButton className="iconButton" aria-label="返回产物列表" onClick={()=>setPreviewId('')}><ArrowLeft size={16}/></StudioButton><span>{d.media.find(m=>m.id===previewId)?.name}</span></div>{d.media.filter(m=>m.id===previewId).map(media=><div key={media.id} className={workspaceStyles.mediaList}>{media.type==='video'&&media.url?<video className={workspaceStyles.mediaPreview} src={media.url} controls/>:<Image className={workspaceStyles.mediaPreview} src={media.url||media.poster||sampleVideoPoster} alt={media.name} width={640} height={640} unoptimized/>}<div className={workspaceStyles.row}><StudioButton className="textButton" onClick={()=>void download(media)}>下载</StudioButton><StudioButton className="textButton" onClick={()=>reference(media)}>引用到聊天</StudioButton></div></div>)}</>:<ConversationArtifacts items={job.mediaIds.flatMap(id=>{const media=d.media.find(item=>item.id===id);return media?[media]:[];})} getName={media=>media.name} getKey={media=>media.id} renderItem={media=><ArtifactItem name={media.name} type={media.type==='video'?'视频':media.type==='image'?'图片':'文件'} updatedAt={media.createdAt} icon={<Image src={media.poster||media.url||sampleVideoPoster} alt="" width={40} height={44} unoptimized/>} onOpen={()=>setPreviewId(media.id)} actions={<DropdownMenu><DropdownMenuTrigger asChild><StudioButton aria-label={`文件操作：${media.name}`}><EllipsisVertical size={17}/></StudioButton></DropdownMenuTrigger><DropdownMenuContent className="xixiDropdownPopup" align="end"><DropdownMenuItem onSelect={()=>setPreviewId(media.id)}>预览</DropdownMenuItem><DropdownMenuItem onSelect={()=>reference(media)}><Link2/>引用到聊天</DropdownMenuItem><DropdownMenuItem onSelect={()=>void download(media)}><Download/>下载</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}/>}/>}/>}>
    <ConversationViewport>
      <ConversationMessages>
        <div className={s.settings}>{job.mode==="video"?"视频创作":"图片创作"}<span>·</span>{job.tool}<span>·</span>{job.ratio} / {job.quality}{job.mode==="video"&&<><span>·</span>{job.amount==="原片"?"原片时长":`${job.amount} 秒`}<span>·</span>{videoCountries.find(country=>country.value===job.site)?.label??job.site} / {job.language}</>}</div>
        {job.messages.map((message,index)=>{
          const outputIds=message.mediaIds??(message.role==="assistant"&&index===1?job.mediaIds.filter(id=>!job.messages.slice(2).some(m=>m.mediaIds?.includes(id))):[]);
          const referenceIds=message.referenceIds??(index===0?job.referenceIds:[]);
          const productNames=index===0?job.snapshot.filter(p=>job.productIds.includes(p.id)).map(p=>p.name):d.products.filter(p=>message.productIds?.includes(p.id)).map(p=>p.name);
          const videoCards=job.mode==="video"&&message.role==="user"?videoProductCards(index===0?job.snapshot:d.products,index===0?job.productIds:message.productIds||[],index===0?job.skuIds:message.skuIds||[],d.links,d.media):[];
          const embeddedImages=new Set(job.mode==="video"?Object.values(message.productReferenceImages||{}).flat():[]);
          const visibleReferenceIds=referenceIds.filter(id=>!embeddedImages.has(id));
          const messageFields=message.promptFields??(index===0?initialParameters:[]);
          const editMessageField=(key:string,value:string)=>{
            const next=job.mode==="video"?changeVideoPromptField(messageFields,key,value):changePromptField(messageFields,key,value);setPromptParameters(next);
            onChange({...job,...(index===0?{prompt:serializeCreativePrompt(message.text,next)}:{}),platform:promptFieldContext(next).platform??job.platform,language:promptFieldContext(next).language??job.language,fields:{...job.fields,...(job.mode==="video"?{videoStage:"planning"}:{})},promptFields:next,messages:job.messages.map((item,i)=>i===index?{...item,promptFields:next}:item)});
          };
          const content=<>
            {videoCards.length>0&&<div className={s.videoProductCards} aria-label="商品资料">{videoCards.map(card=><span key={card.key}>{card.image?<Image src={card.image} alt="" width={40} height={40} unoptimized/>:<Package size={20}/>}<strong title={card.label}>{card.label}</strong></span>)}</div>}
            {job.mode!=="video"&&productNames.length>0&&<div className={s.references}>{productNames.map(name=><span key={name}><Package size={13}/>{name}</span>)}</div>}
            {visibleReferenceIds.length>0&&<div className={s.attachments}>{d.media.filter(media=>visibleReferenceIds.includes(media.id)).map(media=><div key={media.id}><MediaThumb item={media}/></div>)}</div>}
            {message.role==="user"&&<MaterialTaskReferences resources={message.libraryReferences??(index===0?savedLibraryReferences(job.fields.libraryReferences):[])}/>}
            <ConversationText><p>{message.text}</p></ConversationText>
            {message.role==="user"&&messageFields.length>0&&<StructuredPrompt fields={messageFields} onChange={editMessageField} compact/>}
            {job.mode==="video"&&message.role==="assistant"&&index===job.messages.length-1&&!["rendered","placeholder"].includes(job.fields.videoStage)&&<VideoPlanReview job={job} onChange={onChange} onGenerate={generateVideo}/>}
            {job.mode==="video"&&outputIds.length>0&&<CreativeVideoResult job={job} items={outputIds.flatMap(id=>{const media=d.media.find(m=>m.id===id);return media?.type==="video"?[media,...(media.parentId?d.media.filter(parent=>parent.id===media.parentId):[])]:[];})}/>}
            {job.mode!=="video"&&outputIds.length>0&&<CreativeImageGroup onFeedback={feedback.target ? media=>feedback.report(feedback.target!, feedback.target!.messages[index]?.id, "report", {id:media.id,name:media.name}) : undefined} job={job} items={outputIds.flatMap(id=>{const media=d.media.find(m=>m.id===id);return media?[media]:[];})} onEdit={id=>setEditing({id,ids:outputIds})} onCanvas={id=>setEditing({id,ids:outputIds,canvas:job.editorKind!=="packaging"})} onCopy={media=>void copy(media)} onReference={reference} onDownload={media=>void download(media)}/>}
          </>;
          const trace=message.trace??creativeTurnTrace(job,outputIds.length,d.media.find(media=>media.id===outputIds[0])?.createdAt??job.createdAt);
          return <ConversationMessage key={index} speaker={message.role === "user" ? "user" : "assistant"} aria-label={message.role==="user"?"你的消息":"创作助手的消息"}
            toolbar={message.role === "assistant" ? <ReplyActions messageId={`${job.id}:creative:${index}`} text={message.text} createdAt={trace.completedAt} credits={trace.credits}/> : <UserMessageActions text={message.text}/> }>
            {message.role==="assistant"?<CreativeTurn trace={trace} actions={null} onFeedback={feedback=>onChange({...job,messages:job.messages.map((item,i)=>i===index?{...item,trace:{...trace,feedback}}:item)})}>{content}</CreativeTurn>:content}
          </ConversationMessage>;
        })}
        <div ref={endRef}/>
      </ConversationMessages>
    </ConversationViewport>
    <div className={s.dock}><CreationComposer composerRef={composerRef} prompt={prompt} onPrompt={setPrompt} onSend={()=>send()} promptFields={promptParameters} onPromptFieldChange={(key,value)=>setPromptParameters(previous=>job.mode==="video"?changeVideoPromptField(previous,key,value):changePromptField(previous,key,value))} ratio={ratio} onRatio={setRatio} quality={quality} onQuality={setQuality} model={model} onModel={setModel} mode={job.mode} videoSettings={videoSettings} onVideoSettings={setVideoSettings} tool={tool} template={job.template==="自由创作"?null:job.template} onRemoveTool={()=>{setTool(null);setPromptParameters([]);}} onMore={onNavigate}/></div>
    </ConversationLayout>
    {editing&&<CreativeImageEditor key={editing.id} job={job} items={editing.ids.flatMap(id=>{const media=d.media.find(m=>m.id===id);return media?[media]:[];})} initialId={editing.id} canvasMode={editing.canvas} onClose={()=>setEditing(null)} onSubmit={applyEdit} onSave={(id,document)=>onChange({...job,documents:{...job.documents,[id]:document}})}/> }
    {archive.length>0&&<ArchivePanel ids={archive} onClose={()=>setArchive([])} onOpenProduct={onOpenProduct}/>}
  </>;
}
