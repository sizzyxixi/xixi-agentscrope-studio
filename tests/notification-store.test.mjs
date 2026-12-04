import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';
const source = await readFile(new URL('../app/notifications/notification-store.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText;
const { reconcileNotifications, latestNotifications, safeNotificationPath, applyNotificationRelease } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
const user = (id, created, type = 'free') => ({ id, name: id, type, created });
const article = (id, policy = 'snapshot', extra = {}) => ({ id, title: id, channels: ['inbox'], audiences: ['free'], policy, published: 1000, deadline: 3000, status: 'published', receipts: {}, ...extra });
test('snapshot excludes later users; ongoing includes users through cutoff only', () => {
 const state = { users: [user('old', 500), user('new', 2000), user('cutoff', 3000), user('late', 3001), user('admin', 500, 'admin')], articles: [article('snapshot'), article('ongoing', 'ongoing')] };
 reconcileNotifications(state);
 assert.deepEqual(Object.keys(state.articles[0].receipts), ['old']);
 assert.deepEqual(Object.keys(state.articles[1].receipts), ['old', 'new', 'cutoff']);
 state.articles[1].receipts.old.read = true; reconcileNotifications(state);
 assert.equal(state.articles[1].receipts.old.read, true);
});
test('retains received messages after cutoff and limits each account to the newest 30', () => {
 const state = { users: [user('old', 0)], articles: Array.from({ length: 35 }, (_, i) => article('notice' + i, 'ongoing', { published: i, deadline: 100 })) };
 reconcileNotifications(state); const inbox = latestNotifications(state, 'old');
 assert.equal(inbox.length, 30); assert.equal(inbox[0].id, 'notice34'); assert.equal(inbox.at(-1).id, 'notice5');
 state.articles[34].receipts.old.read = true;
 assert.equal(latestNotifications(state, 'other').length, 0);
 state.articles[34].status = 'offline'; assert.equal(latestNotifications(state, 'old')[0].id, 'notice34');state.users.push(user('later',50));reconcileNotifications(state);assert.equal(state.articles[34].receipts.later,undefined);
});
test('help-center-only content and drafts do not create notification receipts', () => {
 const state = { users: [user('old', 0)], articles: [article('help', 'ongoing', { channels: ['help'] }), article('draft', 'ongoing', { status: 'draft' }), article('all', 'ongoing', { audiences: ['all'] })] };
 reconcileNotifications(state); assert.deepEqual(latestNotifications(state, 'old').map(x => x.id), ['all']);
});
test('free-only messages exclude paid and admin users, retain existing receipts and respect the cutoff', () => {
 const previous = { delivered: 1000, read: true };
 const message = article('free-only', 'ongoing', { receipts: { paid: previous } });
 const state = { users: [user('free', 500), user('future-free', 2000), user('late-free', 4000), user('paid', 500, 'paid'), user('new-paid', 500, 'paid'), user('admin', 500, 'admin')], articles: [message] };
 reconcileNotifications(state);
 assert.deepEqual(Object.keys(message.receipts).sort(), ['free', 'future-free', 'paid']);
 assert.equal(message.receipts.paid, previous);
 assert.equal(message.receipts.paid.read, true);
 message.audiences = ['all'];
 reconcileNotifications(state);
 assert.deepEqual(Object.keys(message.receipts).sort(), ['admin', 'free', 'future-free', 'new-paid', 'paid']);
 assert.equal(message.receipts.paid, previous);
});
test('accepts site paths and http(s); rejects executable and protocol-relative URLs', () => {
 for (const value of ['/store-demo', '/store-demo?source=inbox#guide', 'https://example.com/news']) assert.ok(safeNotificationPath(value));
 for (const value of ['javascript:alert(1)', 'data:text/html,test', '//evil.example', '/\\evil.example', '/\nevil.example', 'invalid']) assert.equal(safeNotificationPath(value), '');
});
test('an omitted or blank deadline allows future users of all identities to receive notifications', () => {
 const users = [user('existing', 500), user('future', 9000), user('admin', 9000, 'admin'), user('paid', 9000, 'paid')];
 for (const deadline of [null, undefined]) {
  const state = JSON.parse(JSON.stringify({ users, articles: [article('unlimited', 'ongoing', { audiences: ['all'], deadline })] }));
  reconcileNotifications(state);
  assert.deepEqual(Object.keys(state.articles[0].receipts), ['existing', 'future', 'admin', 'paid']);
 }
});

test('release content migrates by message ID and preserves users and reading records',()=>{
 const original=article('news','ongoing',{receipts:{old:{read:true,delivered:1000}}});
 const state={users:[user('old',0)],articles:[original,article('local-draft','ongoing',{status:'draft'})]};
 const release={version:'v1',articles:[article('news','ongoing',{title:'Updated',cover:'/notifications/image.png'}),article('another')]};
 const merged=applyNotificationRelease(state,release);
 assert.equal(merged.users,state.users);assert.equal(merged.articles.length,3);assert.equal(merged.articles[0].receipts.old.read,true);assert.equal(merged.articles[0].title,'Updated');
 assert.equal(merged.articles[1].status,'draft');assert.equal(applyNotificationRelease(merged,release),merged);
});
