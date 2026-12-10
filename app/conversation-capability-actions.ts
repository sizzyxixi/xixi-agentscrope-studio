import type { AgentSkill } from './agent-experience-data';

export const CREATE_SCHEDULE_PROMPT='生成一个定时任务，任务名称：统计昨天的店铺经营日报，时间：每天早上8点';
export const ORGANIZE_SKILL_PROMPT='请从当前对话中整理可复用的工作方式，创建一个自定义技能，包含适用场景、处理步骤和输出要求。';

/** The local conversation uses the same submitted text as the sidebar. */
export function scheduleFromConversation(text:string,id:string){
  if(!text.includes('定时任务'))return null;
  const name=text.match(/任务名称[：:]\s*[「“]?([^，,\n」”]+)/)?.[1]?.trim();
  const time=text.match(/每天(?:早上|上午|晚上|下午)?\s*(\d{1,2})(?:[：:](\d{1,2})|点(?:(\d{1,2})分?)?)/);
  if(!name||!time)return null;
  let hour=Number(time[1]);const minute=Number(time[2]||time[3]||0);
  if(hour<0||hour>23||minute>59)return null;
  if(/每天(?:晚上|下午)/.test(time[0])&&hour<12)hour+=12;
  return {id,name,enabled:true,config:{frequency:'daily',time:`${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}`,timezone:'Asia/Shanghai',description:text}};
}

export function skillFromConversation(agentName:string,messages:{role:string;content:string}[],id:string):AgentSkill{
  const userGoals=messages.filter(item=>item.role==='user'&&item.content!==ORGANIZE_SKILL_PROMPT&&!item.content.includes('生成一个定时任务')).map(item=>item.content.trim()).filter(Boolean).slice(-5);
  const name=`${agentName}工作方式`.slice(0,100);
  const steps=userGoals.length?userGoals.map(item=>`- ${item}`).join('\n'):'- 先确认用户目标、输入资料和输出要求。\n- 按对话中已确认的步骤处理；缺失信息先询问用户。';
  return {id,name,config:{origin:'agent',description:'从当前对话整理的工作方式。'},content:`# ${name}\n\n## 适用场景\n处理当前对话中已确认的工作目标。\n\n## 工作约定\n${steps}\n\n## 输出要求\n遵循对话中约定的格式，列出处理结果及待确认事项，不补造缺失信息。`};
}
