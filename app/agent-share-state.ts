export type AccessScope = "only_you" | "invited" | "team";
export type DemoShareAccess={scope:AccessScope;invites:string[]};
const accessKey=(accountId:string,agentId:string)=>`agent-share-access-v1:${accountId}:${agentId}`;
export function readDemoShareAccess(accountId:string,agentId:string):DemoShareAccess{
  try{const value=JSON.parse(localStorage.getItem(accessKey(accountId,agentId))||'null');if(value&&['only_you','invited','team'].includes(value.scope)&&Array.isArray(value.invites)&&value.invites.every((name:unknown)=>typeof name==='string'))return value;}catch{}
  return {scope:'only_you',invites:[]};
}
export function saveDemoShareAccess(accountId:string,agentId:string,access:DemoShareAccess){localStorage.setItem(accessKey(accountId,agentId),JSON.stringify(access));}
export function shareAccessSignature(scope: AccessScope, invites: string[]) {
  return JSON.stringify([scope, [...new Set(invites.map(name => name.trim().toLocaleLowerCase()))].sort()]);
}
export function shareValidation(scope: AccessScope, invites: string[], hasTeam: boolean) {
  if (scope !== "only_you" && !hasTeam) return "请先加入或创建企业团队。";
  if (scope === "invited" && !invites.length) return "请至少选择一位企业成员。";
  return "";
}
export function sharePrimaryLabel({ contribution, published, scope, dirty, pending }: { contribution: boolean; published: boolean; scope: AccessScope; dirty: boolean; pending: boolean }) {
  if (contribution) return "提交新增能力";
  if (scope === "only_you") return dirty ? "保存权限" : "完成";
  if (published) return dirty ? "保存权限" : "完成";
  return pending && !dirty ? "已提交审核" : "提交共享审核";
}
