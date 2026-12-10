import type { AgentSkill } from './agent-experience-data';
export const MAX_SKILL_UPLOAD=5*1024*1024;
const MAX_EXPANDED=20*1024*1024;
export const localSkillImportsChanged='local-skill-imports-changed';
export type ImportedSkill=AgentSkill&{importFile?:{filename:string;data:string}};
const storageKey=(account:string,agent:string)=>`agent-imported-skills-v1:${account}:${agent}`;
export function readLocalSkillImports(account:string,agent:string):ImportedSkill[]{try{const value=JSON.parse(localStorage.getItem(storageKey(account,agent))||'[]');return Array.isArray(value)?value.filter(item=>item&&typeof item.id==='string'&&typeof item.name==='string'&&typeof item.content==='string'):[];}catch{return [];}}
export function saveLocalSkillImport(account:string,agent:string,skill:ImportedSkill){localStorage.setItem(storageKey(account,agent),JSON.stringify([skill,...readLocalSkillImports(account,agent).filter(item=>item.id!==skill.id)]));window.dispatchEvent(new Event(localSkillImportsChanged));}
export function bytesToBase64(data:Uint8Array){let text='';for(let i=0;i<data.length;i+=0x8000)text+=String.fromCharCode(...data.subarray(i,i+0x8000));return btoa(text);}
function safePath(path:string){if(!path||path.includes('\\')||path.includes('\0')||path.includes(':')||path.startsWith('/')||path.split('/').includes('..'))throw new Error('技能包包含无效文件路径。');return path.split('/').filter(part=>part&&part!=='.').join('/');}
function decodeUtf8(bytes:Uint8Array){try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw new Error('技能说明需使用UTF-8编码。');}}
export async function parseLocalSkill(filename:string,body:Uint8Array):Promise<{name:string;content:string;files:string[]}>{
 if(!body.length||body.length>MAX_SKILL_UPLOAD)throw new Error('技能文件不能为空，且不能超过5MB。');
 let content='',files=['SKILL.md'];
 if(/\.md$/i.test(filename)){content=decodeUtf8(body);}
 else if(/\.zip$/i.test(filename)){
  const {unzipSync}=await import('fflate');let total=0,count=0;
  const unpacked=unzipSync(body,{filter:info=>{const path=safePath(info.name);if(info.name.endsWith('/')||path.startsWith('__MACOSX/')||path.endsWith('/.DS_Store')||path==='.DS_Store')return false;if(++count>200||info.originalSize>MAX_SKILL_UPLOAD||(total+=info.originalSize)>MAX_EXPANDED)throw new Error('技能包最多包含200个文件，解压后不超过20MB。');return true;}});
  const names=Object.keys(unpacked),roots=names.filter(path=>path.split('/').at(-1)?.toLocaleLowerCase()==='skill.md');if(roots.length!==1)throw new Error('ZIP包需包含唯一的SKILL.md文件。');
  const root=roots[0].slice(0,roots[0].lastIndexOf('/')+1);if(names.some(path=>!path.startsWith(root)))throw new Error('技能包文件需位于SKILL.md所在目录内。');
  content=decodeUtf8(unpacked[roots[0]]);files=names.map(path=>safePath(path.slice(root.length)));
 }else throw new Error('仅支持导入.md文件或.zip技能包。');
 content=content.replace(/^\uFEFF/,'').trim();if(!content||content.length>24000)throw new Error('技能说明不能为空，且不能超过24000个字符。');
 const front=/^---\s*\n([\s\S]*?)\n---/.exec(content)?.[1],declared=front&&/^name:\s*['"]?([^\n'"]+)/m.exec(front)?.[1];
 const name=(declared||/^#\s+(.+)/m.exec(content)?.[1]||filename.replace(/\.(md|zip)$/i,'')).trim().slice(0,100);
 return {name,content,files};
}
