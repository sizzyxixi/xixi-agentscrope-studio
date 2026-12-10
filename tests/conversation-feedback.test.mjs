import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFeedbackLogs, redactFeedbackData, saveFeedback, readFeedbackRecords, cancelFeedback, feedbackChanged, submittedFeedbackReasons } from '../app/conversation-feedback-store.ts';

test('logs contain only the targeted session and reject a mismatched reply', () => {
  const target = {sessionId:'session-a',title:'A',messages:[{id:'reply-a',role:'assistant',content:'A 的回复',parts:[{type:'tool-call',toolName:'search',result:'未找到结果',isError:true}]}],events:[{detail:'仅 A 的运行事件'}]};
  const logs = buildFeedbackLogs(target,'reply-a',{language:'zh-CN',platform:'test',userAgent:'test'});
  assert.equal(logs.sessionId,'session-a');
  assert.equal(logs.messages[0].id,'reply-a');
  assert.equal(logs.messages[0].parts[0].isError,true);
  assert.equal(logs.events[0].detail,'仅 A 的运行事件');
  assert.throws(()=>buildFeedbackLogs(target,'reply-b',{}),/不匹配/);
});

test('sensitive fields and credentials embedded in text are redacted', () => {
  const data = redactFeedbackData({accountId:'private-account',api_key:'private-key',nested:{authorization:'Bearer private-token',text:'password=unsafe api_key=hidden 13800138000 user@example.com sk-abcdefghijklmnop Bearer abc123'},content:'正常的工具报错'});
  const serialized=JSON.stringify(data);
  for(const secret of ['private-account','private-key','private-token','unsafe','hidden','13800138000','user@example.com','sk-abcdefghijklmnop','abc123']) assert.ok(!serialized.includes(secret));
  assert.equal(data.content,'正常的工具报错');
});

test('like, dislike and session reports share storage, isolate messages, and omit logs without consent', () => {
  const entries=new Map();
  globalThis.localStorage={getItem:key=>entries.get(key)??null,setItem:(key,value)=>entries.set(key,value)};
  globalThis.window=new EventTarget();
  const first={id:'f1',accountId:'u1',sessionId:'a',messageId:'a1',source:'reply',type:'dislike',description:'失败',reasons:['其他'],createdAt:'now',langfuse_trace_link:'https://trace.example.test/traces/a',logs:{sessionId:'a'}};
  saveFeedback(first);
  saveFeedback({...first,id:'f2',sessionId:'b',messageId:'b1',logs:undefined});
  saveFeedback({...first,id:'f3',type:'like',logs:undefined});
  assert.equal(readFeedbackRecords().length,2);
  assert.equal(readFeedbackRecords().find(record=>record.sessionId==='a').type,'like');
  assert.equal(readFeedbackRecords().find(record=>record.sessionId==='a').langfuse_trace_link,'https://trace.example.test/traces/a');
  assert.ok(readFeedbackRecords().every(record=>!Object.hasOwn(record,'logs')));
  saveFeedback({...first,id:'f4',source:'session',messageId:undefined,logs:{sessionId:'a'}});
  cancelFeedback('u1','a','a1');
  assert.deepEqual(readFeedbackRecords().map(record=>record.id),['f2','f4']);
  assert.equal(readFeedbackRecords()[1].logs.sessionId,'a');
});

test('feedback is saved when optional diagnostics are unavailable or fail to collect', () => {
  for (const collectLogs of [() => undefined, () => null, () => { throw new Error('diagnostics unavailable'); }]) {
    const entries = new Map();
    globalThis.localStorage = { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) };
    globalThis.window = new EventTarget();
    const record = { id:'f1', accountId:'u1', sessionId:'a', source:'session', type:'dislike', description:'上传失败', reasons:['其他'], createdAt:'now' };
    assert.doesNotThrow(() => saveFeedback(record, collectLogs));
    assert.deepEqual(readFeedbackRecords(), [record]);
  }
});

test('oversized diagnostics are omitted while preserving feedback and existing records', () => {
  const entries = new Map();
  const writes = [];
  globalThis.localStorage = {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => {
      const records = JSON.parse(value);
      writes.push(records);
      if (records.some(record => record.logs)) throw new Error('storage quota exceeded');
      entries.set(key, value);
    },
  };
  globalThis.window = new EventTarget();
  const previous = { id:'old', accountId:'u1', sessionId:'old-session', source:'reply', type:'like', description:'', reasons:[], createdAt:'before' };
  saveFeedback(previous);
  let changes = 0;
  window.addEventListener(feedbackChanged, () => changes++);
  const record = { ...previous, id:'new', sessionId:'new-session', source:'session', type:'dislike', description:'请检查执行失败原因' };
  saveFeedback(record, () => ({ detail:'large diagnostics' }));
  assert.equal(writes.length, 3);
  assert.deepEqual(readFeedbackRecords(), [previous, record]);
  assert.equal(changes, 1);
  assert.ok(!Object.hasOwn(record, 'logs'));
});

test('feedback storage failure is still reported when saving without logs also fails', () => {
  globalThis.localStorage = { getItem: () => null, setItem: () => { throw new Error('storage unavailable'); } };
  globalThis.window = new EventTarget();
  let changes = 0;
  window.addEventListener(feedbackChanged, () => changes++);
  const record = { id:'f1', accountId:'u1', sessionId:'a', source:'session', type:'dislike', description:'问题', reasons:['其他'], createdAt:'now' };
  assert.throws(() => saveFeedback(record, () => ({ detail:'diagnostics' })), /storage unavailable/);
  assert.equal(changes, 0);
});

test('reply and session feedback require a nonblank description even when reasons are present', () => {
  globalThis.localStorage = { getItem: () => null, setItem: () => { assert.fail('invalid feedback must not be saved'); } };
  let collected = false;
  for (const source of ['reply', 'session']) {
    for (const description of ['', ' \n\t ']) {
      const record = { id:'f1', accountId:'u1', sessionId:'a', messageId:source === 'reply' ? 'm1' : undefined, source, type:'dislike', description, reasons:['其他'], createdAt:'now' };
      assert.throws(() => saveFeedback(record, () => { collected = true; }), /请填写问题描述/);
    }
  }
  assert.equal(collected, false);
});


test('image feedback carries the original hidden reason and image/attachment identities', () => {
  const entries = new Map();
  globalThis.localStorage = {getItem:key=>entries.get(key)??null,setItem:(key,value)=>entries.set(key,value)};
  globalThis.window = new EventTarget();
  const image = {id:'generated-image-2',name:'第二张图片'};
  const attachments = [{id:'uploaded-file',session_id:'a',name:'问题截图.png',size:123,mime:'image/png'}];
  saveFeedback({id:'image-feedback',accountId:'u1',sessionId:'a',messageId:'reply-2',source:'reply',type:'dislike',description:'颜色不符合要求',reasons:submittedFeedbackReasons('report', [], image),image,attachments,createdAt:'now'});
  const saved=readFeedbackRecords()[0];
  assert.deepEqual(saved.reasons,['待生图效果不满意']);
  assert.deepEqual(saved.image,image);
  assert.deepEqual(saved.attachments,attachments);
  assert.equal(saved.messageId,'reply-2');
  assert.deepEqual(submittedFeedbackReasons('report',['其他']),[]);
  assert.deepEqual(submittedFeedbackReasons('dislike',['其他']),['其他']);
});
