export const NOTIFICATION_KEY = 'moonclaw-notifications-v2';
export const NOTIFICATION_EVENT = 'moonclaw-notifications-change';
export type NotificationAudience = 'all' | 'free' | 'admin' | 'paid';
export type NotificationUser = { id: string; name: string; type: Exclude<NotificationAudience, 'all'>; created: number };
export type NotificationArticle = { id: string; title: string; summary?: string; body: string; cover: string; path: string; channels: string[]; audiences: NotificationAudience[]; policy: 'snapshot' | 'ongoing'; deadline?: number | null; status: 'draft' | 'published' | 'offline'; published: number; updated: number; receipts: Record<string, { delivered: number; read: boolean }> };
export type NotificationState = { users: NotificationUser[]; articles: NotificationArticle[]; current?: string; releaseVersion?: string };
export function matchesAudience(article: NotificationArticle, user: NotificationUser) { return article.audiences.includes('all') || article.audiences.includes(user.type); }
export function reconcileNotifications(state: NotificationState) {
  for (const article of state.articles) {
    if (article.status !== 'published' || !article.channels.includes('inbox')) continue;
    for (const user of state.users) {
      if (!article.receipts[user.id] && matchesAudience(article, user) && (article.policy === 'snapshot' ? user.created <= article.published : (article.deadline == null || user.created <= article.deadline))) {
        article.receipts[user.id] = { delivered: Math.max(article.published, user.created), read: false };
      }
    }
  }
  return state;
}
export function latestNotifications(state: NotificationState, userId: string) {
  return state.articles.filter(article => article.status !== 'draft' && article.channels.includes('inbox') && article.receipts[userId]).sort((a, b) => b.published - a.published || b.id.localeCompare(a.id)).slice(0, 30);
}
export function readNotificationState(): NotificationState {
  try { const state = JSON.parse(localStorage.getItem(NOTIFICATION_KEY) || 'null'); if (Array.isArray(state?.articles) && Array.isArray(state?.users)) return state; } catch { /* Start with browser-local demo content if storage is unavailable. */ }
  const time = Date.now();
  return { users: [], articles: [{ id: 'moonclaw-inbox-welcome', title: '欢迎使用 MoonClaw 站内信', summary: '产品消息和使用提醒将在这里通知你', body: '<p>欢迎使用 MoonClaw！产品更新、活动消息和使用提醒会在这里通知你。</p><p>点击通知查看详情，阅读后会自动标记为已读。</p>', cover: '', path: '', channels: ['inbox'], audiences: ['all'], policy: 'ongoing', deadline: null, status: 'published', published: time, updated: time, receipts: {} }] };
}
export function writeNotificationState(state: NotificationState) { localStorage.setItem(NOTIFICATION_KEY, JSON.stringify(state)); window.dispatchEvent(new Event(NOTIFICATION_EVENT)); }
export function registerNotificationUser(identity: Omit<NotificationUser, 'created'> & { created?: number }) {
  const state = readNotificationState();
  const previous = state.users.find(user => user.id === identity.id);
  if (!previous) state.users.push({ ...identity, created: identity.created ?? Date.now() });
  else { previous.name = identity.name; /* The demo snapshots audience membership at first entry. */ }
  reconcileNotifications(state); writeNotificationState(state); return state;
}
export function safeNotificationPath(path: string) {
  if (/^\/(?!\/)/.test(path) && !/[\\\u0000-\u0020]/.test(path)) return path;
  try { const url = new URL(path); if (['https:', 'http:'].includes(url.protocol)) return url.href; } catch { /* Unsupported paths open the detail instead. */ }
  return '';
}
export function sanitizeNotificationBody(html: string) {
  const template = document.createElement('template'); template.innerHTML = html;
  const tags = new Set(['H1','H2','H3','B','STRONG','I','EM','U','P','DIV','BR','UL','OL','LI','BLOCKQUOTE']);
  function visit(node: Pick<ParentNode, 'children'>) { for (const child of Array.from(node.children)) { if (['SCRIPT','STYLE','IFRAME','OBJECT','SVG','MATH'].includes(child.tagName)) { child.remove(); continue; } visit(child); if (!tags.has(child.tagName)) child.replaceWith(...child.childNodes); else for (const attribute of Array.from(child.attributes)) child.removeAttribute(attribute.name); } }
  visit(template.content); return template.innerHTML;
}
export function notificationText(html: string) { const template = document.createElement('div'); template.innerHTML = sanitizeNotificationBody(html); return template.textContent || ''; }

export type NotificationRelease = { version: string; articles: NotificationArticle[] };
export function applyNotificationRelease(state: NotificationState, release: NotificationRelease) {
  if (state.releaseVersion === release.version) return state;
  const articles = [...state.articles];
  for (const source of release.articles) {
    const index = articles.findIndex(article => article.id === source.id);
    if (index < 0) articles.push({ ...source, receipts: {} });
    else articles[index] = { ...articles[index], ...source, receipts: articles[index].receipts };
  }
  return { ...state, articles, releaseVersion: release.version };
}
