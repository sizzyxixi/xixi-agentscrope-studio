import test from 'node:test';
import assert from 'node:assert/strict';
import {isOperationPath} from '../lib/operation-routing.ts';

test('operation routes only accept the implemented same-origin destinations',()=>{
 for(const path of ['/operation/content','/operation/content/new','/operation/content/abc-123/edit','/operation/plugins','/operation/plugins/new','/operation/plugins/default/edit','/operation/feedback']) assert.equal(isOperationPath(path),true,path);
 for(const path of ['https://evil.com','//evil.com','/api/auth','/operation/plugins/../../api','/operation/plugins/x/edit?next=evil','/operation/unknown','/operation/plugins/match',null]) assert.equal(isOperationPath(path),false,String(path));
});
