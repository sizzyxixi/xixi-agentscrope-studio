export type AgentImportLink={kind:'snapshot';encoded:string}|{kind:'release'|'request'|'platform';id:string};
export function parseAgentImportLink(value:string):AgentImportLink{
  let url:URL;try{url=new URL(value.trim());}catch{throw new Error('请输入完整的智能体分享链接。');}
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password)throw new Error('请输入有效的智能体分享链接。');
  if(url.pathname.replace(/\/$/,'')==='/agent-share-demo'&&url.hash){const encoded=url.hash.slice(1);if(encoded.length>80000||!/^[\w-]+$/.test(encoded))throw new Error('分享链接格式无效。');return {kind:'snapshot',encoded};}
  if(url.pathname!=='/')throw new Error('未识别到智能体分享内容，请检查链接。');
  const candidates=([['agent-release','release'],['agent-share','request'],['platform-agent','platform']] as const).filter(([key])=>url.searchParams.has(key));
  if(candidates.length!==1)throw new Error('未识别到智能体分享内容，请检查链接。');
  const [key,kind]=candidates[0],id=url.searchParams.get(key)!;
  if(!/^[\w-]{1,200}$/.test(id))throw new Error('智能体分享链接格式无效。');
  return {kind,id};
}
