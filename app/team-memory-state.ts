import type { AgentProfile } from './AgentEditor';
export type TeamMemorySummary={id:string;content:string;created_at?:string};
export type TeamMemoryRequest={id:string;content:string;applicant_id:string;applicant_name:string;status:'pending'|'rejected';note?:string;created_at?:string};
export type TeamMemoryState={visible:boolean;can_review:boolean;summaries:TeamMemorySummary[];requests:TeamMemoryRequest[]};
export const TEAM_MEMORY_PROMPT='请总结当前会话中适合团队共用的经验，整理成简短记忆摘要，并提交管理员审批。';
export function isTeamMemoryVisible(agent?:AgentProfile,state?:TeamMemoryState){
  if(state)return state.visible;
  const config=agent?.config;
  if(config?._access_scope==='only_you')return false;
  return config?._access_scope==='team'||config?._access_scope==='invited'||!!config?._team_agent_id;
}
export function reviewTeamMemory(state:TeamMemoryState,requestId:string,decision:'approved'|'rejected',note=''):TeamMemoryState{
  if(!state.visible||!state.can_review)throw new Error('仅团队管理员可以审批。');
  const request=state.requests.find(item=>item.id===requestId&&item.status==='pending');
  if(!request)throw new Error('该申请已处理，请刷新。');
  return decision==='approved'?{...state,summaries:[...state.summaries,{id:`approved-${request.id}`,content:request.content}],requests:state.requests.filter(item=>item.id!==requestId)}:{...state,requests:state.requests.map(item=>item.id===requestId?{...item,status:'rejected',note}:item)};
}
export const demoTeamMemory:TeamMemoryState={visible:true,can_review:true,summaries:[],requests:[{id:'team-memory-inci',content:'填写成分字段时，先查询 INCI 信息并核实来源，再回填刊登草稿，不凭经验补造成分。',applicant_id:'lin',applicant_name:'林晓',status:'pending'}]};
