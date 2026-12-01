import type { CollectionTask } from './collection-service';
import { inspectLinks, type LinkSource } from './product-import';
import { createLinkImportScenario, linkImportScenarios, type LinkImportScenario } from './product-link-import-demo';

export type LinkImportState = {
  version: 1;
  source: LinkSource;
  inputs: Record<LinkSource, string>;
  scenario: LinkImportScenario | null;
  task: CollectionTask | null;
};

export function initialLinkImportState(): LinkImportState {
  return { version: 1, source: '1688', inputs: { '1688': '', Amazon: '' }, scenario: 'initial', task: null };
}

/** Restore the workspace snapshot, including running progress, without restarting a request. */
export function restoreLinkImportState(value: unknown): LinkImportState {
  if (!value || typeof value !== 'object') return initialLinkImportState();
  const row = value as Partial<LinkImportState>;
  if (row.version !== 1 || !['1688', 'Amazon'].includes(row.source || '') || !row.inputs || typeof row.inputs['1688'] !== 'string' || typeof row.inputs.Amazon !== 'string') return initialLinkImportState();
  if (row.scenario !== null && !linkImportScenarios.some(option => option.id === row.scenario)) return initialLinkImportState();
  const task = row.task;
  if (task !== null && (!task || task.source !== row.source || !task.id || !['running', 'done'].includes(task.phase) || !Array.isArray(task.results) || !task.results.length || task.results.some(result => !result || typeof result.input !== 'string' || !['待采集', '采集中', '成功', '失败'].includes(result.status)))) return initialLinkImportState();
  return structuredClone(row as LinkImportState);
}

export function selectLinkImportScenario(state: LinkImportState, scenario: LinkImportScenario): LinkImportState {
  return { ...state, scenario, task: createLinkImportScenario(scenario, state.source) };
}

export function changeLinkImportSource(state: LinkImportState, source: LinkSource): LinkImportState {
  if (state.task?.phase === 'running') return state;
  const scenario = state.scenario || 'initial';
  return { ...state, source, scenario, task: createLinkImportScenario(scenario, source) };
}

/** Frontend-only progress: input parsing never sends collection requests or creates products. */
export function startLinkImport(state: LinkImportState, input: string, id: string, createdAt: string): LinkImportState {
  if (state.task?.phase === 'running') return state;
  const parsed = inspectLinks(input, state.source);
  if (!parsed.results.length) throw new Error('请先输入商品链接或商品 ID。');
  const first = parsed.results.findIndex(result => result.status === '待采集');
  const task: CollectionTask = { id, source: state.source, createdAt, duplicates: parsed.duplicates, phase: first < 0 ? 'done' : 'running', results: parsed.results.map((result, index) => index === first ? { ...result, status: '采集中', message: '正在采集商品资料' } : result) };
  return { ...state, inputs: { ...state.inputs, [state.source]: input }, scenario: first < 0 ? null : 'running', task };
}

export function cancelLinkImport(state: LinkImportState): LinkImportState {
  return { ...state, scenario: 'initial', task: null };
}

export function openLinkImportRecord(state: LinkImportState, task: CollectionTask): LinkImportState {
  if (state.task?.phase === 'running' || !['1688', 'Amazon'].includes(task.source)) return state;
  return { ...state, source: task.source as LinkSource, scenario: null, task: structuredClone(task) };
}
