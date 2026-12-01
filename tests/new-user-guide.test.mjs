import assert from 'node:assert/strict';
import test from 'node:test';
import {registerHooks} from 'node:module';
registerHooks({resolve(specifier,context,next){return next(specifier==='./agent-task-entry'?specifier+'.ts':specifier,context);}});
const {restoreGuide,normalizeGuideProfile,emptyGuideProfile,guideStages}=await import('../lib/new-user-guide.ts');
const profile={stage:'已经开店',platforms:['Amazon'],markets:['北美'],mode:'精品',category:'家居'};
test('explicit guide remains available to completed and skipped users',()=>{
 assert.equal(restoreGuide({completed:true,profile},null).completed,true);
 assert.equal(restoreGuide({completed:true,profile:null},null).completed,true);
 assert.deepEqual(restoreGuide(null,null),{completed:false,profile:emptyGuideProfile()});
});
test('legacy stage names restore into the new options without losing directions',()=>{
 for(const [old,current] of [['筹备开店','还未开店'],['已经开店','已开店，期待出单'],['规模运营','规模经营'],['其他','先学习了解']]){
  const restored=restoreGuide(null,{profileFlowVersion:2,profile:{...profile,stage:old}});
  assert.equal(restored.profile.stage,current);assert.deepEqual(restored.profile.platforms,['Amazon']);assert.equal(restored.completed,true);
 }
 assert.equal(guideStages.length,4);
});
test('drafts do not mark completion and malformed profiles initialize safely',()=>{
 assert.equal(restoreGuide({completed:false,draft:profile},null).completed,false);
 assert.equal(normalizeGuideProfile({...profile,platforms:[null]}),null);
 assert.deepEqual(restoreGuide({draft:{stage:'bad'}},null).profile,emptyGuideProfile());
 const restored=normalizeGuideProfile(profile);restored.platforms.push('eBay');assert.deepEqual(profile.platforms,['Amazon']);
});

const {toggleGuideOption,updateGuideChoice,guideCanContinue,guideMarketOptions,guideConversationPrompt,undecidedGuideOption,guideProblems}=await import('../lib/new-user-guide.ts');
test('undecided is exclusive with all concrete choices in either direction',()=>{
 assert.deepEqual(toggleGuideOption(['Tiktok','Temu'],undecidedGuideOption),[undecidedGuideOption]);
 assert.deepEqual(toggleGuideOption([undecidedGuideOption],'Tiktok'),['Tiktok']);
 assert.deepEqual(toggleGuideOption([undecidedGuideOption],undecidedGuideOption),[]);
 let p={...emptyGuideProfile(),stage:'还未开店'};
 p=updateGuideChoice(p,'platforms',undecidedGuideOption);p=updateGuideChoice(p,'markets',undecidedGuideOption);
 assert.equal(guideCanContinue(p),true);
 assert.match(guideConversationPrompt(p),/引导我选择适合的平台和市场/);
});
test('other platform and market require text and the actual text is passed to conversation',()=>{
 const p={...emptyGuideProfile(),stage:'还未开店',platforms:['其他'],markets:['其他']};
 assert.equal(guideCanContinue(p),false);
 assert.equal(guideCanContinue({...p,otherPlatform:' ',otherMarket:'加拿大'}),false);
 const complete={...p,otherPlatform:' Amazon ',otherMarket:' 加拿大 '};assert.equal(guideCanContinue(complete),true);
 assert.match(guideConversationPrompt(complete),/Amazon.*加拿大/);
});
test('markets are available before platform selection and changing platforms preserves market answers',()=>{
 const p={...emptyGuideProfile(),stage:'已开店，期待出单',platforms:[],markets:['泰国','其他'],category:'家居家装',problems:['确定首批商品'],otherPlatform:'old',otherMarket:'巴西'};
 assert.ok(guideMarketOptions().includes('泰国'));
 const next=updateGuideChoice(p,'platforms','Wildberries');
 assert.deepEqual(next.markets,p.markets);assert.equal(next.otherMarket,'巴西');assert.equal(next.otherPlatform,'');
 assert.equal(guideCanContinue(next),true);
 const removed=updateGuideChoice(next,'platforms','Wildberries');assert.deepEqual(removed.markets,p.markets);
});
test('category tags require a concrete category or an explicit other input',()=>{
 const base={...emptyGuideProfile(),stage:'已开店，期待出单',platforms:['Shopee'],markets:['美国'],problems:['确定首批商品']};
 assert.equal(guideCanContinue({...base,category:'其他',otherCategory:' '}),false);
 const other={...base,category:'其他',otherCategory:'宠物用品'};assert.equal(guideCanContinue(other),true);assert.match(guideConversationPrompt(other),/主营类目：宠物用品/);
 for(const category of ['尚未确定','尚未确认']) { assert.equal(guideCanContinue({...base,category}),false); assert.equal(normalizeGuideProfile({...base,category}).category,''); }
 const restored=normalizeGuideProfile({...base,category:'自定义旧类目'});assert.equal(restored.category,'其他');assert.equal(restored.otherCategory,'自定义旧类目');
});
test('scale requires a selected problem, carries recommended capabilities, while learning skips form requirements',()=>{
 const p={...emptyGuideProfile(),stage:'规模经营',platforms:['Tiktok'],markets:['美国'],category:'家居'};
 assert.equal(guideCanContinue(p),false);
 for(const problem of guideProblems){const complete={...p,problem:problem.title};assert.equal(guideCanContinue(complete),true);assert.ok(guideConversationPrompt(complete).includes(problem.capabilities));}
 assert.equal(guideCanContinue({...emptyGuideProfile(),stage:'先学习了解'}),true);
 assert.match(guideConversationPrompt({...emptyGuideProfile(),stage:'先学习了解'}),/学习了解/);
});

const {guideStartupProblems,guideSelectedProblems,toggleGuideProblem}=await import('../lib/new-user-guide.ts');
test('startup concerns require one to three choices and preserve selection order',()=>{
 let p={...emptyGuideProfile(),stage:'已开店，期待出单',platforms:['Shopee'],markets:['美国'],category:'家居家装'};
 assert.equal(guideCanContinue(p),false);
 for(const item of guideStartupProblems.slice(0,3))p=toggleGuideProblem(p,item.title);
 assert.equal(guideCanContinue(p),true);assert.deepEqual(guideSelectedProblems(p),guideStartupProblems.slice(0,3).map(item=>item.title));
 assert.strictEqual(toggleGuideProblem(p,guideStartupProblems[3].title),p);
 p=toggleGuideProblem(p,guideStartupProblems[0].title);assert.equal(guideSelectedProblems(p).length,2);
});
test('general scale discovery is exclusive; removed fulfillment concerns do not become product-performance intent',()=>{
 let p={...emptyGuideProfile(),stage:'规模经营',problems:['分析商品表现','提高上新效率']};
 p=toggleGuideProblem(p,'先看适合我的功能');assert.deepEqual(p.problems,['先看适合我的功能']);
 p=toggleGuideProblem(p,'分析商品表现');assert.deepEqual(p.problems,['分析商品表现']);
 assert.deepEqual(guideSelectedProblems({...p,problems:[],problem:'提高履约效率'}),[]);
 assert.deepEqual(guideSelectedProblems({...p,problems:[],problem:'提高上新效率'}),['提高上新效率']);
});
