import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveAgentForSharing } from '../app/agent-share-resolution.ts';
const localAgent={id:'local-expert-one',name:'电商专家',content:'整理经营日报',enabled:true,config:{description:'经营分析',avatar:'expert-avatar:line:2',demo:true}};
function storage(t){const previous=globalThis.localStorage;const values=new Map();globalThis.localStorage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};t.after(()=>{if(previous===undefined)delete globalThis.localStorage;else globalThis.localStorage=previous;});return values;}
test('server agents use their exact identity without creating another profile',async()=>{
  const calls=[];const agent={...localAgent,id:'existing-agent'};
  assert.equal(await resolveAgentForSharing({accountId:'alice',agentId:agent.id,request:async(path,method)=>{calls.push([path,method]);return {agent};}}),agent);
  assert.deepEqual(calls,[['agents/existing-agent/expert',undefined]]);
  const known=await resolveAgentForSharing({accountId:'alice',agentId:agent.id,serverAgent:agent,request:async()=>{throw new Error('duplicate read');}});
  assert.equal(known,agent);
});
test('local agent sharing preserves its name and avatar, reuses the prepared identity and isolates accounts',async t=>{
  storage(t);const calls=[];const server={...localAgent,id:'saved-agent'};
  const request=async(path,method,body)=>{calls.push({path,method,body});return method==='POST'?{resource:server}:{agent:server};};
  const options={accountId:'alice',agentId:localAgent.id,localAgent,request};
  assert.equal((await resolveAgentForSharing(options)).id,'saved-agent');
  assert.equal(calls[0].body.name,'电商专家');assert.equal(calls[0].body.config.avatar,localAgent.config.avatar);assert.deepEqual(calls[0].body.config.skill_ids,[]);
  await resolveAgentForSharing(options);assert.equal(calls[1].path,'agents/saved-agent/expert');
  await resolveAgentForSharing({...options,accountId:'bob'});assert.equal(calls[2].method,'POST');
});
test('concurrent sidebar and task-menu clicks prepare only one local profile',async t=>{
  storage(t);let complete;let creates=0;
  const request=()=>{creates++;return new Promise(resolve=>{complete=()=>resolve({resource:{...localAgent,id:'prepared'}});});};
  const options={accountId:'alice',agentId:localAgent.id,localAgent,request};
  const first=resolveAgentForSharing(options),second=resolveAgentForSharing(options);complete();
  assert.deepEqual(await Promise.all([first,second]),[{...localAgent,id:'prepared'},{...localAgent,id:'prepared'}]);assert.equal(creates,1);
});
test('permission and network failures do not create duplicate profiles',async t=>{
  const values=storage(t);values.set('moonclaw-shared-agent-v1:alice:local-expert-one','saved');let calls=0;
  for(const status of [403,503])await assert.rejects(resolveAgentForSharing({accountId:'alice',agentId:localAgent.id,localAgent,request:async()=>{calls++;throw Object.assign(new Error('unavailable'),{status});}}),/unavailable/);
  assert.equal(calls,2);
});
