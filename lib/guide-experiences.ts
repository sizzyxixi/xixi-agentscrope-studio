import { emptyGuideProfile, undecidedGuideOption, guideProblemOptions, guideSelectedProblems, type GuideProfile } from './new-user-guide';
export type GuideScenario = 'undecided'|'targeted'|'learning'|'scale'|'new-shop';
export type GuideExampleKind = 'undecided'|'targeted'|'learning';
export const guideScenarios: {id:GuideScenario;title:string;description:string;example?:GuideExampleKind}[] = [
 {id:'undecided',title:'尚未开店 · 没想好市场',description:'比较平台、投入与入驻路径，找到适合自己的起点。',example:'undecided'},
 {id:'targeted',title:'尚未开店 · 已有目标',description:'从目标平台和市场出发，梳理开店准备。',example:'targeted'},
 {id:'learning',title:'学习了解',description:'先认识跨境经营，再看看 MoonClaw 能帮什么忙。',example:'learning'},
 {id:'scale',title:'规模经营',description:'连接店铺，找到适合当前平台的经营能力。'},
 {id:'new-shop',title:'已开店，期待出单',description:'做好选品、上架与营销，推进下一笔订单。'},
];
export function guideScenarioProfile(id:GuideScenario,current?:GuideProfile|null):GuideProfile{
 const base=current??emptyGuideProfile();
 if(id==='undecided')return {...emptyGuideProfile(),stage:'还未开店',platforms:[undecidedGuideOption],markets:[undecidedGuideOption]};
 if(id==='learning')return {...emptyGuideProfile(),stage:'先学习了解'};
 const platforms=base.platforms.filter(v=>v!==undecidedGuideOption),markets=base.markets.filter(v=>v!==undecidedGuideOption);
 return {...base,stage:id==='targeted'?'还未开店':id==='scale'?'规模经营':'已开店，期待出单',platforms:platforms.length?platforms:['Tiktok'],markets:markets.length?markets:['美国'],category:base.category||'家居家装'};
}
const platformAgentIds:Record<string,string>={Tiktok:'official-tiktok','TikTok Shop':'official-tiktok',Temu:'official-temu',Wildberries:'official-wildberries',Shopee:'official-shopee',Aliexpress:'official-aliexpress',Lazada:'official-lazada',Shein:'official-shein','1688':'official-1688',Amazon:'official-amazon'};
export function guideAgentIds(profile?:GuideProfile|null):string[]{return profile?.stage==='先学习了解'?[]:[...new Set((profile?.platforms??[]).flatMap(v=>platformAgentIds[v]?[platformAgentIds[v]]:[]))];}
export function guideShowsAgentRecommendations(profile:GuideProfile):boolean{
 return profile.stage!=='还未开店'||profile.platforms.some(value=>value!==undecidedGuideOption&&(value!=='其他'||!!profile.otherPlatform?.trim()));
}
export function defaultGuideAgentId(profile?:GuideProfile|null):string{
 const ids=guideAgentIds(profile);
 return profile?.platforms.length===1&&ids.length===1?ids[0]:'main';
}

export type GuideHomeFeature={id:string;title:string;action:{type:'chat';prompt:string}|{type:'create';mode:'image'|'video'}};
const homeFeatures:Record<string,GuideHomeFeature>={
 connect:{id:'connect',title:'连接店铺',action:{type:'chat',prompt:'帮我连接店铺，先检查当前授权情况，再引导我完成店铺授权。'}},
 selection:{id:'selection',title:'选品',action:{type:'chat',prompt:'请结合我的平台、市场与类目，梳理选品方向，比较需求、竞争与利润空间，形成待验证的商品清单。'}},
 listing:{id:'listing',title:'商品刊登',action:{type:'chat',prompt:'帮我准备商品刊登，先确认目标店铺与商品范围，再梳理资料和平台要求。'}},
 analysis:{id:'analysis',title:'经营分析',action:{type:'chat',prompt:'帮我分析店铺经营情况，先确认店铺与时间范围，结合销售、流量、转化、成本与利润，定位问题并梳理下一步行动。'}},
 image:{id:'image',title:'电商图设计',action:{type:'create',mode:'image'}},
 video:{id:'video',title:'视频创作',action:{type:'create',mode:'video'}},
 advertising:{id:'advertising',title:'广告投流',action:{type:'chat',prompt:'帮我梳理广告投流方案，先确认平台、店铺、推广商品、预算和目标，再分析账户与投放数据，给出优化建议。'}},
 market:{id:'market',title:'市场分析',action:{type:'chat',prompt:'请结合我的货源、经营条件与目标，比较候选市场的需求、竞争和履约安排，帮我明确需要验证的市场方向。'}},
 opening:{id:'opening',title:'开店指导',action:{type:'chat',prompt:'帮我梳理开店准备，先核实目标平台、市场和主体条件，再整理入驻资料、履约安排与筹备顺序。'}},
 learnSelection:{id:'learnSelection',title:'了解选品方向',action:{type:'chat',prompt:'我想了解选品方向，帮我梳理新手如何开展选品。'}},
 learnMarket:{id:'learnMarket',title:'选择目标市场',action:{type:'chat',prompt:'我还没确定目标市场，帮我梳理应该怎么选。'}},
 learnOpening:{id:'learnOpening',title:'了解开店流程',action:{type:'chat',prompt:'先带我了解开店的完整流程，以及每一步要准备什么。'}},
 learnPlan:{id:'learnPlan',title:'制定起步计划',action:{type:'chat',prompt:'我想循序渐进地学习，帮我安排一份跨境经营起步计划。'}},
};
export function guideHomeFeatures(profile?:GuideProfile|null):GuideHomeFeature[]{
 const ids=profile?.stage==='规模经营'?['connect','selection','listing','analysis','image','video','advertising']
  :profile?.stage==='已开店，期待出单'?['connect','selection','listing','analysis','image']
  :profile?.stage==='还未开店'?['market','opening','selection','image']
  :['learnSelection','learnMarket','learnOpening','learnPlan'];
 const selected=guideSelectedProblems(profile??emptyGuideProfile());
 const preferred=selected.flatMap(title=>guideProblemOptions(profile?.stage??'').find(item=>item.title===title)?.features??[]).filter(id=>ids.includes(id));
 return [...new Set([...preferred,...ids])].map(id=>id==='analysis'&&selected.includes('分析商品表现')?{...homeFeatures[id],action:{type:'chat' as const,prompt:selected.includes('看清经营问题')?'帮我同时分析店铺整体经营和商品表现，先确认店铺、商品与时间范围，再梳理销售、成本、利润以及商品曝光、点击、加购、转化与销量，识别异常并提出优化建议。':'帮我分析商品表现，先确认店铺、商品与时间范围，再查看曝光、点击、加购、转化与销量，识别异常并提出优化建议。'}}:homeFeatures[id]);
}
export function guideHomePrompt(profile:GuideProfile,prompt:string):string{
 const describe=(values:string[],other?:string)=>values.filter(value=>value!==undecidedGuideOption).map(value=>value==='其他'?other?.trim()||'':value==='Tiktok'?'TikTok':value).filter(Boolean).join('、');
 const platforms=describe(profile.platforms,profile.otherPlatform),markets=describe(profile.markets,profile.otherMarket);
 const category=profile.category==='其他'?profile.otherCategory?.trim():profile.category;
 const lines=[`我的经营画像：${guideProfileSummary(profile).title}。`];
 if(profile.stage!=='先学习了解'){
  if(platforms)lines.push(`经营平台：${platforms}。`);
  if(markets)lines.push(`目标市场：${markets}。`);
  if(category)lines.push(`主营类目：${category}。`);
  const concerns=guideSelectedProblems(profile);if(concerns.length)lines.push(`当前重点：${concerns.join('、')}。`);
 }
 return [...lines,'',prompt].join('\n');
}

const growthProfileGoals:Record<string,{focus:string}>={
 '找到潜力商品':{focus:'拓展选品方向，寻找新的增长机会'},
 '提高上新效率':{focus:'提升资料整理与商品上架效率'},
 '提升内容产出':{focus:'提升商品图片与视频的内容产出'},
 '优化营销投放':{focus:'优化活动与广告投放表现'},
 '看清经营问题':{focus:'梳理销售、成本与利润，定位经营问题'},
 '分析商品表现':{focus:'分析商品曝光、点击、加购、转化与销量，发现优化机会'},
};
export function guideProfileSummary(profile?:GuideProfile|null):{title:string;description:string}{
 if(!profile?.stage)return {title:'学习探索',description:'从选品、市场与开店流程开始，逐步明确经营方向。'};
 if(profile.stage==='先学习了解')return {title:'学习探索',description:'了解跨境经营全流程，通过选品、市场与开店指引建立经营认知。'};
 const choices=(values:string[],other?:string)=>[...new Set(values.filter(value=>value!==undecidedGuideOption).map(value=>value==='其他'?other?.trim()||'':value==='Tiktok'||value==='TikTok Shop'?'TikTok':value).filter(Boolean))];
 const platforms=choices(profile.platforms,profile.otherPlatform),markets=choices(profile.markets,profile.otherMarket);
 const category=profile.category==='其他'?profile.otherCategory?.trim()||'':profile.category;
 const context=`${markets.length?`面向${markets.join('、')}市场，`:''}${category?`聚焦${category}品类，`:''}`;
 if(profile.stage==='还未开店')return platforms.length?{title:'开店筹备',description:`${context}正在梳理入驻路径、选品与履约安排。`}:{title:'开店筹备',description:`${context}正在探索适合自己的平台与商品方向，建立开店准备计划。`};
 if(profile.stage==='已开店，期待出单')return {title:'起步经营',description:`${context}重点做好选品、商品上架与订单转化。`};
 const goal=growthProfileGoals[guideSelectedProblems(profile)[0]??''];
 return {title:'规模经营',description:`${context}${goal?.focus??'提升经营效率，持续改善利润与增长'}。`};
}
