import assert from 'node:assert/strict';
import test from 'node:test';
import {registerHooks} from 'node:module';
import {extname} from 'node:path';
registerHooks({resolve(specifier,context,next){return next(specifier.startsWith('.')&&!extname(specifier)&&context.parentURL?.endsWith('.ts')?specifier+'.ts':specifier,context);}});
const {emptyGuideProfile}=await import('../lib/new-user-guide.ts');
const {guideScenarios,guideScenarioProfile,guideAgentIds,defaultGuideAgentId,guideHomeFeatures,guideHomePrompt,guideProfileSummary,guideShowsAgentRecommendations}=await import('../lib/guide-experiences.ts');
const {guideConversationExamples,businessManagerQr}=await import('../app/guide-conversation-data.ts');
test('only beginner and learning scenarios offer separate conversation examples',()=>{
 assert.deepEqual(guideScenarios.filter(x=>x.example).map(x=>x.id),['undecided','targeted','learning']);
 assert.equal(guideScenarios.length,5);
 for(const item of guideScenarios){const p=guideScenarioProfile(item.id);assert.ok(p.stage);}
});
test('scenario previews reuse selected platforms without mutating the saved profile',()=>{
 const saved={...emptyGuideProfile(),stage:'规模经营',platforms:['Shopee','Temu'],markets:['泰国'],category:'家居家装'};
 const preview=guideScenarioProfile('new-shop',saved);assert.deepEqual(preview.platforms,saved.platforms);preview.platforms.push('Tiktok');assert.deepEqual(saved.platforms,['Shopee','Temu']);
 assert.equal(guideScenarioProfile('undecided',saved).platforms[0],'还没想好，帮我挑选');
});
test('single platform selects its agent; multiple, learning or unmapped choices use MoonClaw',()=>{
 for(const stage of ['规模经营','已开店，期待出单']){
  assert.equal(defaultGuideAgentId({...emptyGuideProfile(),stage,platforms:['Tiktok']}),'official-tiktok');
  assert.equal(defaultGuideAgentId({...emptyGuideProfile(),stage,platforms:['Shopee','Temu']}),'main');
  assert.deepEqual(guideAgentIds({...emptyGuideProfile(),stage,platforms:['Shopee','Temu','Shopee']}),['official-shopee','official-temu']);
  assert.equal(defaultGuideAgentId({...emptyGuideProfile(),stage,platforms:['其他']}),'main');
 }
 assert.equal(defaultGuideAgentId({...emptyGuideProfile(),stage:'还未开店',platforms:['Tiktok']}),'official-tiktok');
 assert.equal(defaultGuideAgentId({...emptyGuideProfile(),stage:'先学习了解',platforms:['Tiktok']}),'main');
});
test('home feature scope follows the four profiles, with video and advertising reserved for scale',()=>{
 const titles=stage=>guideHomeFeatures({...emptyGuideProfile(),stage,platforms:['Shopee']}).map(feature=>feature.title);
 assert.deepEqual(titles('已开店，期待出单'),['连接店铺','选品','商品刊登','经营分析','电商图设计']);
 assert.deepEqual(titles('规模经营'),['连接店铺','选品','商品刊登','经营分析','电商图设计','视频创作','广告投流']);
 assert.deepEqual(titles('还未开店'),['市场分析','开店指导','选品','电商图设计']);
 assert.deepEqual(titles('先学习了解'),['了解选品方向','选择目标市场','了解开店流程','制定起步计划']);
 const creation=guideHomeFeatures({...emptyGuideProfile(),stage:'规模经营'}).filter(feature=>feature.action.type==='create');
 assert.deepEqual(creation.map(feature=>feature.action.mode),['image','video']);
});
test('all three static examples have user and assistant turns; opening stories include the supplied manager QR',()=>{
 assert.match(businessManagerQr,/about-account-manager-DCNqfbjn\.png$/);
 for(const [kind,example] of Object.entries(guideConversationExamples)){
  assert.ok(example.messages.filter(m=>m.role==='user').length>=(kind==='learning'?1:2));
  assert.ok(example.messages.filter(m=>m.role==='assistant').length>=(kind==='learning'?1:2));
  assert.deepEqual(example.messages.flatMap(m=>m.managers??[]),kind==='undecided'?['tiktok']:kind==='targeted'?['tiktok','temu']:[]);
 }
});

test('profile summaries describe intent without exposing form sentinel values or inferring multiple platforms',()=>{
 const undecided=guideProfileSummary(guideScenarioProfile('undecided'));
 assert.equal(undecided.title,'开店筹备');
 assert.doesNotMatch(JSON.stringify(undecided),/还没想好|帮我挑选|还未开店/);
 const custom=guideProfileSummary({...emptyGuideProfile(),stage:'还未开店',platforms:['其他'],otherPlatform:'Shopify',markets:['其他'],otherMarket:'加拿大'});
 assert.equal(custom.title,'开店筹备');assert.match(custom.description,/加拿大/);assert.doesNotMatch(JSON.stringify(custom),/其他/);
 const single=guideProfileSummary({...emptyGuideProfile(),stage:'规模经营',platforms:['Tiktok','TikTok Shop'],problem:'提高上新效率'});
 assert.equal(single.title,'规模经营');assert.match(single.description,/上架效率/);
 const multi=guideProfileSummary({...emptyGuideProfile(),stage:'规模经营',platforms:['Tiktok','Temu'],problem:'提升内容产出'});
 assert.equal(multi.title,'规模经营');assert.match(multi.description,/内容产出/);
 const learning=guideProfileSummary({...emptyGuideProfile(),stage:'先学习了解',platforms:['Tiktok']});
 assert.equal(learning.title,'学习探索');assert.doesNotMatch(learning.description,/TikTok/);
});

test('feature chat prompts carry actual custom profile values without unresolved choice labels',()=>{
 const prompt=guideHomePrompt({...emptyGuideProfile(),stage:'规模经营',platforms:['其他'],otherPlatform:'Shopify',markets:['其他'],otherMarket:'加拿大',category:'其他',otherCategory:'宠物用品',problem:'提高上新效率'},'帮我准备商品刊登。');
 assert.match(prompt,/经营画像：规模经营/);assert.match(prompt,/Shopify/);assert.match(prompt,/加拿大/);assert.match(prompt,/宠物用品/);assert.match(prompt,/提高上新效率/);assert.ok(prompt.endsWith('帮我准备商品刊登。'));assert.doesNotMatch(prompt,/其他|帮我挑选/);
});

test('concern recommendations prioritize selected functions without duplicates or dropping the default scope',()=>{
 const p={...emptyGuideProfile(),stage:'已开店，期待出单',problems:['完善商品图片','完成商品上架']};
 assert.deepEqual(guideHomeFeatures(p).map(item=>item.id),['image','listing','connect','selection','analysis']);
 const scale={...emptyGuideProfile(),stage:'规模经营',problems:['分析商品表现','看清经营问题','提升内容产出']};
 const features=guideHomeFeatures(scale);assert.equal(features.length,7);assert.equal(features.filter(item=>item.id==='analysis').length,1);assert.equal(features[0].id,'analysis');
 const product=guideHomeFeatures({...scale,problems:['分析商品表现']}).find(item=>item.id==='analysis');
 assert.match(product.action.prompt,/曝光、点击、加购、转化与销量/);
 assert.match(guideHomePrompt(p,'test'),/完善商品图片、完成商品上架/);
});

test('only undecided opening profiles hide agent recommendations',()=>{
 assert.equal(guideShowsAgentRecommendations(guideScenarioProfile('undecided')),false);
 assert.equal(guideShowsAgentRecommendations({...emptyGuideProfile(),stage:'还未开店',markets:['美国']}),false);
 assert.equal(guideShowsAgentRecommendations({...emptyGuideProfile(),stage:'还未开店',platforms:['Tiktok']}),true);
 assert.equal(guideShowsAgentRecommendations({...emptyGuideProfile(),stage:'还未开店',platforms:['其他'],otherPlatform:'Shopify'}),true);
 assert.equal(guideShowsAgentRecommendations(guideScenarioProfile('learning')),true);
});
