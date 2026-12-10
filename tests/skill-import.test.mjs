import assert from 'node:assert/strict';
import test from 'node:test';
import {zipSync,strToU8} from 'fflate';
import {parseLocalSkill} from '../app/skill-import.ts';
import {connectorOptions,connectorCatalog} from '../app/connector-catalog.ts';
test('imports markdown names and retains instructions',async()=>{
 const result=await parseLocalSkill('notes.md',strToU8('---\nname: 商品刊登检查\n---\n\n# 刊登检查\n请核对资料。'));
 assert.equal(result.name,'商品刊登检查');assert.match(result.content,/请核对资料/);assert.deepEqual(result.files,['SKILL.md']);
});
test('imports a packaged skill with companion files and rejects invalid archives',async()=>{
 const data=zipSync({'listing/SKILL.md':strToU8('# 刊登规范\n读取 references/rules.md'),'listing/references/rules.md':strToU8('先核实成分')});
 const result=await parseLocalSkill('listing.zip',data);assert.equal(result.name,'刊登规范');assert.ok(result.files.includes('references/rules.md'));
 await assert.rejects(()=>parseLocalSkill('bad.zip',zipSync({'../SKILL.md':strToU8('# bad')})),/无效文件路径/);
 await assert.rejects(()=>parseLocalSkill('bad.zip',zipSync({'readme.md':strToU8('# missing')})),/SKILL.md/);
 await assert.rejects(()=>parseLocalSkill('empty.md',new Uint8Array()),/不能为空/);
 await assert.rejects(()=>parseLocalSkill('file.txt',strToU8('text')),/仅支持/);
});
test('connector choices merge saved configurations without duplicating catalog entries',()=>{
 const result=connectorOptions([{id:'account-tiktok',name:'TikTok for Business',content:'private endpoint',config:{provider:'http'}},{id:'custom',name:'我的库存',content:'库存查询',config:{}}]);
 assert.equal(result.length,connectorCatalog.length+1);assert.equal(result.filter(item=>item.name==='TikTok for Business').length,1);
 assert.equal(result[0].resourceId,'account-tiktok');assert.ok(!result[0].description.includes('private endpoint'));assert.ok(result.some(item=>item.name==='我的库存'));
});
