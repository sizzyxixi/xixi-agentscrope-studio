import { profileOnboardingComplete } from './agent-task-entry';

export const guideStages = [
  { name: '还未开店', description: '了解开店流程，准备开启跨境生意' },
  { name: '已开店，期待出单', description: '做好选品和上架，争取首单或更多订单' },
  { name: '规模经营', description: '提高经营效率，持续改善利润与增长' },
  { name: '先学习了解', description: '先了解跨境经营，看看 MoonClaw 能帮我做什么' },
] as const;
export type GuideProfile = { stage: string; platforms: string[]; markets: string[]; mode: string; category: string; otherPlatform?: string; otherMarket?: string; problem?: string; problems?: string[]; otherCategory?: string };
export const emptyGuideProfile = (): GuideProfile => ({ stage: '', platforms: [], markets: [], mode: '', category: '', otherPlatform: '', otherMarket: '', problem: '', problems: [], otherCategory: '' });
export function normalizeGuideProfile(value: unknown): GuideProfile | null {
  if (!value || typeof value !== 'object') return null;
  const p = value as Partial<GuideProfile>;
  if (typeof p.stage !== 'string' || !Array.isArray(p.platforms) || !p.platforms.every(v => typeof v === 'string') || !Array.isArray(p.markets) || !p.markets.every(v => typeof v === 'string') || typeof p.mode !== 'string' || typeof p.category !== 'string') return null;
  if (p.problems !== undefined && (!Array.isArray(p.problems) || !p.problems.every(value => typeof value === 'string'))) return null;
  const aliases: Record<string, string> = { '筹备开店': '还未开店', '已经开店': '已开店，期待出单', '规模运营': '规模经营', '其他': '先学习了解' };
  const stage = aliases[p.stage] || p.stage;
  if (stage && !guideStages.some(item => item.name === stage)) return null;
  const category = ['尚未确定','尚未确认'].includes(p.category) ? '' : p.category;
  const selections=guideSelectedProblems({...p,stage} as GuideProfile);
  return { stage, problems: selections, platforms: [...p.platforms], markets: [...p.markets], mode: p.mode, category: category && !guideCategories.includes(category) ? '其他' : category, otherCategory: category && !guideCategories.includes(category) ? category : typeof p.otherCategory === 'string' ? p.otherCategory : '', otherPlatform: typeof p.otherPlatform === 'string' ? p.otherPlatform : '', otherMarket: typeof p.otherMarket === 'string' ? p.otherMarket : '', problem: typeof p.problem === 'string' ? p.problem : '' };
}
export function restoreGuide(record: unknown, legacy: unknown) {
  const saved = record && typeof record === 'object' ? record as { profile?: unknown; draft?: unknown } : {};
  const old = legacy && typeof legacy === 'object' ? legacy as { profile?: unknown; draftProfile?: unknown } : {};
  const completed = profileOnboardingComplete(record, legacy);
  return { completed, profile: normalizeGuideProfile(completed ? saved.profile ?? old.profile : saved.draft ?? old.draftProfile) ?? emptyGuideProfile() };
}

export const guidePlatforms = ['Tiktok','Temu','Wildberries','Shopee','Aliexpress','Lazada','Shein','1688','其他'];
export const guideMarkets = ['美国','泰国','印尼','澳洲','马来西亚','菲律宾','越南','欧盟','新西兰','中亚','墨西哥','其他'];
export const undecidedGuideOption = '还没想好，帮我挑选';
export const guideCategories = ['服饰鞋包','家居家装','美妆个护','数码家电','母婴玩具','运动户外','其他'];
export type GuideProblem={title:string;description:string;capabilities:string;features:string[]};
export const guideStartupProblems:GuideProblem[]=[
 {title:'连接经营店铺',description:'完成店铺授权，开始使用经营功能',capabilities:'店铺授权与连接',features:['connect']},
 {title:'确定首批商品',description:'找到适合目标市场、值得尝试的商品',capabilities:'选品方向与商品建议',features:['selection']},
 {title:'完成商品上架',description:'整理商品资料，将商品刊登到店铺',capabilities:'商品资料整理与刊登',features:['listing']},
 {title:'完善商品图片',description:'准备主图、详情图，让商品展示更清晰',capabilities:'商品图片创作',features:['image']},
 {title:'了解店铺表现',description:'查看访问、点击与订单，找到需要改进的地方',capabilities:'店铺基础经营分析',features:['analysis']},
];
export const guideProblems:GuideProblem[]=[
 {title:'找到潜力商品',description:'拓展选品方向，寻找新的增长机会',capabilities:'选品建议、市场与竞品分析',features:['selection']},
 {title:'提高上新效率',description:'减少商品资料整理与刊登的重复工作',capabilities:'商品资料整理、批量刊登',features:['listing']},
 {title:'提升内容产出',description:'更高效地制作商品图片与视频',capabilities:'生图、生视频',features:['image','video']},
 {title:'优化营销投放',description:'分析活动与广告表现，找到优化方向',capabilities:'营销分析、广告投流分析',features:['advertising']},
 {title:'看清经营问题',description:'分析销售、成本与利润，定位经营异常',capabilities:'店铺整体经营报告、诊断建议',features:['analysis']},
 {title:'分析商品表现',description:'查看商品曝光、点击、加购、转化与销量，发现异常和优化机会',capabilities:'商品曝光、点击、加购、转化与销量分析',features:['analysis']},
 {title:'先看适合我的功能',description:'暂时没有明确目标，先了解可用能力',capabilities:'按平台展示能力入口',features:[]},
];
export function guideProblemOptions(stage:string):GuideProblem[]{return stage==='已开店，期待出单'?guideStartupProblems:stage==='规模经营'?guideProblems:[];}
export function guideSelectedProblems(profile:GuideProfile):string[]{
 const values=profile.problems?.length?profile.problems:profile.problem?[profile.problem]:[];
 const allowed=guideProblemOptions(profile.stage);
 return [...new Set(values.filter(title=>allowed.some(item=>item.title===title)))];
}
export function toggleGuideProblem(profile:GuideProfile,title:string):GuideProfile{
 if(!guideProblemOptions(profile.stage).some(item=>item.title===title))return profile;
 const selected=guideSelectedProblems(profile);
 let next:string[];
 if(selected.includes(title))next=selected.filter(value=>value!==title);
 else if(title==='先看适合我的功能')next=[title];
 else {next=selected.filter(value=>value!=='先看适合我的功能');if(next.length>=3)return profile;next=[...next,title];}
 return {...profile,problems:next,problem:''};
}
export function guideMarketOptions(): string[] { return [...guideMarkets]; }
export function toggleGuideOption(selected:string[],value:string):string[]{
 if(selected.includes(value))return selected.filter(v=>v!==value);
 return value===undecidedGuideOption?[value]:[...selected.filter(v=>v!==undecidedGuideOption),value];
}
export function updateGuideChoice(profile:GuideProfile,key:'platforms'|'markets',value:string):GuideProfile{
 const next={...profile,[key]:toggleGuideOption(profile[key],value)};
 if(key==='platforms'&&!next.platforms.includes('其他'))next.otherPlatform='';
 if(key==='markets'&&!next.markets.includes('其他'))next.otherMarket='';
 return next;
}
export function guideCanContinue(p:GuideProfile):boolean{
 if(p.stage==='先学习了解')return true;
 const choices=(key:'platforms'|'markets',other:string|undefined)=>p[key].length>0&&(!p[key].includes('其他')||!!other?.trim())&&(p.stage==='还未开店'||!p[key].includes(undecidedGuideOption));
 return choices('platforms',p.otherPlatform)&&choices('markets',p.otherMarket)&&p.markets.every(v=>guideMarkets.includes(v)||p.stage==='还未开店'&&v===undecidedGuideOption)&&(p.stage==='还未开店'||!!p.category.trim()&&!['尚未确定','尚未确认'].includes(p.category)&&(p.category!=='其他'||!!p.otherCategory?.trim()))&&(!guideProblemOptions(p.stage).length||guideSelectedProblems(p).length>=1&&guideSelectedProblems(p).length<=3&&(!guideSelectedProblems(p).includes('先看适合我的功能')||guideSelectedProblems(p).length===1));
}
export function guideConversationPrompt(p:GuideProfile):string{
 if(p.stage==='先学习了解')return '我想先学习了解跨境经营，请介绍 MoonClaw 能帮我做什么，以及适合新手的开始方式。';
 const describe=(values:string[],other?:string)=>values.map(v=>v==='其他'?other?.trim()||'其他':v).join('、');
 const lines=[`我目前${p.stage}，平台：${describe(p.platforms,p.otherPlatform)}；市场：${describe(p.markets,p.otherMarket)}。`];
 if(p.stage==='还未开店')lines.push(p.platforms.includes(undecidedGuideOption)||p.markets.includes(undecidedGuideOption)?'请引导我选择适合的平台和市场，先了解我的情况，再给出建议。':'请根据我的平台和市场选择，帮我梳理开店准备和下一步行动。');
 else{lines.push(`主营类目：${p.category==='其他'?p.otherCategory?.trim():p.category}。`);const selected=guideSelectedProblems(p).map(title=>guideProblemOptions(p.stage).find(item=>item.title===title)!);if(selected.length)lines.push(`当前关注：${selected.map(item=>item.title).join('、')}。请重点介绍${selected.map(item=>item.capabilities).join('；')}，并引导我开始。`);if(p.stage==='已开店，期待出单')lines.push('请结合我的店铺情况，帮我梳理选品、上架和争取订单的下一步行动。');}
 return lines.join('\n');
}
