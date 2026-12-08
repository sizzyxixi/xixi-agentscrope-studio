import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import { read, utils } from '@e965/xlsx';

const source = readFileSync(new URL('../public/operations-demo/user-feedback.js', import.meta.url), 'utf8');
function fixture() {
  const sandbox = { Date, URL, window: {}, ico: () => '', esc: value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;') };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  const run = code => vm.runInContext(code, sandbox);
  run(`const currentTime = Date.parse('2026-12-07T12:00:00+08:00');
    const record = {id:'FB1',user:'WM124934141',phone:'13800138000',email:'merchant@example.com',type:'dislike',reasons:['回答不准确','未解决问题'],description:'数据有误',agent:'选品助手',model:'Qwen3.5-Plus',modelVersion:'2026-11-20',clientVersion:'1.0.0',status:'cancelled',source:'desktop',session:'session_1',message:'msg_1',trace:'trace_1',langfuse_trace_link:'https://trace.example.test/traces/trace_1',observation:'obs_1',created:currentTime-1000,updated:currentTime};
    const apply = changes => filterFeedback([record], {...defaultFeedbackFilters(currentTime),...changes}, currentTime).length;
  `);
  return run;
}

test('feedback supports user identities, message and trace searches, and combined filters', () => {
  const run = fixture();
  for (const user of ['wm124934141', '13800138000', 'MERCHANT@EXAMPLE.COM']) assert.equal(run(`apply({user:${JSON.stringify(user)}})`), 1);
  for (const trace of ['TRACE_1', 'msg_1']) assert.equal(run(`apply({trace:${JSON.stringify(trace)}})`), 1);
  assert.equal(run(`apply({type:'dislike',reason:'未解决问题',model:'Qwen3.5-Plus',status:'cancelled',source:'desktop'})`), 1);
  assert.equal(run(`apply({model:'Qwen3.5-Plus'})`), 1);
  assert.equal(run(`filterFeedback([{...record,modelVersion:'another-model-release'}],{...defaultFeedbackFilters(currentTime),model:'Qwen3.5-Plus'},currentTime).length`), 1);
  for (const changes of [{user:'unknown'}, {trace:'obs_1'}, {type:'like'}, {reason:'其他'}, {model:'Qwen3-Max'}, {status:'valid'}, {source:'web'}]) {
    assert.equal(run(`apply(${JSON.stringify(changes)})`), 0);
  }
});

test('date ranges use submission time and include both custom date boundaries', () => {
  const run = fixture();
  run(`record.created = currentTime - 8*86400000`);
  assert.equal(run('apply({})'), 1);
  assert.equal(run(`apply({start:'2026-12-01',end:'2026-12-07'})`), 0);
  for (const time of ['2026-12-01T00:00:00', '2026-12-01T23:59:59.999']) {
    run(`record.created = Date.parse('${time}+08:00')`);
    assert.equal(run(`apply({start:'2026-12-01',end:'2026-12-01'})`), 1);
  }
  run(`record.created = Date.parse('2026-12-02T00:00:00+08:00')`);
  assert.equal(run(`apply({start:'2026-12-01',end:'2026-12-01'})`), 0);
});

test('results sort by latest update and optional feedback fields may be empty', () => {
  const run = fixture();
  assert.equal(run(`filterFeedback([{...record,id:'older',updated:1},{...record,id:'newer',updated:2,reasons:[],description:''}],defaultFeedbackFilters(currentTime),currentTime)[0].id`), 'newer');
  assert.equal(run(`filterFeedback([{...record,reasons:[],description:''}],defaultFeedbackFilters(currentTime),currentTime).length`), 1);
});

test('downloaded logs identify the selected feedback and its linked generation', () => {
  const run = fixture();
  const log = run('feedbackLog(record)');
  for (const text of ['演示日志', 'feedback_id=FB1', 'trace_id=trace_1', 'observation_id=obs_1', 'message_id=msg_1', 'status=cancelled', 'description=数据有误', 'source=desktop', 'client_version=1.0.0']) assert.ok(log.includes(text));
  assert.doesNotMatch(log, /^version=/m);
});

test('vote counts cover all filtered records before pagination, including empty results', () => {
  const run = fixture();
  run(`const records = Array.from({length:25},(_,i)=>({...record,id:String(i),type:i<14?'like':'dislike',source:i<20?'web':'desktop'}));
    const filtered = filterFeedback(records,{...defaultFeedbackFilters(currentTime),source:'web'},currentTime);`);
  assert.equal(run('filtered.length'), 20);
  assert.equal(run('feedbackCounts(filtered).like'), 14);
  assert.equal(run('feedbackCounts(filtered).dislike'), 6);
  assert.equal(run(`feedbackCounts(filterFeedback(records,{...defaultFeedbackFilters(currentTime),type:'dislike'},currentTime)).like`), 0);
  assert.equal(run(`feedbackCounts(filterFeedback(records,{...defaultFeedbackFilters(currentTime),type:'dislike'},currentTime)).dislike`), 11);
  assert.equal(run('feedbackCounts([]).like + feedbackCounts([]).dislike'), 0);
});


test('default date range displays the previous calendar month through today in Shanghai', () => {
  const run = fixture();
  for (const [instant, start, end] of [
    ['2026-12-07T12:00:00+08:00', '2026-11-07', '2026-12-07'],
    ['2026-03-31T12:00:00+08:00', '2026-02-28', '2026-03-31'],
    ['2028-03-31T12:00:00+08:00', '2028-02-29', '2028-03-31'],
    ['2026-01-31T12:00:00+08:00', '2025-12-31', '2026-01-31'],
    ['2026-12-06T17:00:00Z', '2026-11-07', '2026-12-07'],
  ]) {
    assert.equal(run(`defaultFeedbackFilters(Date.parse('${instant}')).start`), start);
    assert.equal(run(`defaultFeedbackFilters(Date.parse('${instant}')).end`), end);
  }
});

function exportedRows(result) {
  const book = read(result.content, { type: 'string', raw: true });
  return utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { header: 1, defval: '' });
}

test('export includes all filtered records in list order regardless of pagination', () => {
  const run = fixture();
  const result = run(`feedbackPage=3; feedbackPageSize=10;
    createFeedbackExport(Array.from({length:35},(_,i)=>({...record,id:'FB'+i,source:i<30?'web':'desktop',updated:currentTime+i,remark:'跟进'+i})),{...defaultFeedbackFilters(currentTime),source:'web'})`);
  assert.equal(result.count, 30);
  assert.equal(result.filename, '用户反馈_2026-11-07_2026-12-07.csv');
  assert.ok(result.content.startsWith('\uFEFF'));
  const rows = exportedRows(result);
  assert.equal(rows.length, 31);
  assert.equal(rows[0].length, 18);
  assert.equal(rows[1][0], 'FB29');
  assert.equal(rows[30][0], 'FB0');
  assert.equal(rows[1][6], 'Qwen3.5-Plus');
  assert.equal(rows[1][10], 'https://trace.example.test/traces/trace_1');
  assert.equal(rows[1][12], '1.0.0');
  assert.equal(rows[1][16], '跟进29');
  assert.equal(rows[0].includes('操作'), false);
});

test('CSV preserves Chinese, quotes and multiline descriptions and treats formula-like text literally', () => {
  const run = fixture();
  const description = '问题包含,逗号、"引号"\n以及第二行';
  run(`record.description=${JSON.stringify(description)}; record.log_url='https://example.test/feedback.log'; record.remark='=1+1';`);
  const rows = exportedRows(run('createFeedbackExport([record],defaultFeedbackFilters(currentTime))'));
  assert.equal(rows[1][4], description);
  assert.equal(rows[1][15], 'https://example.test/feedback.log');
  assert.equal(rows[1][16], "'=1+1");
  for (const remark of [' +1+1', '\t@SUM(A1)', '-2+3']) {
    run(`record.remark=${JSON.stringify(remark)}`);
    assert.equal(exportedRows(run('createFeedbackExport([record],defaultFeedbackFilters(currentTime))'))[1][16], `'${remark}`);
  }
});

test('empty export produces no file', () => {
  const run = fixture();
  assert.equal(run('createFeedbackExport([],defaultFeedbackFilters(currentTime))'), null);
  assert.equal(run("createFeedbackExport([record],{...defaultFeedbackFilters(currentTime),user:'no-match'})"), null);
});


test('trace link opens the stored HTTP URL and rejects missing or executable addresses', () => {
  const run = fixture();
  const link = 'https://trace.example.test/project/a/traces/b?view=full&scope=all';
  run(`record.langfuse_trace_link=${JSON.stringify(link)}`);
  const row = run('feedbackRow(record)');
  assert.ok(row.includes('href="'+link.replaceAll('&','&amp;')+'"'));
  assert.ok(row.includes('target="_blank" rel="noopener noreferrer"'));
  assert.equal(exportedRows(run('createFeedbackExport([record],defaultFeedbackFilters(currentTime))'))[1][10], link);
  for (const value of ['', null, 'javascript:alert(1)', 'data:text/html,example', '/traces/relative']) {
    run(`record.langfuse_trace_link=${JSON.stringify(value)}`);
    assert.equal(run('feedbackTraceUrl(record)'), '');
    assert.ok(!run('feedbackRow(record)').includes('查看调用链路'));
  }
});
