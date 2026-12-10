export const mockSkillNames = ["商品资料整理", "商品标题优化", "多语言文案", "竞品分析", "店铺经营分析", "商品图片策划", "经营日报", "知识检索"];
export type ScheduleSummary = { enabled?: boolean; status?: string; config?: { frequency?: string; time?: string; timezone?: string; interval_value?: number; interval_unit?: string; weekdays?: number[]; month_days?: number[]; month_day?: number; month?: number; start_at?: string; next_run?: string; description?: string } };
export function scheduleFrequency(task: ScheduleSummary) {
  const config=task.config||{};
  const time=config.time||'';
  const weekdays=(config.weekdays||[]).map(day=>['周一','周二','周三','周四','周五','周六','周日'][day]).filter(Boolean).join('、');
  if(config.frequency==='interval')return `每 ${config.interval_value||1} ${config.interval_unit==='minute'?'分钟':'小时'}`;
  if(config.frequency==='weekly'||config.frequency==='biweekly')return `${config.frequency==='biweekly'?'每两周':'每周'}${weekdays} ${time}`.trim();
  if(config.frequency==='monthly')return `每月 ${(config.month_days||[config.month_day||1]).join('、')} 日 ${time}`.trim();
  if(config.frequency==='yearly')return `每年 ${config.month||1} 月 ${config.month_day||1} 日 ${time}`.trim();
  if(config.frequency==='once')return `仅一次 ${config.start_at||config.next_run||time}`.trim();
  if(config.frequency==='daily')return `每天 ${time}`.trim();
  return config.description?.split(' · ').slice(0,2).join(' · ')||'按设定时间执行';
}

export function isSchedulePaused(task: ScheduleSummary) { return task.enabled === undefined ? task.status === "paused" : !task.enabled; }
