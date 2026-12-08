// The operations console is a local demo. Trace details and logs use the same sample records.
const feedbackReasons = ['回答不准确', '未解决问题', '回答不完整', '响应速度慢', '其他'];
const feedbackModels = [
  { name: 'Qwen3.5-Plus', versions: ['2026-11-20', '2026-10-15'] },
  { name: 'Qwen3-Max', versions: ['2026-11-01'] },
  { name: 'DeepSeek-V3.2', versions: ['2026-11-10'] },
];
let feedbackData;
let feedbackTableResizeObserver;
let feedbackFilters = defaultFeedbackFilters();
let feedbackPage = 1, feedbackPageSize = 10;
let operationExpanded = true, systemExpanded = true;

function defaultFeedbackFilters(currentTime = Date.now()) {
  const end = new Date(new Date(currentTime).toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' }) + 'T00:00:00Z');
  const start = new Date(end);
  start.setUTCDate(1);
  start.setUTCMonth(start.getUTCMonth() - 1);
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 0)).getUTCDate();
  start.setUTCDate(Math.min(end.getUTCDate(), lastDay));
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10), user: '', type: '', reason: '', model: '', status: '', trace: '', source: '' };
}

function feedbackRecords() {
  if (feedbackData) return feedbackData;
  const base = Date.now();
  const descriptions = ['回复中的商品销量与实际数据不符，希望核对数据来源。', '没有解决店铺诊断的问题，希望给出具体的操作步骤。', '建议补充不同平台的规则差异。', '生成回复等待时间较长。', ''];
  const agents = ['1688 店铺运营', '跨境选品助手', '内容创作助手', '数据分析助手'];
  feedbackData = Array.from({ length: 46 }, (_, i) => {
    const model = feedbackModels[i % feedbackModels.length];
    const created = base - i * 20 * 3600000 - 120000;
    const negative = i % 3 !== 1;
    return {
      id: `FB${String(100046 - i)}`, user: `WM${124934141 + i % 9}`,
      phone: `1380013${String(8000 + i % 9)}`, email: `merchant${i % 9 + 1}@example.com`,
      type: negative ? 'dislike' : 'like', reasons: negative ? [feedbackReasons[i % 5], ...(i % 4 === 0 ? [feedbackReasons[(i + 1) % 5]] : [])] : [],
      description: negative ? descriptions[i % descriptions.length] : '', agent: agents[i % agents.length],
      model: model.name, modelVersion: model.versions[i % model.versions.length],
      session: `session_demo_${String(8001 + i)}`, message: `msg_demo_${String(9001 + i)}`,
      trace: `trace_demo_${String(10001 + i)}`, langfuse_trace_link: '', observation: `obs_demo_${String(20001 + i)}`,
      clientVersion: ['1.0.0', '1.1.0', '1.2.0'][i % 3], status: i % 7 === 3 ? 'cancelled' : 'valid',
      source: i % 2 === 0 ? 'web' : 'desktop', remark: '',
      created, updated: created + (i % 7 === 3 ? 60000 : 0),
    };
  });
  for (const record of feedbackData) {
    const saved = window.operationFeedbackRemarks?.get(record.id);
    if (saved) applyFeedbackRemark(record, saved);
  }
  return feedbackData;
}

function feedbackDateBounds(filters) {
  return [new Date(`${filters.start}T00:00:00+08:00`).getTime(), new Date(`${filters.end}T23:59:59.999+08:00`).getTime()];
}

function filterFeedback(records, filters) {
  const [start, end] = feedbackDateBounds(filters);
  const user = filters.user.trim().toLowerCase(), trace = filters.trace.trim().toLowerCase();
  return records.filter(record => record.created >= start && record.created <= end
    && (!user || [record.user, record.phone, record.email].some(value => value.toLowerCase().includes(user)))
    && (!filters.type || record.type === filters.type)
    && (!filters.reason || record.reasons.includes(filters.reason))
    && (!filters.model || record.model === filters.model)
    && (!filters.status || record.status === filters.status)
    && (!trace || [record.trace, record.message].some(value => value.toLowerCase().includes(trace)))
    && (!filters.source || record.source === filters.source))
    .sort((a, b) => b.updated - a.updated);
}

function feedbackSelectControl(name, label, options, value, id = '') {
  return `<div class="operations-select-control"><input type="hidden" name="${name}"${id ? ` id="${id}"` : ''} value="${esc(value)}"><div data-hero-select data-label="${esc(label)}" data-options="${esc(JSON.stringify(options))}"></div></div>`;
}

function feedbackSelect(name, label, options) {
  return `<div class="feedback-filter"><span>${label}</span>${feedbackSelectControl(name, label, options, feedbackFilters[name])}</div>`;
}

function feedbackInput(name, label, placeholder) {
  return `<label class="feedback-filter"><span>${label}</span><input class="input" name="${name}" aria-label="${label}" placeholder="${placeholder}" value="${esc(feedbackFilters[name])}"></label>`;
}

function feedbackTime(timestamp) {
  return new Date(timestamp).toLocaleString('sv-SE', { timeZone: 'Asia/Shanghai' });
}

function feedbackCounts(records) {
  return records.reduce((counts, record) => {
    if (record.type === 'like') counts.like++;
    if (record.type === 'dislike') counts.dislike++;
    return counts;
  }, { like: 0, dislike: 0 });
}

function feedbackTraceUrl(record) {
  if (typeof record.langfuse_trace_link !== 'string') return '';
  const value = record.langfuse_trace_link.trim();
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? value : '';
  } catch { return ''; }
}

function createFeedbackExport(records, filters) {
  const filtered = filterFeedback(records, filters);
  if (!filtered.length) return null;
  const header = ['反馈 ID', '用户', '反馈类型', '点踩原因', '问题描述', '智能体', '模型名称', '会话 ID', '消息 ID', 'Langfuse Trace ID', 'Langfuse Trace Link', 'Observation ID', '版本', '反馈状态', '来源', '日志', '跟进备注', '最近更新时间'];
  const rows = filtered.map(record => [
    record.id, record.user, record.type === 'like' ? '点赞' : '点踩', record.reasons.join('、'),
    record.description, record.agent, record.model, record.session, record.message,
    record.trace, feedbackTraceUrl(record), record.observation, record.clientVersion,
    record.status === 'valid' ? '有效' : '已取消', record.source === 'web' ? 'WEB端' : '桌面端',
    record.log_url || `${record.id}.log（演示日志）`, record.remark, feedbackTime(record.updated),
  ]);
  const cell = value => {
    let text = String(value ?? '');
    // Keep user-entered descriptions and remarks as text in spreadsheet apps.
    if (/^\s*[=+@-]/u.test(text) && text.trim() !== '-') text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return {
    filename: `用户反馈_${filters.start}_${filters.end}.csv`,
    content: '\uFEFF' + [header, ...rows].map(row => row.map(cell).join(',')).join('\r\n') + '\r\n',
    count: filtered.length,
  };
}

function exportFeedback() {
  const result = createFeedbackExport(feedbackRecords(), feedbackFilters);
  if (!result) { toast('暂无可导出的反馈'); return; }
  let url;
  const link = document.createElement('a');
  try {
    url = URL.createObjectURL(new Blob([result.content], { type: 'text/csv;charset=utf-8' }));
    link.href = url;
    link.download = result.filename;
    document.body.append(link);
    link.click();
    toast(`导出成功，共 ${result.count} 条反馈`);
  } catch { toast('导出失败，请重试'); }
  finally {
    link.remove();
    if (url) setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function feedbackListing() {
  const filtered = filterFeedback(feedbackRecords(), feedbackFilters);
  const counts = feedbackCounts(filtered);
  const pages = Math.max(1, Math.ceil(filtered.length / feedbackPageSize));
  feedbackPage = Math.max(1, Math.min(feedbackPage, pages));
  const modelOptions = [['', '全部模型'], ...feedbackModels.map(model => [model.name, model.name])];
  return `<section class="feedback-page" aria-labelledby="feedback-heading">
    <div class="feedback-heading"><div><h1 id="feedback-heading">用户反馈</h1><p class="muted">查看用户对 AI 回复的评价，定位问题与生成记录。</p></div><span class="tag purple">演示数据</span></div>
    <form class="filters feedback-filters" id="feedback-filters">
      <div class="feedback-filter"><span>时间范围</span>
        <div class="operations-date-range-control">
          <input type="hidden" name="start" value="${esc(feedbackFilters.start)}"><input type="hidden" name="end" value="${esc(feedbackFilters.end)}"><div data-hero-date-range></div>
        </div>
      </div>
      ${feedbackInput('user', '用户', '用户 ID / 手机号 / 邮箱')}
      ${feedbackSelect('type', '反馈类型', [['', '全部类型'], ['like', '点赞'], ['dislike', '点踩']])}
      ${feedbackSelect('reason', '点踩原因', [['', '全部原因'], ...feedbackReasons.map(reason => [reason, reason])])}
      ${feedbackSelect('model', '模型名称', modelOptions)}
      ${feedbackSelect('status', '反馈状态', [['', '全部状态'], ['valid', '有效'], ['cancelled', '已取消']])}
      ${feedbackInput('trace', 'Trace / 消息 ID', 'Langfuse Trace ID / 消息 ID')}
      ${feedbackSelect('source', '来源', [['', '全部来源'], ['web', 'WEB端'], ['desktop', '桌面端']])}
      <div class="feedback-filter-actions"><button class="btn primary" type="submit">${ico('search')}查询</button><button class="btn" type="button" data-act="feedback-reset">重置</button></div>
    </form>
    <div class="table-card feedback-card"><div class="feedback-table-heading"><strong>反馈列表 <span class="feedback-vote-counts" role="status">点赞：${counts.like}，点踩：${counts.dislike}</span></strong><div class="feedback-table-actions"><button class="btn" data-act="feedback-export" title="导出当前筛选条件下的全部反馈" ${filtered.length ? '' : 'disabled'}>导出</button><button class="btn" data-act="feedback-refresh">${ico('refresh')}刷新</button></div></div>
      <div class="card"><div class="tablewrap feedback-tablewrap" tabindex="0" aria-label="用户反馈列表，可横向滚动查看全部字段"><table class="feedback-table"><caption class="feedback-sr-only">用户反馈列表，按最近更新时间降序排列</caption><thead><tr>${['反馈 ID', '用户', '反馈类型', '点踩原因', '问题描述', '智能体', '模型名称', '会话 ID', '消息 ID', 'Langfuse Trace ID', 'Langfuse Trace Link', 'Observation ID', '版本', '反馈状态', '来源', '日志', '跟进备注', '最近更新时间', '操作'].map(label => `<th scope="col">${label}</th>`).join('')}</tr></thead>
        <tbody>${filtered.slice((feedbackPage - 1) * feedbackPageSize, feedbackPage * feedbackPageSize).map(feedbackRow).join('') || '<tr><td colspan="19" class="emptyrow"><strong>暂无匹配的反馈</strong><p class="muted">请调整筛选条件，或点击重置查看近期反馈。</p><button class="btn" data-act="feedback-reset">重置筛选</button></td></tr>'}</tbody></table></div>
      <div class="tablefoot feedback-pagination"><div><span role="status">共 ${filtered.length} 条</span><button class="btn" data-act="feedback-prev" aria-label="上一页" ${feedbackPage === 1 ? 'disabled' : ''}>‹</button><span class="pagepill">${feedbackPage}</span><span>/ ${pages}</span><button class="btn" data-act="feedback-next" aria-label="下一页" data-pages="${pages}" ${feedbackPage === pages ? 'disabled' : ''}>›</button>${feedbackSelectControl('pageSize', '每页条数', [10, 20, 50].map(size => [String(size), `${size} 条/页`]), String(feedbackPageSize), 'feedback-page-size')}<label>跳至 <input id="feedback-jump" type="number" min="1" max="${pages}" value="${feedbackPage}" aria-label="跳转页码"> 页</label></div></div></div>
    </div></section>`;
}

function feedbackRow(record) {
  const traceLink = feedbackTraceUrl(record);
  return `<tr><td class="feedback-mono">${esc(record.id)}</td><td><span title="${esc(record.email)}">${esc(record.user)}</span></td>
    <td><span class="tag ${record.type === 'like' ? 'green' : 'orange'}">${ico(record.type)}${record.type === 'like' ? '点赞' : '点踩'}</span></td>
    <td class="feedback-reasons">${record.reasons.map(reason => `<span class="tag">${esc(reason)}</span>`).join('') || '—'}</td>
    <td><div class="feedback-description" title="${esc(record.description)}">${esc(record.description) || '—'}</div></td><td>${esc(record.agent)}</td>
    <td>${esc(record.model)}</td>
    <td class="feedback-mono">${esc(record.session)}</td><td class="feedback-mono">${esc(record.message)}</td>
    <td><a class="link feedback-mono" href="#feedback-trace/${esc(record.trace)}" data-act="feedback-trace" data-id="${esc(record.id)}">${esc(record.trace)} ↗</a></td>
    <td>${traceLink ? `<a class="link" href="${esc(traceLink)}" title="${esc(traceLink)}" target="_blank" rel="noopener noreferrer">查看调用链路 ↗</a>` : '-'}</td>
    <td><a class="link feedback-mono" href="#feedback-observation/${esc(record.observation)}" data-act="feedback-observation" data-id="${esc(record.id)}">${esc(record.observation)} ↗</a></td>
    <td>${esc(record.clientVersion)}</td><td><span class="tag ${record.status === 'valid' ? 'green' : ''}">${record.status === 'valid' ? '有效' : '已取消'}</span></td><td>${record.source === 'web' ? 'WEB端' : '桌面端'}</td>
    <td><a class="link" href="#feedback-log/${esc(record.id)}" data-act="feedback-log" data-id="${esc(record.id)}">下载日志</a></td><td><div class="feedback-description" title="${esc(record.remark || '')}">${esc(record.remark) || '—'}</div></td><td>${feedbackTime(record.updated)}</td><td><button class="link" data-act="feedback-remark" data-id="${esc(record.id)}">备注</button></td></tr>`;
}

function feedbackTrace(record, observationOnly) {
  const fields = [['反馈 ID', record.id], ['用户', record.user], ['智能体', record.agent], ['模型名称 / 版本', `${record.model} / ${record.modelVersion}`], ['会话 ID', record.session], ['消息 ID', record.message], ['Langfuse Trace ID', record.trace], ['Observation ID', record.observation], ['生成时间', feedbackTime(record.created - 3000)]];
  modal(`<h2>${observationOnly ? '模型生成记录' : '完整调用链路'}</h2><p class="muted">演示记录 · ${esc(record.id)}</p>${fields.map(([label, value]) => `<div class="summaryrow"><span>${label}</span><span class="feedback-detail-value">${esc(value)}</span></div>`).join('')}
    ${observationOnly ? '<h3>生成结果</h3><p class="muted">状态：生成完成 · 耗时：2.4 秒</p>' : '<ol class="feedback-trace-steps"><li>接收用户消息 <span>0 ms</span></li><li>智能体理解问题、检索上下文 <span>320 ms</span></li><li>调用模型生成回复 <span>2,400 ms</span></li><li>返回回复，关联消息与生成记录 <span>2,760 ms</span></li></ol>'}
    <div class="modalactions"><button class="btn" data-act="feedback-log" data-id="${esc(record.id)}">下载日志</button><button class="btn primary" data-act="close">关闭</button></div>`);
}

function feedbackLog(record) {
  return ['# MoonClaw 用户反馈演示日志', `feedback_id=${record.id}`, `user_id=${record.user}`, `agent=${record.agent}`, `model=${record.model}`, `model_version=${record.modelVersion}`, `session_id=${record.session}`, `message_id=${record.message}`, `trace_id=${record.trace}`, `langfuse_trace_link=${feedbackTraceUrl(record)}`, `observation_id=${record.observation}`, `feedback_type=${record.type}`, `reasons=${record.reasons.join(',')}`, `description=${record.description}`, `status=${record.status}`, `source=${record.source}`, `client_version=${record.clientVersion}`, `created_at=${feedbackTime(record.created)}`, `updated_at=${feedbackTime(record.updated)}`].join('\n') + '\n';
}

function downloadFeedbackLog(record) {
  const url = URL.createObjectURL(new Blob([feedbackLog(record)], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${record.id}.log`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('日志已下载');
}

function applyFeedbackRemark(record, item) {
  record.remark = item.remark;
  if (item.updated_at) record.updated = Math.max(record.updated, Date.parse(item.updated_at));
}

function editFeedbackRemark(record) {
  modal(`<h2>跟进备注</h2><p class="muted">反馈 ID：${esc(record.id)}</p><form id="feedback-remark-form">
    <label class="feedback-remark-label" for="feedback-remark">备注内容</label>
    <textarea class="input feedback-remark-input" id="feedback-remark" name="remark" aria-label="跟进备注" maxlength="2000" rows="6" placeholder="填写跟进备注">${esc(record.remark)}</textarea>
    <div class="modalactions"><button class="btn" type="button" data-act="close">取消</button><button class="btn primary" type="submit">保存</button></div></form>`);
  const form = $('#feedback-remark-form');
  form.onsubmit = event => {
    event.preventDefault();
    const item = window.operationFeedbackRemarks.update(record.id, form.elements.namedItem('remark').value);
    applyFeedbackRemark(record, item);
    closeOverlay();
    render();
    toast('备注已保存');
  };
  $('#feedback-remark').focus();
}

function bindFeedback() {
  feedbackTableResizeObserver?.disconnect();
  feedbackTableResizeObserver = undefined;
  const form = $('#feedback-filters');
  if (!form) return;
  const tablewrap = $('.feedback-tablewrap');
  const updateEdges = () => {
    tablewrap.classList.toggle('has-hidden-left', tablewrap.scrollLeft > 1);
    tablewrap.classList.toggle('has-hidden-right', tablewrap.scrollWidth - tablewrap.clientWidth - tablewrap.scrollLeft > 1);
  };
  tablewrap.onscroll = updateEdges;
  feedbackTableResizeObserver = new ResizeObserver(updateEdges);
  feedbackTableResizeObserver.observe(tablewrap);
  feedbackTableResizeObserver.observe(tablewrap.querySelector('table'));
  updateEdges();
  form.onsubmit = event => {
    event.preventDefault();
    const filters = Object.fromEntries(new FormData(form));
    if (!filters.start || !filters.end || filters.start > filters.end) {
      toast('请选择有效的起止日期，开始日期不能晚于结束日期');
      form.querySelector('[data-hero-date-range] button')?.focus();
      return;
    }
    feedbackFilters = filters;
    feedbackPage = 1;
    render();
  };
  $('#feedback-page-size').onchange = event => { feedbackPageSize = Number(event.target.value); feedbackPage = 1; render(); };
  $('#feedback-jump').onchange = event => { feedbackPage = Math.max(1, Math.min(Number(event.target.max), Math.floor(Number(event.target.value)) || 1)); render(); };
}

function feedbackAct(action, element) {
  switch (action) {
    case 'operation-menu': operationExpanded = !operationExpanded; render(); return true;
    case 'system-menu': systemExpanded = !systemExpanded; render(); return true;
    case 'feedback': go(() => { view = 'feedback'; operationExpanded = true; render(); }); return true;
    case 'feedback-reset': feedbackFilters = defaultFeedbackFilters(); feedbackPage = 1; render(); return true;
    case 'feedback-refresh': render(); toast('已刷新用户反馈'); return true;
    case 'feedback-export': exportFeedback(); return true;
    case 'feedback-prev': feedbackPage = Math.max(1, feedbackPage - 1); render(); return true;
    case 'feedback-next': feedbackPage = Math.min(Number(element.dataset.pages), feedbackPage + 1); render(); return true;
    case 'feedback-trace': case 'feedback-observation': case 'feedback-log': case 'feedback-remark': {
      const record = feedbackRecords().find(item => item.id === element.dataset.id);
      if (!record) { toast('反馈记录不存在，请刷新后重试'); return true; }
      if (action === 'feedback-remark') { editFeedbackRemark(record); return true; }
      if (action === 'feedback-log') downloadFeedbackLog(record);
      else feedbackTrace(record, action === 'feedback-observation');
      return true;
    }
    default: return false;
  }
}

window.operationUserFeedback = { listing: feedbackListing, bind: bindFeedback, act: feedbackAct };
