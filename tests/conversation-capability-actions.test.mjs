import assert from 'node:assert/strict';
import test from 'node:test';
import {CREATE_SCHEDULE_PROMPT,ORGANIZE_SKILL_PROMPT,scheduleFromConversation,skillFromConversation} from '../app/conversation-capability-actions.ts';
test('submitted schedule text determines the sidebar name and daily time',()=>{
  const task=scheduleFromConversation(CREATE_SCHEDULE_PROMPT,'task-1');
  assert.equal(task.name,'统计昨天的店铺经营日报');
  assert.equal(task.config.time,'08:00');
  assert.equal(scheduleFromConversation('生成定时任务，任务名称：库存日报，时间：每天下午3点30分','2').config.time,'15:30');
  assert.equal(scheduleFromConversation('生成定时任务，任务名称：库存日报，时间：每天25点','3'),null);
  assert.equal(scheduleFromConversation('创建定时任务','4'),null);
});
test('organizing a skill retains conversation goals and marks the agent as creator',()=>{
  const skill=skillFromConversation('选品助手',[{role:'user',content:'保留15%毛利，缺失成本时先询问。'},{role:'assistant',content:'收到。'},{role:'user',content:ORGANIZE_SKILL_PROMPT}],'s1');
  assert.equal(skill.config.origin,'agent');
  assert.match(skill.content,/保留15%毛利/);
  assert.doesNotMatch(skill.content,/收到/);
  assert.doesNotMatch(skill.content,/请从当前对话/);
});
