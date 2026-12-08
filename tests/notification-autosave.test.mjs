import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import { webcrypto } from 'node:crypto';
const source = readFileSync(new URL('../public/operations-demo/app.js', import.meta.url),'utf8').split("document.addEventListener('keydown'")[0];
function context() {
 const fields = { '#title':{value:'新的标题'}, '#summary':{value:'摘要'}, '#body':{innerHTML:'<p>正文</p>'}, '#path':{value:''}, '#deadline':{value:''}, 'input[name=channels]:checked':{value:'inbox'}, '#edit-status':{textContent:''} };
 let queued;
 const saved = new Map();
 const sandbox={crypto:webcrypto,Date,console,localStorage:{getItem:key=>saved.get(key)||null,setItem:(key,value)=>saved.set(key,value)},document:{querySelector:key=>fields[key],querySelectorAll:()=>[]},setTimeout:callback=>{queued=callback;return 1},clearTimeout:()=>{queued=undefined}};
 vm.createContext(sandbox);vm.runInContext(source,sandbox);vm.runInContext("clean=value=>value;",sandbox);
 return {run:code=>vm.runInContext(code,sandbox),fields,fire:()=>queued?.(),saved};
}
test('autosave creates one draft, preserves blank optional deadline and flushes before leaving',()=>{
 const c=context();c.run("state={users:[],articles:[]};view='edit';draft={title:'',body:'',channels:['inbox'],audiences:['all'],status:'draft',receipts:{}};collect();");
 assert.equal(c.run('state.articles.length'),0);c.fire();assert.equal(c.run('state.articles.length'),1);assert.equal(c.run('dirty'),false);assert.equal(c.fields['#edit-status'].textContent,'已自动保存');
 const id=c.run('draft.id');c.fields['#title'].value='修改标题';c.run('collect();go(()=>{view="list"});');
 assert.equal(c.run('state.articles.length'),1);assert.equal(c.run('state.articles[0].id'),id);assert.equal(c.run('state.articles[0].deadline'),null);assert.equal(c.run('state.articles[0].title'),'修改标题');assert.equal(c.run('view'),'list');
});
test('autosaving published or offline help articles keeps the public content, channel, and status',()=>{
 for(const status of ['published','offline']){
  const c=context();c.fields['input[name=channels]:checked'].value='help';
  c.run(`state={users:[],articles:[{id:'help',title:'已发布帮助文章',body:'原正文',channels:['help'],status:'${status}',published:1000,receipts:{},audiences:['all'],policy:'snapshot'}]};view='edit';draft=JSON.parse(JSON.stringify(state.articles[0]));collect();`);c.fire();
  assert.equal(c.run('state.articles[0].status'),status);assert.equal(c.run('state.articles[0].title'),'已发布帮助文章');assert.equal(c.run('state.articles[0].body'),'原正文');assert.equal(c.run('state.articles[0].channels[0]'),'help');assert.equal(c.run('state.articles[0].policy'),'snapshot');assert.equal(c.run('state.articles[0].pendingDraft.title'),'新的标题');assert.equal(c.run('draft.status'),status);
 }
});
