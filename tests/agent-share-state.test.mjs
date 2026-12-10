import assert from 'node:assert/strict';
import test from 'node:test';
import {shareAccessSignature,shareValidation,sharePrimaryLabel} from '../app/agent-share-state.ts';
test('membership scopes require an enterprise and invited scope requires actual recipients',()=>{
  assert.equal(shareValidation('only_you',[],false),'');
  assert.match(shareValidation('team',[],false),/企业/);
  assert.match(shareValidation('invited',[],true),/至少/);
  assert.equal(shareValidation('invited',['alice'],true),'');
});
test('access drafts ignore recipient order and duplicate account spellings',()=>{
  assert.equal(shareAccessSignature('invited',['Alice','bob','alice']),shareAccessSignature('invited',['bob','ALICE']));
  assert.notEqual(shareAccessSignature('team',[]),shareAccessSignature('only_you',[]));
});
test('the action states distinguish pending review, published permissions and private completion',()=>{
  const state={contribution:false,published:false,scope:'invited',dirty:false,pending:true};
  assert.equal(sharePrimaryLabel(state),'已提交审核');
  assert.equal(sharePrimaryLabel({...state,dirty:true}),'提交共享审核');
  assert.equal(sharePrimaryLabel({...state,published:true,dirty:true}),'保存权限');
  assert.equal(sharePrimaryLabel({...state,scope:'only_you',pending:false}),'完成');
  assert.equal(sharePrimaryLabel({...state,contribution:true}),'提交新增能力');
});
