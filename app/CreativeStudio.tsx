"use client";
import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { TemplateFilters } from "./TemplateFilters";
import { emptyTemplateFilters,matchesTemplate,type TemplateFiltersState } from "./template-filtering";
import { VideoScenePicker } from "./VideoScenePicker";
import { changeVideoPromptField,defaultVideoSettings,keepsSourceDuration,videoInputIssue,videoPromptFields,videoScenarios,type VideoSettings } from "./video-creation";
import { SceneToolPicker, PlatformSetDialog } from "./SceneToolPicker";
import { sceneImage } from "./scene-catalog";
import { changePromptField, platformSetFields, promptFieldContext, serializeCreativePrompt, validImageCount, type PromptField } from "./creative-prompt";
import { CreativeConversation } from "./CreativeConversation";
import { ExploreGallery } from "./ExploreGallery";
import { CreationComposer } from "./CreationComposer";
import { CommerceDemoProvider, useCommerceDemo } from "./CommerceDemoContext";
import { TaskEntryHeader } from "./TaskEntryHeader";
import { TaskModeTabs } from "./TaskModeTabs";
import { ProductPicker } from "./CommercePanels";
import type { ProductPublicationContext } from "./product-publication";
import { ProductWorkspace as ProductHub } from "./ProductWorkspace";
import { productImageContext } from './product-image-context';
import { productVideoContext } from './product-video-context';
import { scopedProductMaterials, prepareScopedImageReference } from './scoped-product-materials';
import { isMaterialAvailable } from './material-library-data';
import { outputAssociations } from "./product-management";
import { TemplateDetailModal } from "./TemplateDetailModal";
import { uid, templateCatalog, type CreativeJob, type DemoTemplate, type Media, type Product } from "./commerce-demo-data";
import s from "./commerce-demo.module.css";
import { StudioButton } from "./StudioControls";
import { MaterialLibrary } from "./MaterialLibrary";
import { normalizeGenerationModel } from "./generation-models";
export type CreativeView = "create" | "explore" | "assets" | "products";
type Props = {onStore:()=>void;creationRequest?:{mode:"image"|"video";id:number};token?:string;claimShopMocks?:boolean;view:CreativeView|"conversation";onPublishToStore:(context:ProductPublicationContext)=>void;onNavigate:(view:CreativeView)=>void;conversation?:CreativeJob;conversationHeader?:(toggle:ReactNode,onExpert:()=>void)=>ReactNode;expertPanel?:ReactNode;onSession:(job:CreativeJob,open:boolean)=>void};
export function CreativeStudio(props:Props){return <CommerceDemoProvider><CreativeWorkspace {...props}/></CommerceDemoProvider>;}
const templateAspectRatios=["3 / 4","1 / 1","4 / 5","4 / 3","2 / 3","1 / 1","4 / 5","3 / 4"];
function CreativeWorkspace({onStore,creationRequest,token="",claimShopMocks=false,view,onNavigate,conversation,conversationHeader,expertPanel,onSession,onPublishToStore}:Props){
 const composerRef=useRef<HTMLFormElement>(null);

 const d=useCommerceDemo();const [hasTool,setHasTool]=useState(false);const languageModel="通用语言模型";const [mode,setMode]=useState("image");const [scene,setScene]=useState("");const [tool,setTool]=useState("");const [prompt,setPrompt]=useState("");const [ratio,setRatio]=useState("智能比例");const amount="2";const [videoSettings,setVideoSettings]=useState<VideoSettings>({...defaultVideoSettings});const [quality,setQuality]=useState("1K");const [imageModel,setImageModel]=useState("image2");const [videoModel,setVideoModel]=useState("标准");const model=normalizeGenerationModel(mode,mode==="video"?videoModel:imageModel);const setModel=mode==="video"?setVideoModel:setImageModel;const [promptParameters,setPromptParameters]=useState<PromptField[]>([]);const context=promptFieldContext(promptParameters);const platform=context.platform??"通用",language=mode==="video"?videoSettings.language:context.language??"无文字",site=mode==="video"?videoSettings.country:"通用";const [fields,setFields]=useState<Record<string,string>>({});const [template,setTemplate]=useState<DemoTemplate|null>(null);
 const [platformDialog,setPlatformDialog]=useState<{template?:DemoTemplate}|null>(null);
 const [picker,setPicker]=useState(false);const [templatePreview,setTemplatePreview]=useState<DemoTemplate|null>(null);
 const [templateFilters,setTemplateFilters]=useState<TemplateFiltersState>(emptyTemplateFilters);
 const [visibleTemplates,setVisibleTemplates]=useState(12);
 useEffect(()=>{if(!creationRequest)return;const frame=requestAnimationFrame(()=>{setMode(creationRequest.mode);setQuality(creationRequest.mode==="video"?"768P":"1K");setTemplateFilters(previous=>({...previous,scene:"",tool:""}));setVisibleTemplates(12);setHasTool(false);setRatio("智能比例");setTool("");setScene("");setPromptParameters([]);setTemplate(null);});return()=>cancelAnimationFrame(frame);},[creationRequest]);
 const filterTemplates=(next:TemplateFiltersState)=>{setTemplateFilters(next);setVisibleTemplates(12);};
 const productList=d.products.filter(p=>d.referenceProducts.includes(p.id));
 const selectVideoTool=(name:string)=>{if(hasTool&&tool===name)return;const scenario=videoScenarios.find(item=>item.name===name);if(!scenario)return;setHasTool(true);setScene(name);setTool(name);setTemplate(null);setFields({});setPromptParameters(videoPromptFields(name));setPrompt(scenario.prompt);if(name==="视频翻译")setRatio("智能比例");};
 const selectTool=(name:string,sceneName=scene)=>{
  if(name==="平台套图"){setPlatformDialog({});return;}
  filterTemplates({...templateFilters,scene:sceneName,tool:name});setHasTool(true);setScene(sceneName);setTool(name);setTemplate(null);setFields({});setPromptParameters([{key:"style",label:"视觉风格",value:"自然极简",options:["自然极简","品牌质感","温暖生活方式"]},{key:"focus",label:"创作重点",value:"商品主体与品牌识别"}]);setPrompt(`为商品制作${name}，保持商品外观、颜色与品牌标识一致。`);
 };
 const confirmPlatformSet=(selectedPlatform:string,selectedLanguage:string)=>{
  const selected=platformDialog?.template;
  filterTemplates({...templateFilters,scene:"电商设计",tool:"平台套图",platform:selectedPlatform});setHasTool(true);setMode("image");setScene("电商设计");setTool("平台套图");setTemplate(selected??null);setFields({});
  const parameters=platformSetFields(selectedPlatform,selectedLanguage);setPromptParameters(selected?changePromptField(parameters,"style",selected.style):parameters);
  setPrompt(selected?.prompt??"为商品制作一组平台套图，保持商品外观、颜色与品牌标识一致，清晰呈现核心卖点。");setPlatformDialog(null);onNavigate("create");requestAnimationFrame(()=>composerRef.current?.querySelector("textarea")?.focus());
 };
 const applyTemplate=(t:DemoTemplate)=>{
  if(t.tool==="平台套图"){setTemplatePreview(null);setPlatformDialog({template:t});onNavigate("create");return;}
  selectTool(t.tool,t.scene);setMode("image");if(mode==="video")setQuality("1K");setTemplate(t);setPromptParameters([{key:"style",label:"视觉风格",value:t.style,options:["自然极简","品牌质感","节日营销"]},{key:"focus",label:"创作重点",value:"商品主体与品牌识别"}]);setPrompt(t.prompt);onNavigate("create");setTemplatePreview(null);requestAnimationFrame(()=>composerRef.current?.scrollIntoView({behavior:"smooth",block:"center"}));
 };
 const openProduct=(id:string,mediaId?:string,skuId?:string)=>{const scope=skuId===undefined?d.links.find(link=>link.productId===id&&link.mediaId===mediaId&&link.status!=="已归档")?.skuIds[0]:skuId;d.setProductMaterialFocus(mediaId?{mediaId,key:uid("material-focus"),skuId:scope||undefined}:null);d.setActiveProductSku(scope||'');d.setActiveProduct(id);d.setProductTab("素材");onNavigate("products");};
 const referenceProductImage=(product:Product,mediaId:string,skuId?:string)=>{
  try {
   const current=d.products.find(item=>item.id===product.id&&!item.deleted_at);if(!current)throw new Error("商品已不可用，请返回采集箱刷新。");
   const available=d.media.filter(item=>isMaterialAvailable(item,d.materialLibrary));
   const prepared=prepareScopedImageReference(current,d.links,available,mediaId,skuId,uid("media"),uid("link"));
   const reference=productImageContext(current,prepared.mediaId,skuId,prepared.links,prepared.media);
   d.setMedia(old=>[...old,...prepared.media.filter(file=>!old.some(existing=>existing.id===file.id))]);d.setLinks(prepared.links);
   d.setReferenceProducts(reference.productIds);d.setReferenceSkus(reference.skuIds);d.setProductReferenceImages({});
   d.setReferenceMedia(old=>[...new Set([...old.filter(id=>prepared.media.some(item=>item.id===id&&item.type==="image")),...reference.mediaIds])]);
   d.setMaterialLibrary(old=>({...old,metadata:{...old.metadata,[prepared.mediaId]:{...old.metadata[prepared.mediaId],usedAt:new Date().toISOString()}}}));
   if(mode!=="image"){setHasTool(false);setScene("");setTool("");setTemplate(null);setFields({});setPromptParameters([]);setPrompt("");setQuality("1K");}
   setMode("image");setPlatformDialog(null);setTemplatePreview(null);setPicker(false);
   onNavigate("create");requestAnimationFrame(()=>composerRef.current?.querySelector("textarea")?.focus());
  }catch(error){d.setNotice(error instanceof Error?error.message:"引用图片失败，请重试。");}
 };
 const createProductVideo=(product:Product,skuIds:string[])=>{
  try {
   const current=d.products.find(item=>item.id===product.id&&!item.deleted_at);if(!current)throw new Error("商品已不可用，请返回商品库刷新。");
   let available=d.media.filter(item=>isMaterialAvailable(item,d.materialLibrary)),links=d.links;
   const scope=skuIds.length===1?skuIds[0]:undefined;
   const selected=scopedProductMaterials(current,links,available,scope).filter(item=>item.media.type==="image");
   const imageIds:string[]=[];
   for(const item of selected){const prepared=prepareScopedImageReference(current,links,available,item.media.id,scope,uid("media"),uid("link"));available=prepared.media;links=prepared.links;imageIds.push(prepared.mediaId);}
   const context=productVideoContext(current,skuIds,links,available.filter(item=>imageIds.includes(item.id)));
   d.setMedia(old=>[...old,...available.filter(file=>!old.some(existing=>existing.id===file.id))]);d.setLinks(links);
   d.setReferenceProducts(context.productIds);d.setReferenceSkus(context.skuIds);d.setReferenceMedia(context.mediaIds);d.setProductReferenceImages(context.productImages);
   setMode("video");setHasTool(true);setScene("商品视频");setTool("商品视频");setTemplate(null);setFields({});setPromptParameters(videoPromptFields("商品视频"));
   setPrompt(context.prompt);setQuality("768P");setRatio("9:16");setVideoSettings({...defaultVideoSettings});setPlatformDialog(null);setTemplatePreview(null);setPicker(false);
   onNavigate("create");requestAnimationFrame(()=>composerRef.current?.querySelector("textarea")?.focus());
  }catch(error){d.setNotice(error instanceof Error?error.message:"打开视频创作失败，请重试。");}
 };
 const create=()=>{
  if(!prompt.trim()){d.setNotice("先描述创作需求，或选择一个场景模板。");return;}
  if(productList.some(p=>p.skus.length>1&&!p.skus.some(s=>d.referenceSkus.includes(s.id)))){setPicker(true);d.setNotice("请明确本次使用的 SKU。");return;}
  if(hasTool&&tool==="尺寸标注"&&!fields.dimensions?.trim()&&!productList.some(p=>p.dimensions)&&!/\d+\s*(mm|cm|inch|英寸|厘米|毫米)/i.test(prompt)){d.setNotice("尺寸标注需要用户提供真实尺寸。");return;}
  if(mode==="video"){const issue=videoInputIssue(hasTool?tool:"自由创作",{hasProduct:productList.length>0,hasImage:d.media.some(m=>d.referenceMedia.includes(m.id)&&m.type==="image"),hasVideo:d.media.some(m=>d.referenceMedia.includes(m.id)&&m.type==="video")});if(issue){d.setNotice(issue);return;}}
  const effectiveTool=hasTool?tool:"自由创作";
  const id=uid("job"),n=mode==="video"?1:validImageCount(promptParameters,/套图|A\+|首页/.test(effectiveTool)?template?.structure.length??6:Number(amount));
  const media:Media[]=Array.from({length:mode==="video"?0:n},(_,i)=>({id:uid("output"),name:`${productList[0]?.name??"自由创作"} · ${template?.structure[i]??effectiveTool} ${i+1}`,type:"image",url:sceneImage(scene),demo:true,source:"创作草稿",jobId:id,createdAt:new Date().toISOString()}));
  const job:CreativeJob={editorKind:mode==="image"?"image":undefined,id,title:productList[0]?.name??(mode==="video"?effectiveTool:"自由创作"),mode,scene,tool:effectiveTool,prompt:serializeCreativePrompt(prompt,promptParameters),promptFields:structuredClone(promptParameters),productIds:[...d.referenceProducts],skuIds:[...d.referenceSkus],snapshot:structuredClone(productList),referenceIds:[...d.referenceMedia],platform,language,site,ratio,quality,amount:mode==="video"?(keepsSourceDuration(effectiveTool)?"原片":String(videoSettings.duration)):String(n),template:template?.title??"自由创作",fields:{...fields,libraryReferences:JSON.stringify(d.libraryReferences),model,languageModel,...(mode==="video"?{videoDuration:String(videoSettings.duration),videoCountry:videoSettings.country,videoLanguage:videoSettings.language,videoStage:"planning"}:{})},mediaIds:media.map(m=>m.id),createdAt:new Date().toISOString(),messages:[{role:"user",text:prompt,libraryReferences:structuredClone(d.libraryReferences),promptFields:structuredClone(promptParameters),skuIds:[...d.referenceSkus],productReferenceImages:structuredClone(d.productReferenceImages)},{role:"assistant",text:mode==="video"?"已整理本次视频创作要求。请确认处理方案，或继续补充需要调整的内容。":"可以继续调整画面，也可以将图片存入商品素材库。"}]};
  d.setMedia(old=>[...media,...old]);d.setLinks(old=>[...old,...outputAssociations(job,media.map(m=>m.id),d.products)]);d.setJobs(old=>[job,...old]);onSession(job,true);filterTemplates({...templateFilters,scene:"",tool:""});setPrompt("");setPromptParameters([]);setHasTool(false);setScene("");setTool("");setTemplate(null);d.setReferenceProducts([]);d.setReferenceSkus([]);d.setReferenceMedia([]);d.setProductReferenceImages({});d.setLibraryReferences([]);
 };
 const templates=templateCatalog.filter(item=>matchesTemplate(item,templateFilters));
 const templateCards=<div className={s.templateMasonry}>{templates.slice(0,visibleTemplates).map(t=><article key={t.id}><StudioButton className={s.templateImage} aria-label={`预览模板：${t.title} · ${t.style}`} onClick={()=>setTemplatePreview(t)}><Image src={t.cover} alt={t.title} width={480} height={600} unoptimized loading="lazy" style={{aspectRatio:templateAspectRatios[templateCatalog.indexOf(t)%templateAspectRatios.length]}}/><span>{t.structure.length>1?`${t.structure.length} 图 / 模块`:"灵感模板"}</span><div className={s.imageCaption}><strong>{t.title}</strong><small>{t.style} <ArrowUpRight size={15}/></small></div></StudioButton></article>)}</div>;
 return <div className={s.workspace} data-view={view}><div className={view==="assets"?s.assetContent:s.content}>
 <div hidden={view!=="products"}><ProductHub onReferenceImage={referenceProductImage} onCreateVideo={createProductVideo} token={token} claimShopMocks={claimShopMocks} onPublishToStore={onPublishToStore}/></div><div className={s.assetPanel} hidden={view!=="assets"}><MaterialLibrary onCreate={value=>{if(value)setPrompt(value);onNavigate("create");requestAnimationFrame(()=>composerRef.current?.querySelector("textarea")?.focus());}} onOpenProduct={openProduct} onOpenSource={id=>{const job=d.jobs.find(j=>j.id===id);if(job)onSession(job,true);}}/></div>
 {view==="create"&&<><TaskEntryHeader><TaskModeTabs value={mode === "video" ? "video" : "image"} onChange={next => { if(next === "store"){onStore();return;} setMode(next);filterTemplates({...templateFilters,scene:"",tool:""});setHasTool(false);setQuality(next==="video"?"768P":"1K");setRatio("智能比例");setTool("");setScene("");setPromptParameters([]);setTemplate(null); }}/></TaskEntryHeader><CreationComposer composerRef={composerRef} prompt={prompt} onPrompt={setPrompt} onSend={create} promptFields={promptParameters} onPromptFieldChange={(key,value)=>setPromptParameters(previous=>mode==="video"?changeVideoPromptField(previous,key,value):changePromptField(previous,key,value))} ratio={ratio} onRatio={setRatio} quality={quality} onQuality={setQuality} model={model} onModel={setModel} mode={mode} videoSettings={videoSettings} onVideoSettings={setVideoSettings} tool={hasTool?tool:null} template={template?.title??null} onRemoveTool={()=>{filterTemplates({...templateFilters,tool:""});setHasTool(false);setTool("");setScene("");setTemplate(null);setPromptParameters([]);setFields({});}} onMore={onNavigate}/>
 {mode==="image"?<><SceneToolPicker selectedScene={scene} selectedTool={hasTool?tool:""} onSelect={(sceneName,name)=>selectTool(name,sceneName)} onBrowse={sceneName=>filterTemplates({...templateFilters,scene:sceneName,tool:hasTool&&scene===sceneName?tool:""})}/><div className={s.sectionBar}><strong>精选模板</strong><StudioButton className={s.textButton} onClick={()=>onNavigate("explore")}>全部模板 →</StudioButton></div><TemplateFilters value={templateFilters} onChange={filterTemplates} showScene={false} showTools={false}/>{templates.length?<>{templateCards}{templates.length>visibleTemplates&&<div className={s.templateMore}><StudioButton onClick={()=>setVisibleTemplates(count=>count+12)}>加载更多模板 <ArrowRight size={13}/></StudioButton></div>}</>:<div className={s.empty}>没有符合条件的模板<StudioButton className={s.textButton} onClick={()=>filterTemplates({...templateFilters,platform:"",category:""})}>重置筛选</StudioButton></div>}</>:<VideoScenePicker selected={hasTool?tool:""} onSelect={selectVideoTool} onProduct={()=>setPicker(true)}/>}</>}
 {view==="conversation"&&conversation&&<CreativeConversation token={token} key={conversation.id} job={conversation} header={conversationHeader} expertPanel={expertPanel} onChange={job=>{d.setJobs(old=>old.some(item=>item.id===job.id)?old.map(item=>item.id===job.id?job:item):[job,...old]);onSession(job,false);}} onNavigate={onNavigate} onOpenProduct={openProduct}/>}
 {view==="explore"&&<ExploreGallery onApply={applyTemplate}/>}

 </div>
 {platformDialog&&<PlatformSetDialog initialPlatform={platformDialog.template?templateFilters.platform||context.platform:context.platform} initialLanguage={context.language} onClose={()=>setPlatformDialog(null)} onConfirm={confirmPlatformSet}/>}
 {picker&&<ProductPicker multi={tool==="商品SKU组合图"} onClose={()=>setPicker(false)}/>}
 {templatePreview&&<TemplateDetailModal key={templatePreview.id} template={templatePreview} onClose={()=>setTemplatePreview(null)} onApply={()=>applyTemplate(templatePreview)}/>}



 </div>;
}
