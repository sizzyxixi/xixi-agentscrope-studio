import assert from 'node:assert/strict';
import test from 'node:test';
import { makeLocalExpert, readLocalExperts, saveLocalExpert } from '../app/expert-local-store.ts';
import { groupSessionsByAgent } from '../app/session-agent-groups.ts';

function environment(t) {
  const values=new Map();
  const previousStorage=globalThis.localStorage, previousWindow=globalThis.window;
  globalThis.localStorage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
  globalThis.window=new EventTarget();
  t.after(()=>{if(previousStorage===undefined)delete globalThis.localStorage;else globalThis.localStorage=previousStorage;if(previousWindow===undefined)delete globalThis.window;else globalThis.window=previousWindow;});
  return values;
}
const draft={name:'刊登专家',description:'帮助整理美妆商品的刊登资料',avatar:'expert-avatar:line:2'};

test('new experts survive rereading storage and remain scoped to their account',t=>{
  environment(t);
  const alice=makeLocalExpert(draft,'local-expert-alice'),bob=makeLocalExpert({...draft,name:'数据专家'},'local-expert-bob');
  saveLocalExpert('alice',alice);saveLocalExpert('bob',bob);
  assert.deepEqual(readLocalExperts('alice'),[alice]);assert.deepEqual(readLocalExperts('bob'),[bob]);assert.deepEqual(readLocalExperts('guest'),[]);
  saveLocalExpert('alice',{...alice,name:'美妆刊登专家'});
  assert.equal(readLocalExperts('alice').length,1);assert.equal(readLocalExperts('alice')[0].name,'美妆刊登专家');assert.equal(readLocalExperts('bob')[0].name,'数据专家');
});
test('experts with equal names still get separate conversation groups after storage reload',t=>{
  environment(t);
  saveLocalExpert('alice',makeLocalExpert(draft,'local-expert-one'));saveLocalExpert('alice',makeLocalExpert(draft,'local-expert-two'));
  const experts=readLocalExperts('alice');
  const groups=groupSessionsByAgent(experts.map((agent,index)=>({id:`chat-${index}`,title:'认识专家',status:'ready',agentId:agent.id,agentName:agent.name})));
  assert.equal(groups.length,2);assert.notEqual(groups[0].id,groups[1].id);
});
test('invalid stored profiles do not hide healthy profiles or crash avatar rendering',t=>{
  const values=environment(t);const valid=makeLocalExpert(draft,'local-expert-valid');
  values.set('moonclaw-local-experts-v1:alice',JSON.stringify([null,{id:42},{...valid,id:'local-expert-bad',config:{avatar:13}},valid]));
  assert.deepEqual(readLocalExperts('alice'),[valid]);
  values.set('moonclaw-local-experts-v1:alice','{invalid');assert.deepEqual(readLocalExperts('alice'),[]);
});
