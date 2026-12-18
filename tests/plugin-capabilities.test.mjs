import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {extname} from 'node:path';
registerHooks({resolve(specifier,context,next){return next(specifier.startsWith('.')&&!extname(specifier)&&context.parentURL?.includes('/app/')?`${specifier}.ts`:specifier,context);}});
const {defaultPluginRule,newPluginRule,matchPluginRule,matchingPluginRules,parsePluginLink,parsePluginRules,pluginRuleIssues,validatePluginRule,savePluginRules,pluginRulesKey,editablePluginRule,homePluginGuides,toolbarPluginGuides}=await import('../app/plugin-capabilities.ts');
const page=(changes={})=>({...newPluginRule(),id:'products',name:'商品助手',links:['https://www.moonclaw.com/products/*'],title:'商品经营',description:'帮你分析商品',...changes});

test('one configuration serves multiple links and ignores query parameters and trailing slash',()=>{
 const rule=page({links:['https://www.moonclaw.com/products?source=menu','https://www.moonclaw.com/orders/*']});
 for(const href of ['https://www.moonclaw.com/products','https://www.moonclaw.com/products/?page=2','https://www.moonclaw.com/orders/42?tab=stock'])assert.equal(matchPluginRule([rule],href).id,rule.id,href);
 assert.equal(matchPluginRule([rule],'https://www.moonclaw.com/products/123').id,'default');
 assert.equal(parsePluginLink('https://www.moonclaw.com/products/?page=1').key,parsePluginLink('https://www.moonclaw.com/products?page=2').key);
});
test('wildcards cover the current page and descendants without covering siblings or subdomains',()=>{
 const rule=page();
 for(const path of ['/products','/products/','/products/123/edit'])assert.equal(matchPluginRule([rule],'https://www.moonclaw.com'+path).id,rule.id);
 for(const href of ['https://www.moonclaw.com/products-other','https://help.moonclaw.com/products','https://notmoonclaw.com/products'])assert.equal(matchPluginRule([rule],href).id,'default');
 const site=page({links:['https://www.moonclaw.com/*']});
 assert.equal(matchPluginRule([site],'https://www.moonclaw.com/').id,site.id);
 assert.equal(matchPluginRule([site],'https://www.moonclaw.com/a/b/c').id,site.id);
 assert.equal(parsePluginLink(site.links[0]).key,'https://www.moonclaw.com/*');
});
test('exact and more specific rules win as a whole, without merging global content',()=>{
 const broad=page({id:'broad',links:['https://www.moonclaw.com/*']});
 const products=page();
 const detail=page({id:'detail',links:['https://www.moonclaw.com/products/123/*']});
 const exact=page({id:'exact',links:['https://www.moonclaw.com/products/123/edit'],title:'精确标题',description:'精确副标题',guides:[]});
 const candidates=matchingPluginRules([defaultPluginRule,broad,products,detail,exact],'https://www.moonclaw.com/products/123/edit/?page=2');
 assert.deepEqual(candidates.map(rule=>rule.id),['exact','detail','products','broad','default']);
 assert.strictEqual(candidates[0],exact);
 assert.deepEqual(candidates[0].guides,[]);
 assert.equal(matchPluginRule([broad,{...exact,enabled:false}],'https://www.moonclaw.com/products/123/edit').id,'broad');
});
test('uncovered paths use the configured global default',()=>{
 const global={...defaultPluginRule,title:'通用标题',description:'通用副标题'};
 assert.strictEqual(matchPluginRule([page(),global],'https://elsewhere.example/home'),global);
 assert.equal(matchPluginRule([],'https://elsewhere.example').id,'default');
 assert.equal(matchPluginRule([global],'javascript:alert(1)'),undefined);
 assert.equal(matchPluginRule([global],'https://user:secret@example.com'),undefined);
});
test('query and slash variants are blocked as duplicates, while legitimate overlap is allowed',()=>{
 assert.match(pluginRuleIssues(page({links:['https://www.moonclaw.com/products/?page=1','https://www.moonclaw.com/products?page=2']})).links,/第 2 行.*第 1 行/);
 const other=page({id:'other',name:'已保存配置'});
 assert.match(pluginRuleIssues(page(),[other]).links,/已保存配置/);
 assert.match(pluginRuleIssues(page({enabled:true}),[{...other,enabled:false}]).links,/相同/);
 assert.match(pluginRuleIssues(page({enabled:false}),[{...other,enabled:false}]).links,/相同/);
 assert.equal(pluginRuleIssues(page({links:['https://www.moonclaw.com/products/123']}),[other]).links,undefined);
 assert.equal(pluginRuleIssues(page(),[page()]).links,undefined);
});
test('required fields, malformed links and incomplete variables produce field-specific messages',()=>{
 const empty=pluginRuleIssues(page({name:' ',title:'',description:' ',agentId:'',links:['']}));
 for(const key of ['name','title','description','agentId','links'])assert.ok(empty[key],key);
 for(const link of ['javascript:alert(1)','ftp://example.com','https://user:secret@example.com','https://*.moonclaw.com/*','https://www.moonclaw.com/prod*ucts','https://www.moonclaw.com/*/edit'])assert.ok(pluginRuleIssues(page({links:[link]})).links,link);
 assert.match(pluginRuleIssues(page({links:['https://example.com','not-a-link']})).links,/第 2 行/);
 const guide={id:'g',name:'商品分析',placement:'home',prompt:'帮我分析 `商品'};
 assert.match(pluginRuleIssues(page({guides:[guide]}))['guides.g.prompt'],/成对/);
 assert.match(pluginRuleIssues(page({guides:[{...guide,prompt:'分析 ``'}]}))['guides.g.prompt'],/变量名称/);
 assert.match(pluginRuleIssues(page({guides:[{...guide,prompt:'分析',placement:'none'}]}))['guides.g.placement'],/展示位置/);
 assert.doesNotThrow(()=>validatePluginRule(defaultPluginRule));
 assert.equal(pluginRuleIssues({...defaultPluginRule,links:[]}).links,undefined);
});
test('legacy stored rules remain readable without removed injection fields or guide icons',()=>{
 const legacy={...defaultPluginRule,id:'legacy',isDefault:false,links:undefined,title:undefined,matchType:'domain',match:'example.com',toolIds:['old-tool'],skillIds:['old-skill'],guides:[{id:'g',name:'商品',prompt:'分析商品',icon:'old-image'}]};
 const parsed=parsePluginRules(JSON.stringify([legacy]));
 assert.equal(parsed.length,1);assert.equal('icon' in parsed[0].guides[0],false);
 for(const key of ['toolIds','skillIds'])assert.equal(key in parsed[0],false,key);
 assert.equal(matchPluginRule(parsed,'https://shop.example.com/products').id,'legacy');
 assert.equal(matchPluginRule(parsed,'https://notexample.com/products').id,'default');
 const editable=editablePluginRule(parsed[0]);
 assert.ok(editable.title);assert.deepEqual(editable.links,['https://example.com/*','http://example.com/*']);
 assert.equal(parsePluginRules('{broken').length,0);
 assert.equal(parsePluginRules(JSON.stringify([{...legacy,toolIds:[{}],skillIds:null}])).length,1);
});
test('home recommendations and chat shortcuts retain configured order without duplication',()=>{
 const guides=[...Array.from({length:4},(_,i)=>({id:String(i),name:`功能${i}`,prompt:'处理任务',placement:'both'})),{id:'home',name:'首页',prompt:'x',placement:'home'},{id:'toolbar',name:'聊天',prompt:'x',placement:'toolbar'}];
 assert.deepEqual(homePluginGuides(guides).map(g=>g.id),['0','1','2']);
 assert.deepEqual(toolbarPluginGuides(guides,true).map(g=>g.id),['3','toolbar']);
 assert.deepEqual(toolbarPluginGuides(guides,false).map(g=>g.id),['0','1','2','3','toolbar']);
});
test('saving rejects conflicts before storage and retains multiple links and prompt templates',t=>{
 const old={localStorage:globalThis.localStorage,window:globalThis.window};let writes=0;const saved=new Map();
 globalThis.localStorage={getItem:key=>saved.get(key)??null,setItem:(key,value)=>{writes++;saved.set(key,value)}};globalThis.window=new EventTarget();
 t.after(()=>{for(const [key,value]of Object.entries(old))if(value===undefined)delete globalThis[key];else globalThis[key]=value;});
 const rule=page({toolIds:['old-tool'],skillIds:['old-skill'],guides:[{id:'g',name:'商品分析',prompt:'分析 `商品名称`',placement:'both'}]});
 savePluginRules([defaultPluginRule,rule]);
 const restored=parsePluginRules(saved.get(pluginRulesKey)).find(item=>item.id===rule.id);
 assert.deepEqual(restored.links,rule.links);assert.equal(restored.guides[0].prompt,'分析 `商品名称`');
 const stored=JSON.parse(saved.get(pluginRulesKey)).find(item=>item.id===rule.id);
 for(const key of ['toolIds','skillIds'])assert.equal(key in stored,false,key);
 assert.throws(()=>savePluginRules([rule,{...rule,id:'duplicate'}]),/相同/);assert.equal(writes,1);
});
