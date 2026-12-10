import assert from 'node:assert/strict';
import test from 'node:test';
import {readSkillPin,saveSkillPin} from '../app/conversation-skill-pin.ts';
import {parseAgentImportLink} from '../app/agent-import-link.ts';
import {createShareSnapshot,encodeShareSnapshot,decodeShareSnapshot} from '../app/agent-experience-data.ts';
test('pins are isolated by account and session and replace a single rule',()=>{
  const values=new Map();globalThis.localStorage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};globalThis.window=new EventTarget();
  const first={id:'a',name:'规则A',content:'Keep margin'},second={id:'b',name:'规则B',content:'Short sentences'};
  saveSkillPin('owner','one',first);saveSkillPin('owner','two',second);
  assert.equal(readSkillPin('owner','one').id,'a');assert.equal(readSkillPin('owner','two').id,'b');assert.equal(readSkillPin('other','one'),null);
  saveSkillPin('owner','one',second);assert.equal(readSkillPin('owner','one').id,'b');
  saveSkillPin('owner','one',null);assert.equal(readSkillPin('owner','one'),null);assert.equal(readSkillPin('owner','two').id,'b');
});
test('imports supported share links without navigating to arbitrary destinations',()=>{
  assert.deepEqual(parseAgentImportLink('https://example.test/?agent-share=request-1'),{kind:'request',id:'request-1'});
  const agent={id:'shared',name:'共享助手',content:'Help users',enabled:true,config:{description:'整理商品'}};
  const snapshot=createShareSnapshot(agent,[],[],['偏好简洁']);
  assert.equal(decodeShareSnapshot(parseAgentImportLink('https://example.test/agent-share-demo#'+encodeShareSnapshot(snapshot)).encoded).agent.name,'共享助手');
  for(const url of ['javascript:alert(1)','https://example.test/not-a-share','https://example.test/?agent-share=a&agent-release=b','https://user:pass@example.test/?agent-share=a','not a link'])assert.throws(()=>parseAgentImportLink(url));
});
