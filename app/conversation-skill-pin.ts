import type { AgentSkill } from './agent-experience-data';
export type PinnedSkill=AgentSkill&{unavailable?:boolean};
export const skillPinChanged='conversation-skill-pin-changed';
const key=(account:string,session:string)=>`conversation-skill-pin-v1:${account}:${session}`;
export function readSkillPin(account:string,session:string):PinnedSkill|null{
  try{const value=JSON.parse(localStorage.getItem(key(account,session))||'null');return value&&typeof value.id==='string'&&typeof value.name==='string'&&typeof value.content==='string'?value:null;}catch{return null;}
}
export function saveSkillPin(account:string,session:string,skill:PinnedSkill|null){
  if(skill)localStorage.setItem(key(account,session),JSON.stringify(skill));else localStorage.removeItem(key(account,session));
  window.dispatchEvent(new Event(skillPinChanged));
}
