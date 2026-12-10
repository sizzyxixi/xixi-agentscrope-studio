import type { AgentProfile } from './AgentEditor';

export type AgentSkill = { id: string; name: string; content?: string; builtin?: boolean; config?: { source?: string; package?: string; origin?: string; created_by?: string; generated_by?: string; description?: string } };
export const builtinSkills: AgentSkill[] = [
  { id: 'platform-product', name: '商品资料整理', builtin: true, content: '# 商品资料整理\n\n将零散商品资料整理为可用于刊登的结构化信息。\n\n## 处理方式\n- 识别商品名称、规格、价格与卖点。\n- 标明缺失信息并向用户确认。\n- 输出资料清单，不编造未知参数。' },
  { id: 'platform-copy', name: '多语言文案', builtin: true, content: '# 多语言文案\n\n根据目标市场和渠道生成符合当地表达习惯的商品文案。\n\n## 处理方式\n- 确认语言、市场和受众。\n- 保留品牌、规格与事实。\n- 避免绝对化功效和未经核实的承诺。' },
  { id: 'platform-analysis', name: '店铺经营分析', builtin: true, content: '# 店铺经营分析\n\n结合已授权的经营数据，整理销售表现和待办建议。\n\n## 处理方式\n- 明确店铺与统计周期。\n- 对照销售、转化与商品表现。\n- 区分事实、推测和建议。' },
];
export function isBuiltinSkill(skill: AgentSkill) { return !!skill.builtin || !!skill.config?.package || ['platform', 'builtin', 'anthropics'].includes(skill.config?.source || '') || skill.config?.origin === 'platform'; }
export function isAgentCreatedSkill(skill: AgentSkill) { return !isBuiltinSkill(skill) && (skill.config?.created_by === 'agent' || skill.config?.generated_by === 'agent' || skill.config?.origin === 'agent'); }
export function memorySummaries(items: { name: string; content?: string }[]) {
  return [...new Set(items.flatMap(item => (item.content || item.name).split(/\n+/).map(line => line.replace(/^\s*(?:[-*•]|\d+[.)、])\s*/, '').trim()).filter(line => line && !line.startsWith('#'))))];
}
export type AgentShareSnapshot = { version: 1; agent: AgentProfile; skills: AgentSkill[]; tools: {id:string;name:string}[]; memories: string[]; platform: boolean };
export const demoMemorySummaries = ['主要面向美国站美妆品类，品牌统一使用 LunaBloom。', '定价参考成本 × 2.8，并保留至少 15% 毛利。', '文案使用短句、卖点前置，避免绝对化功效承诺。', '成分必须先查询 INCI 信息，核实后回填。'];
export const demoCustomSkills: AgentSkill[] = [{ id:'beauty-listing-skill',name:'美妆 TikTok 刊登规范',config:{origin:'agent',description:'按训练中沉淀的规则生成刊登草稿。'},content:'# 美妆 TikTok 刊登规范\n\n## 适用场景\n美国站美妆商品的 TikTok Shop 刊登。\n\n## 执行规则\n- 品牌统一为 LunaBloom。\n- 售价参考成本 × 2.8，保留至少 15% 毛利。\n- 文案短句、卖点前置，避免绝对化功效承诺。\n- 成分先查询 INCI 信息、核实后回填。\n\n## 输出\n生成标题、卖点、建议售价和待确认信息，提交前请用户确认。'}, {id:'beauty-review-skill',name:'新品刊登检查清单',config:{origin:'user'},content:'# 新品刊登检查清单\n\n检查商品规格、品牌授权、成分来源、标题与图片是否完整。对缺失信息列出待办，确认后再进入下一步。'}];
const listingSkillExamples = [
  ['shop-ledger', '店铺台账整理', '按平台、站点和店铺整理经营台账，标明缺失字段并生成待确认清单。', 'user'],
  ['temu-us-listing', 'Temu 美区刊登', '核对美区刊登所需的商品属性、规格、图片与合规说明，整理刊登草稿。', 'agent'],
  ['temu-managed-listing', 'Temu 半托管刊登规范', '根据半托管业务要求检查商品资料、履约信息和刊登字段，缺失信息先向用户确认。', 'agent'],
  ['shopee-id-listing', 'Shopee 印尼刊登模板', '将商品资料整理为适合 Shopee 印尼站的标题、卖点、类目和规格信息。', 'user'],
  ['tiktok-us-mx', 'TikTok 美墨刊登模板', '按美国和墨西哥目标市场整理语言、币种、规格与刊登文案，分别列出待确认项。', 'agent'],
  ['1688-category', '1688 类目映射', '依据商品用途、材质和规格匹配目标类目，对无法确定的类目提供候选项。', 'agent'],
  ['tiktok-sea', 'TikTok 东南亚五国刊登', '按不同站点分别整理本地化标题、卖点和商品属性，并核对站点差异。', 'user'],
  ['wb-product-image', 'WB 商品生图规范', '根据商品特征整理主图与场景图需求，保持主体一致，并输出尺寸和构图要求。', 'agent'],
] as const;
demoCustomSkills.push(...listingSkillExamples.map(([id, name, description, origin]) => ({
  id: `demo-skill-${id}`, name, config: { origin, description },
  content: `# ${name}\n\n## 适用场景\n${description}\n\n## 处理方式\n- 先确认目标店铺、市场和商品资料。\n- 根据已确认的规则整理内容，缺失信息不自行补造。\n- 输出处理结果和待确认项，交由用户确认后继续。`,
})));

export function createShareSnapshot(agent: AgentProfile, skills: AgentSkill[], tools: {id:string;name:string}[], memories: string[]): AgentShareSnapshot {
  const platform=!!agent.builtin;
  // Tool templates carry names only. Credentials and endpoints never enter demo links.
  return {version:1,platform,agent:{id:agent.id,name:agent.name,enabled:true,builtin:platform,content:platform?'':agent.content,config:{avatar:agent.config.avatar,description:agent.config.description}},skills:skills.filter(item=>!isBuiltinSkill(item)).map(item=>({id:item.id,name:item.name,content:item.content,config:{origin:isAgentCreatedSkill(item)?'agent':item.config?.origin,description:item.config?.description}})),tools:platform?[]:tools.map(({id,name})=>({id,name})),memories:[...memories]};
}
export function encodeShareSnapshot(snapshot: AgentShareSnapshot) { return btoa(Array.from(new TextEncoder().encode(JSON.stringify(snapshot)), byte => String.fromCharCode(byte)).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); }
export function decodeShareSnapshot(encoded: string): AgentShareSnapshot {
  if(!encoded||encoded.length>80000)throw new Error('分享链接无效或内容过大。');
  const raw=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(encoded.replace(/-/g,'+').replace(/_/g,'/')), char=>char.charCodeAt(0))));
  const text=(value:unknown,max=12000)=>typeof value==='string'&&value.length<=max;
  if(raw?.version!==1||typeof raw.platform!=='boolean'||!raw.agent||!text(raw.agent.id,200)||!text(raw.agent.name,100)||!text(raw.agent.content)||!raw.agent.config||(raw.agent.config.description!==undefined&&!text(raw.agent.config.description,300))||(raw.agent.config.avatar!==undefined&&!text(raw.agent.config.avatar,300))||!Array.isArray(raw.skills)||raw.skills.length>100||!raw.skills.every((item:AgentSkill)=>item&&text(item.id,200)&&text(item.name,100)&&(item.content===undefined||text(item.content))&&(!item.config||(typeof item.config==='object'&&(item.config.description===undefined||text(item.config.description,300))&&(item.config.origin===undefined||text(item.config.origin,30)))))||!Array.isArray(raw.tools)||raw.tools.length>100||!raw.tools.every((item:{id:string;name:string})=>item&&text(item.id,200)&&text(item.name,100))||!Array.isArray(raw.memories)||raw.memories.length>100||!raw.memories.every((item:unknown)=>text(item,2000)))throw new Error('分享链接格式无效。');
  return createShareSnapshot({...raw.agent,builtin:raw.platform},raw.skills,raw.tools,raw.memories);
}
export const installedShareKey='agent-share-demo-install-v1';
export function sharedAgentWelcome(snapshot:AgentShareSnapshot) {
  return `你好，我是 **${snapshot.agent.name}**。\n\n${snapshot.agent.config.description||'我会结合已有技能，帮你梳理目标并完成工作。'}\n\n### 我能做什么\n${snapshot.skills.length?snapshot.skills.map(item=>`- ${item.name}`).join('\n'):'- 整理商品资料、生成文案与分析经营表现'}${snapshot.memories.length?`\n\n已带入分享时勾选的 ${snapshot.memories.length} 条会话记忆。我会参考这些背景协助你，后续记忆在本对话中独立沉淀。`:''}${snapshot.tools.length?'\n\n工具模板已带入，使用前需要连接你自己的账号。':''}\n\n你想先做什么？`;
}
