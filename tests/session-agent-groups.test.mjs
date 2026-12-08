import assert from 'node:assert/strict';
import test from 'node:test';
import { groupSessionsByAgent } from '../app/session-agent-groups.ts';

const task = (id, extra = {}) => ({id,title:id,status:'ready',...extra});

test('combines normal and scheduled sessions by agent without changing their order', () => {
  const recent = task('pinned', {agentId:'amazon',agentName:'Amazon'});
  const scheduled = task('scheduled', {agentId:'amazon',agentName:'Amazon',sourceKind:'schedule'});
  const other = task('other', {agentId:'temu',agentName:'Temu'});
  const groups = groupSessionsByAgent([recent,other,scheduled]);
  assert.deepEqual(groups.map(group => group.id), ['agent:amazon','agent:temu']);
  assert.deepEqual(groups[0].sessions, [recent,scheduled]);
});

test('same display name does not merge different agent identities', () => {
  assert.equal(groupSessionsByAgent([task('a',{agentId:'a',agentName:'运营助手'}),task('b',{agentId:'b',agentName:'运营助手'})]).length,2);
});

test('image and video history shares a creative assistant group separate from main agent', () => {
  const groups = groupSessionsByAgent([task('main'),task('image',{creativeJob:{mode:'image'}}),task('video',{agentId:'main',creativeJob:{mode:'video'}})]);
  assert.equal(groups.length,2);
  assert.equal(groups[0].name,'MoonClaw 助手');
  assert.equal(groups[1].name,'创作助手');
  assert.deepEqual(groups[1].sessions.map(session => session.id),['image','video']);
  assert.equal(groups[1].creative,true);
});

test('older conversations with only agent names are kept distinct from default agent', () => {
  const groups = groupSessionsByAgent([task('old',{agentName:'Amazon 助手'}),task('default',{agentName:'MoonClaw 助手'})]);
  assert.equal(groups.length,2);
  assert.equal(groups[0].name,'Amazon 助手');
  assert.equal(groups[1].id,'agent:main');
  assert.deepEqual(groupSessionsByAgent([]),[]);
});
