import assert from 'node:assert/strict';
import test from 'node:test';
import {documentTabsReducer,emptyDocumentTabs} from '../app/conversation-document-state.ts';
import {scheduleFrequency,isSchedulePaused,mockSkillNames} from '../app/expert-panel-data.ts';
test('opening the same file focuses its existing tab and refreshes its content',()=>{
  const first=documentTabsReducer(emptyDocumentTabs,{type:'open',document:{id:'a',name:'规则.md',content:'old'}});
  const second=documentTabsReducer(first,{type:'open',document:{id:'a',name:'规则.md',content:'new'}});
  assert.equal(second.documents.length,1);assert.equal(second.activeId,'a');assert.equal(second.documents[0].content,'new');
});
test('closing a background file preserves the selected file; closing selected returns to the panel',()=>{
  let state=documentTabsReducer(emptyDocumentTabs,{type:'open',document:{id:'a',name:'a.md'}});
  state=documentTabsReducer(state,{type:'open',document:{id:'b',name:'b.pdf'}});
  state=documentTabsReducer(state,{type:'close',id:'a'});assert.equal(state.activeId,'b');
  state=documentTabsReducer(state,{type:'close',id:'b'});assert.deepEqual(state,emptyDocumentTabs);
});
test('switching back to the agent keeps open files and rejects unknown tab selection',()=>{
  const state=documentTabsReducer(emptyDocumentTabs,{type:'open',document:{id:'a',name:'a.md'}});
  const back=documentTabsReducer(state,{type:'select',id:null});assert.equal(back.activeId,null);assert.equal(back.documents.length,1);
  assert.equal(documentTabsReducer(state,{type:'select',id:'missing'}).activeId,null);
});
test('schedule summaries show recurrence and a resumed task no longer inherits stale paused status',()=>{
  assert.equal(scheduleFrequency({config:{frequency:'daily',time:'08:00'}}),'每天 08:00');
  assert.equal(scheduleFrequency({config:{frequency:'weekly',weekdays:[0,4],time:'09:00'}}),'每周周一、周五 09:00');
  assert.equal(scheduleFrequency({config:{frequency:'monthly',month_days:[1,15],time:'08:00'}}),'每月 1、15 日 08:00');
  assert.equal(isSchedulePaused({enabled:true,status:'paused'}),false);assert.equal(isSchedulePaused({enabled:false}),true);
  assert.ok(mockSkillNames.length>=6);assert.ok(mockSkillNames.every(name=>typeof name==='string'));
});
