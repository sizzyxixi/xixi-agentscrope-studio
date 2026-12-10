import assert from 'node:assert/strict';
import test from 'node:test';
import {isTeamMemoryVisible,reviewTeamMemory,demoTeamMemory} from '../app/team-memory-state.ts';
const agent=config=>({id:'a',name:'Helper',content:'',enabled:true,config});
test('private agents hide memory and authoritative team visibility wins over stale installed metadata',()=>{
 assert.equal(isTeamMemoryVisible(agent({})),false);
 assert.equal(isTeamMemoryVisible(agent({_access_scope:'only_you',_team_agent_id:'release'})),false);
 assert.equal(isTeamMemoryVisible(agent({_access_scope:'team'})),true);
 assert.equal(isTeamMemoryVisible(agent({_access_scope:'invited'})),true);
 assert.equal(isTeamMemoryVisible(agent({_team_agent_id:'release'}),{...demoTeamMemory,visible:false}),false);
});
test('approval appends a summary once; rejection keeps the summary unchanged',()=>{
 const before=structuredClone(demoTeamMemory),id=before.requests[0].id;
 const approved=reviewTeamMemory(before,id,'approved');
 assert.equal(approved.summaries.length,before.summaries.length+1);assert.equal(approved.requests.length,0);
 assert.throws(()=>reviewTeamMemory(approved,id,'approved'));
 const rejected=reviewTeamMemory(before,id,'rejected','补充来源');
 assert.deepEqual(rejected.summaries,before.summaries);assert.equal(rejected.requests[0].note,'补充来源');assert.equal(rejected.requests[0].status,'rejected');
 assert.throws(()=>reviewTeamMemory({...before,can_review:false},id,'approved'));
 assert.throws(()=>reviewTeamMemory({...before,visible:false},id,'approved'));
});
