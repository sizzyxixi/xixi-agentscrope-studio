/** Unknown platforms and unavailable agents fall back to the general assistant. */
export function guideListingAgentId(platform:string):string{
 const ids:Record<string,string>={tiktok:'official-tiktok',tiktokshop:'official-tiktok',temu:'official-temu',wildberries:'official-wildberries',shein:'official-shein',lazada:'official-lazada',shopee:'official-shopee',aliexpress:'official-aliexpress','1688':'official-1688',amazon:'official-amazon'};
 return ids[platform.toLowerCase().replace(/[\s_-]/g,'')]??'main';
}

export type StoreHomeState = 'unopened' | 'opened' | 'connected';
/** Preview records stay separate from saved authorizations and service resources. */
export const storeHomeConnectedShops = [
 {id:'guide-demo-lazada',name:'MoonClaw Lazada 新加坡店',platform:'Lazada',site:'SG',currency:'SGD',active:true,authorized:true,presentationMock:true as const},
 {id:'guide-demo-temu',name:'MoonClaw Temu 美国店',platform:'Temu',site:'US',currency:'USD',active:true,authorized:true,presentationMock:true as const},
];

export const selectionGuidePrompt={
 text:'帮我找货，面向 Tiktok 美国 市场。\n\n类目范围：美妆；关注周期：近1个月。\n\n关注信号：月销量增长趋势>=10%。新品上架时间 <= 6个月。',
 slots:['Tiktok','美国','美妆','近1个月','月销量增长趋势>=10%','新品上架时间 <= 6个月'],
};
export const listingGuidePrompt={text:'将[SKU123456]刊登到我的店铺[店铺名称]',slots:['[SKU123456]','[店铺名称]']};
export const openingGuidePrompt={text:'我想了解平台：tiktok，市场：马来西亚 的开店政策，条件，费用以及如何入驻。',slots:['tiktok','马来西亚']};
export const connectGuidePrompt={text:'我帮连接店铺，平台：[平台名称]，区域：[美国]。',slots:['[平台名称]','[美国]']};
export const storeAnalysisGuidePrompt={text:'帮我分析店铺[店铺名称]近[30天]的经营表现，重点查看销售、订单、转化与利润，并给出优化建议。',slots:['[店铺名称]','[30天]']};
export const productAnalysisGuidePrompt={text:'帮我分析店铺[店铺名称]中商品[SKU货号]的曝光、点击、加购与转化表现，并给出优化建议。',slots:['[店铺名称]','[SKU货号]']};
/** Highlight exact template values without changing the editable message. */
export function guidePromptParts(text:string,slots:string[]):{text:string;slot:boolean}[]{
 const values=[...new Set(slots.filter(Boolean))].sort((a,b)=>b.length-a.length);
 const parts:{text:string;slot:boolean}[]=[];
 let start=0,cursor=0;
 while(cursor<text.length){
  const match=values.find(value=>text.startsWith(value,cursor));
  if(!match){cursor++;continue;}
  if(cursor>start)parts.push({text:text.slice(start,cursor),slot:false});
  parts.push({text:match,slot:true});cursor+=match.length;start=cursor;
 }
 if(start<text.length)parts.push({text:text.slice(start),slot:false});
 return parts;
}
