import assert from 'node:assert/strict';
import test from 'node:test';
import {clampSidebarWidth,sidebarWidthBounds} from '../app/conversation-sidebar-size.ts';
test('desktop resizing reserves space for the conversation and clamps both drag directions',()=>{
 assert.deepEqual(sidebarWidthBounds(1200),{min:300,max:880});
 assert.equal(clampSidebarWidth(1400,1200),880);assert.equal(clampSidebarWidth(20,1200),300);
 assert.equal(clampSidebarWidth(620,1200),620);
 assert.equal(clampSidebarWidth(620,760,false),440);
});
test('overlay widths fit narrow viewports without forcing the minimum beyond the screen',()=>{
 assert.deepEqual(sidebarWidthBounds(280),{min:280,max:280});assert.equal(clampSidebarWidth(420,280),280);
 assert.equal(clampSidebarWidth(580,700),580);assert.equal(clampSidebarWidth(900,700),700);
 assert.equal(clampSidebarWidth(Number.NaN,1200),420);
});
