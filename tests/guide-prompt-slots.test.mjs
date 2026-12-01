import test from 'node:test';
import assert from 'node:assert/strict';
import {guidePromptParts,selectionGuidePrompt,listingGuidePrompt,openingGuidePrompt,connectGuidePrompt,storeAnalysisGuidePrompt,productAnalysisGuidePrompt} from '../lib/guide-quick-start.ts';
test('highlighting preserves message text, spaces, newlines and comparison operators',()=>{
 for(const prompt of [selectionGuidePrompt,listingGuidePrompt,openingGuidePrompt,connectGuidePrompt,storeAnalysisGuidePrompt,productAnalysisGuidePrompt]){
  const parts=guidePromptParts(prompt.text,prompt.slots);
  assert.equal(parts.map(part=>part.text).join(''),prompt.text);
  assert.deepEqual(parts.filter(part=>part.slot).map(part=>part.text),prompt.slots);
 }
});
test('editing or removing a value leaves the remaining message intact',()=>{
 const text='将[SKU998877]刊登到我的店铺[店铺名称]\n新条件：月销量增长趋势>=20%。';
 const parts=guidePromptParts(text,[...listingGuidePrompt.slots,...selectionGuidePrompt.slots]);
 assert.equal(parts.map(part=>part.text).join(''),text);
 assert.deepEqual(parts.filter(part=>part.slot).map(part=>part.text),['[店铺名称]']);
});
