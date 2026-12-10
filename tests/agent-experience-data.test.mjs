import assert from 'node:assert/strict';
import test from 'node:test';
import {createShareSnapshot,encodeShareSnapshot,decodeShareSnapshot,isAgentCreatedSkill,isBuiltinSkill,memorySummaries,sharedAgentWelcome,demoCustomSkills} from '../app/agent-experience-data.ts';
const agent={id:'agent',name:'美妆专家',content:'Follow my listing workflow',enabled:true,builtin:false,config:{description:'帮助完成刊登',avatar:'✦',mcp_ids:['secret'],tool_ids:['private']}};
test('platform links include only personal skills, never platform instructions or tool authorization',()=>{
 const result=createShareSnapshot({...agent,builtin:true},[{id:'builtin',name:'内置',builtin:true},...demoCustomSkills],[{id:'tool',name:'Ads',token:'secret'}],['private memory']);
 assert.equal(result.agent.content,'');assert.deepEqual(result.skills.map(skill=>skill.id),demoCustomSkills.map(skill=>skill.id));assert.deepEqual(result.tools,[]);assert.deepEqual(result.memories,['private memory']);assert.equal(result.agent.config.mcp_ids,undefined);
});
test('custom shares keep selected memory snapshots and sanitize tool authorization',()=>{
 const source=['偏好短句文案'];const result=createShareSnapshot(agent,demoCustomSkills,[{id:'tool',name:'Ads',token:'secret',url:'https://private'}],source);source.push('future');
 const roundtrip=decodeShareSnapshot(encodeShareSnapshot(result));assert.deepEqual(roundtrip.memories,['偏好短句文案']);assert.deepEqual(roundtrip.tools,[{id:'tool',name:'Ads'}]);assert.match(sharedAgentWelcome(roundtrip),/已带入分享时勾选的 1 条会话记忆/);assert.ok(!JSON.stringify(roundtrip).includes('secret'));
});
test('skill provenance and memory summaries have clear, deduplicated presentation',()=>{
 assert.ok(isBuiltinSkill({id:'a',name:'文档',config:{package:'docx'}}));assert.ok(isAgentCreatedSkill(demoCustomSkills[0]));assert.ok(!isAgentCreatedSkill(demoCustomSkills[1]));assert.deepEqual(memorySummaries([{name:'summary',content:'- 偏好短句\n• 品牌 LunaBloom\n- 偏好短句'}]),['偏好短句','品牌 LunaBloom']);
});
test('invalid or incomplete share links are rejected before installation',()=>{
 assert.throws(()=>decodeShareSnapshot('broken'));assert.throws(()=>decodeShareSnapshot('a'.repeat(80001)));assert.throws(()=>decodeShareSnapshot(encodeShareSnapshot({...createShareSnapshot(agent,[],[],[]),memories:[123]})));assert.throws(()=>decodeShareSnapshot(encodeShareSnapshot({...createShareSnapshot(agent,[],[],[]),agent:{...agent,config:{description:{invalid:true}}}})));
});
