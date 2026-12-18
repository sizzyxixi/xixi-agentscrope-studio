import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePluginPrompt,previewPluginPrompt,editPluginPrompt} from '../app/plugin-prompt.ts';

test('templates become plain message text with only placeholder ranges highlighted',()=>{
 const parsed=parsePluginPrompt('帮我分析 `商品名称` 在 `目标市场` 的销售机会。');
 assert.equal(parsed.text,'帮我分析 商品名称 在 目标市场 的销售机会。');
 assert.deepEqual(parsed.variables.map(item=>parsed.text.slice(item.start,item.end)),['商品名称','目标市场']);
 assert.equal(parsed.text.includes('`'),false);
});
test('replacing one variable resolves that range while preserving the others',()=>{
 const parsed=parsePluginPrompt('分析 `商品名称` 在 `目标市场` 的机会');
 const edited=editPluginPrompt(parsed,'分析 保温杯 在 目标市场 的机会');
 assert.deepEqual(edited.variables.map(item=>edited.text.slice(item.start,item.end)),['目标市场']);
 const final=editPluginPrompt(edited,'分析 保温杯 在 美国市场 的机会');assert.deepEqual(final.variables,[]);
});
test('ordinary edits move ranges correctly, including insertion, deletion and emoji',()=>{
 const parsed=parsePluginPrompt('分析 `商品`');
 const prefixed=editPluginPrompt(parsed,'🛍️ 今天'+parsed.text);
 assert.equal(prefixed.text.slice(prefixed.variables[0].start,prefixed.variables[0].end),'商品');
 const deleted=editPluginPrompt(parsed,'分析 ');assert.deepEqual(deleted.variables,[]);
 const ordinary=editPluginPrompt(parsed,'分析 `用户自己输入的代码` 商品');
 assert.equal(ordinary.variables.length,1);assert.equal(ordinary.text.slice(ordinary.variables[0].start,ordinary.variables[0].end),'商品');
});
test('invalid placeholders are rejected for saving but safely previewed as literal text',()=>{
 for(const value of ['分析 `商品','分析 ``','分析 `  `','分析 `商品\n名称`']){
  assert.throws(()=>parsePluginPrompt(value));assert.deepEqual(previewPluginPrompt(value),{text:value,variables:[]});
 }
});
test('fenced code and markup remain literal and do not become variables or HTML',()=>{
 const template='示例：\n```js\nconst x = `literal`;\n```\n请分析 `商品`';
 const result=parsePluginPrompt(template);assert.ok(result.text.includes('`literal`'));assert.equal(result.variables.length,1);
 const markup=parsePluginPrompt('<img onerror=alert(1)> `商品`');assert.equal(markup.text,'<img onerror=alert(1)> 商品');
 assert.deepEqual(parsePluginPrompt('普通文本'),{text:'普通文本',variables:[]});
});
