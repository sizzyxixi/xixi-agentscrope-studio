"use client";
import {useEffect,useState} from 'react';
import {Modal} from '@heroui/react';
import {ChartNoAxesCombined,ShoppingBag,Store as OpeningStore,Check,X,Store} from 'lucide-react';
import {FormDialog,FormDialogFooter} from '@/components/hero-ui/form-dialog';
import {consoleApi,backgroundErrorMessage} from '@/lib/console-api';
import {StudioButton as Button,StudioInput as Input,StudioSelect as Select} from './StudioControls';
import type {AgentProfile} from './AgentEditor';
import {AgentAvatar} from './AgentAvatar';
import type {GuideProfile} from '@/lib/new-user-guide';
import catalog from './store-demo/market-preview.json';
import {claimShopsFromResources,isClaimShopAuthorized,type ClaimShop,type ShopResource} from './product-claim';
import {guideListingAgentId,storeHomeConnectedShops,selectionGuidePrompt,listingGuidePrompt,openingGuidePrompt,connectGuidePrompt,storeAnalysisGuidePrompt,productAnalysisGuidePrompt,type StoreHomeState} from '@/lib/guide-quick-start';
import s from './guide-quick-start.module.css';
export const guideAgentCatalog=catalog as AgentProfile[];
const platforms=['TikTok Shop','Temu','1688','Wildberries','SHEIN','Lazada','Shopee','AliExpress','其他'];
const icons=[ChartNoAxesCombined,OpeningStore,ShoppingBag,ShoppingBag];
const openedSteps=[{name:'连接店铺',description:'管理商品订单，掌握店铺与商品表现'},{name:'选品',description:'比较需求与竞争，发现潜力商品'},{name:'商品刊登',description:'AI 生成资料，一键刊登到目标店铺'},{name:'生成电商套图',description:'结合卖点与平台规则，生成电商套图'}];
type Props={previewState?:StoreHomeState;onConnected?:()=>void;accountId?:string;token?:string;profile:GuideProfile;agentId:string;onAgent?:(agent:AgentProfile)=>void;onPrompt:(prompt:string,slots?:string[])=>void;onCreate:(mode:'image'|'video')=>void;onEditProfile?:()=>void;onConversation?:(prompt:string)=>void;onListingShop?:(shop:ClaimShop,agent:AgentProfile)=>void};
export function GuideHomeRecommendations({accountId='guest',token='',previewState,onConnected,profile,agentId,onPrompt,onCreate}:Props){
 const key=`moonclaw-quick-start-v2:${accountId}`;
 const [ready,setReady]=useState(false),[hidden,setHidden]=useState(false),[localShops,setLocalShops]=useState<ClaimShop[]>([]),[remoteShops,setRemoteShops]=useState<ClaimShop[]>([]);
 const [dialog,setDialog]=useState<'connect'|'listing'|null>(null),[platform,setPlatform]=useState('TikTok Shop'),[name,setName]=useState(''),[mode,setMode]=useState('半托管店铺'),[authType,setAuthType]=useState('非美国（跨境、本地、非美国受益人）'),[region,setRegion]=useState(''),[authorizing,setAuthorizing]=useState(false);
 const [loading,setLoading]=useState(!!token&&!previewState),[error,setError]=useState(''),[revision,setRevision]=useState(0);
 useEffect(()=>{const id=requestAnimationFrame(()=>{try{const saved=JSON.parse(localStorage.getItem(key)||'{}');setHidden(!previewState&&saved.hidden===true);setLocalShops(Array.isArray(saved.shops)?saved.shops.filter((shop:ClaimShop)=>shop.presentationMock===true&&isClaimShopAuthorized(shop)):[]);}catch{setLocalShops([]);setHidden(false);}setReady(true);});return()=>cancelAnimationFrame(id);},[key,previewState]);
 useEffect(()=>{if(ready&&!previewState)try{localStorage.setItem(key,JSON.stringify({hidden,shops:localShops}));}catch{}},[key,ready,hidden,localShops,previewState]);
 useEffect(()=>{if(!token||previewState)return;const abort=new AbortController();void consoleApi<{resources:ShopResource[]}>(token,'resources?kind=shop','GET',undefined,abort.signal).then(result=>{if(!abort.signal.aborted){setRemoteShops(claimShopsFromResources(result.resources));setError('');setLoading(false);}}).catch(cause=>{if(!abort.signal.aborted){setError(backgroundErrorMessage(cause));setLoading(false);}});return()=>abort.abort();},[token,revision,previewState]);
 const shops=(previewState?(previewState==='connected'?storeHomeConnectedShops:[]):[...remoteShops,...localShops]).filter(shop=>isClaimShopAuthorized(shop)),connected=shops.length>0;
 const close=()=>{setDialog(null);setAuthorizing(false);};
 const connect=()=>{setPlatform('TikTok Shop');setName('');setRegion('');setAuthorizing(false);setDialog('connect');};
 const listing=()=>{if(connected){onPrompt(listingGuidePrompt.text,listingGuidePrompt.slots);return;}setDialog('listing');};
 const unopened=previewState?previewState==='unopened':profile.stage==='还未开店';
 const steps=unopened?[{name:'市场分析',description:'了解市场与竞争，找到经营方向'},{name:'开店指引',description:'了解入驻条件、费用与开店流程'},openedSteps[1]]:openedSteps;
 const action=(index:number)=>{
  if(unopened){
   if(index===2)onPrompt(selectionGuidePrompt.text,selectionGuidePrompt.slots);
   else if(index===1)onPrompt(openingGuidePrompt.text,openingGuidePrompt.slots);
   else onPrompt('帮我分析适合新手的跨境市场，优先考虑入驻门槛低、市场空间大、竞争相对缓和的平台，推荐几个适合的平台和目标市场。');
   return;
  }
  if(index===0)connect();else if(index===1)onPrompt(selectionGuidePrompt.text,selectionGuidePrompt.slots);else if(index===2)listing();else onCreate('image');
 };
 if(!ready||agentId!=='main')return null;
 return <section className={s.root} aria-label={hidden?'快捷功能':'新手指引'}>
  {hidden?<div className={s.quickActions} aria-label="快捷功能">{[
    {title:'选品',icon:ShoppingBag,run:()=>onPrompt(selectionGuidePrompt.text,selectionGuidePrompt.slots)},
    {title:'商品刊登',icon:OpeningStore,run:listing},
    {title:'店铺经营分析',icon:ChartNoAxesCombined,run:()=>onPrompt(storeAnalysisGuidePrompt.text,storeAnalysisGuidePrompt.slots)},
    {title:'商品表现分析',icon:ChartNoAxesCombined,run:()=>onPrompt(productAnalysisGuidePrompt.text,productAnalysisGuidePrompt.slots)},
  ].map(({title,icon:Icon,run})=><Button key={title} onClick={run}><Icon size={16}/>{title}</Button>)}</div>:<>

  <header><div><strong>新手指引</strong><span>{unopened?'从市场与平台开始，准备你的跨境生意':'从连接店铺开始，完成你的第一轮商品经营'}</span></div><Button aria-label="关闭新手指引" onClick={()=>setHidden(true)}><X size={17}/></Button></header>
  <div className={s.steps} data-count={steps.length}>
   {steps.map((step,index)=>{
    const Icon=icons[index];
    const complete=!unopened&&index===0&&connected;
    return <Button key={step.name} className={s.card} onClick={()=>action(index)}>
     <span className={s.cardTop}><span className={s.featureIcon} data-tone={index===0?'blue':index===1?'orange':'pink'}><Icon size={20} strokeWidth={1.7}/></span><span className={s.stepNumber}>{complete?<Check size={20} aria-label="已完成"/>:String(index+1).padStart(2,'0')}</span></span>
     <strong>{step.name}</strong>
     <span className={s.cardDescription}>{step.description}</span>
    </Button>;
   })}
  </div>
 </>}
 {dialog==='connect'&&<FormDialog title={authorizing?'确认授权结果':'新增店铺'} description={authorizing?undefined:'通过平台授权将店铺接入 MoonClaw 系统'} onClose={close} className={s.dialog}>
 {authorizing?<div className={s.body}><Store size={32}/><h3>{name}</h3><p>{platform} · {region}</p><p>请完成平台授权后确认连接。</p><p className={s.note}>当前为前端交互预览，确认仅保存本地连接状态。</p></div>:<div className={s.body}><label>选择平台</label><div className={s.platforms} role="group" aria-label="授权平台">{platforms.map(value=><Button key={value} aria-pressed={platform===value} onClick={()=>{setPlatform(value);setRegion('');}}>{value!=='其他'&&<AgentAvatar value={guideAgentCatalog.find(agent=>agent.id===guideListingAgentId(value))?.config.avatar??value.slice(0,1)} className={s.platformAvatar}/>} {value}</Button>)}</div>{platform!=='其他'&&<><label htmlFor="guide-shop-name">店铺名称</label><Input id="guide-shop-name" placeholder="请输入店铺名称" value={name} maxLength={100} onChange={event=>setName(event.target.value)}/><label>店铺类型</label><div className={s.radios}>{['全托管店铺','半托管店铺'].map(value=><label key={value}><input type="radio" name="guide-shop-mode" checked={mode===value} onChange={()=>setMode(value)}/>{value}</label>)}</div>{platform==='TikTok Shop'&&<><label>授权类型</label><div className={s.radios}>{['美国本土店铺（美国受益人）','非美国（跨境、本地、非美国受益人）'].map(value=><label key={value}><input type="radio" name="guide-auth-type" checked={authType===value} onChange={()=>setAuthType(value)}/>{value}</label>)}</div></>}<label>授权区域</label><Select aria-label="授权区域" value={region} onChange={event=>setRegion(event.target.value)}><option value="">请选择</option>{['美国','英国','泰国','马来西亚','菲律宾','越南','印尼','欧盟','俄罗斯','中国'].map(value=><option key={value}>{value}</option>)}</Select></>}</div>}
 <FormDialogFooter><Button onClick={close}>取消</Button><Button className={s.primary} disabled={platform!=='其他'&&(!name.trim()||!region)} onClick={()=>{if(platform==='其他'){close();onPrompt(connectGuidePrompt.text,connectGuidePrompt.slots);return;}if(!authorizing){setAuthorizing(true);return;}const shop:ClaimShop={id:`guide-preview-${crypto.randomUUID()}`,name:name.trim(),platform,site:region,currency:'',active:true,authorized:true,presentationMock:true};setLocalShops(old=>[...old,shop]);onConnected?.();close();}}>{platform==='其他'?'确认授权':authorizing?'确认已完成授权':'去授权'}</Button></FormDialogFooter></FormDialog>}
 {dialog==='listing'&&<Modal.Backdrop isOpen onOpenChange={open=>{if(!open)close();}} className={s.listingBackdrop}>
  <Modal.Container placement="center" className={s.listingContainer}>
   <Modal.Dialog className={s.listingDialog} aria-label={loading?'正在读取店铺':error?'读取店铺失败':'商品刊登需要先连接店铺'}>
    <button type="button" className={s.listingClose} aria-label="关闭弹窗" onClick={close}><X size={18}/></button>
    <span className={s.listingSymbol} aria-hidden="true"><Store size={25} strokeWidth={1.6}/></span>
    <Modal.Heading className={s.listingHeading}>{loading?'正在读取店铺':error?'读取店铺失败':'商品刊登需要先连接店铺'}</Modal.Heading>
    {error&&!loading&&<p role="alert" className={s.listingError}>{error}</p>}
    {!loading&&(error?<Button className={`${s.primary} ${s.listingAction}`} onClick={()=>{setLoading(true);setRevision(value=>value+1);}}>重试</Button>:<Button className={`${s.primary} ${s.listingAction}`} onClick={connect}>连接店铺</Button>)}
   </Modal.Dialog>
  </Modal.Container>
 </Modal.Backdrop>}
 </section>;
}
