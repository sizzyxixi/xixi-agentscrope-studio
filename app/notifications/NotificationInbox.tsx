'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { applyNotificationRelease, type NotificationRelease, latestNotifications, NOTIFICATION_EVENT, NOTIFICATION_KEY, notificationText, readNotificationState, registerNotificationUser, safeNotificationPath, sanitizeNotificationBody, writeNotificationState, type NotificationArticle, type NotificationState, type NotificationUser } from './notification-store';
import s from './notification-inbox.module.css';
import notificationRelease from '../../public/notifications/release.json';
function Bell() { return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>; }
const formatDate = (time: number) => new Date(time).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
export function NotificationInbox({ userId, userName, audience = 'free', joinedAt }: { userId: string; userName: string; audience?: NotificationUser['type']; joinedAt?: number }) {
  const [state, setState] = useState<NotificationState>({ users: [], articles: [] });
  const [open, setOpen] = useState(false), [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [detail, setDetail] = useState<NotificationArticle | null>(null);
  const [error, setError] = useState('');
  const trigger = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (!active) return; try { const previous = readNotificationState(); const released = applyNotificationRelease(previous, notificationRelease as NotificationRelease); if (released !== previous) writeNotificationState(released); setState(registerNotificationUser({ id: userId, name: userName, type: audience, created: joinedAt })); } catch { setState(readNotificationState()); setError('浏览器未允许保存通知状态'); } });
    const refresh = () => setState(readNotificationState());
    const storage = (event: StorageEvent) => { if (event.key === NOTIFICATION_KEY || event.key === null) refresh(); };
    window.addEventListener('storage', storage); window.addEventListener(NOTIFICATION_EVENT, refresh);
    return () => { active = false; window.removeEventListener('storage', storage); window.removeEventListener(NOTIFICATION_EVENT, refresh); };
  }, [userId, userName, audience, joinedAt]);
  const close = useCallback(() => { setOpen(false); setDetail(null); trigger.current?.focus(); }, []);
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    panel.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.stopPropagation(); if (detail) setDetail(null); else close(); }
      if (event.key === 'Tab') {
        const targets = Array.from(panel.current?.querySelectorAll<HTMLElement>('button,a[href],[tabindex="0"]') || []);
        const first = targets[0], last = targets.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener('keydown', keyboard, true);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', keyboard, true); };
  }, [open, detail, close]);
  const messages = latestNotifications(state, userId), unread = messages.filter(article => !article.receipts[userId].read).length;
  const shown = filter === 'unread' ? messages.filter(article => !article.receipts[userId].read) : messages;
  const markRead = (ids: string[]) => {
    const next = readNotificationState(); for (const article of next.articles) if (ids.includes(article.id) && article.receipts[userId]) article.receipts[userId].read = true;
    try { writeNotificationState(next); setState(next); } catch { setError('已读状态保存失败，请检查浏览器存储空间'); }
  };
  function openArticle(article: NotificationArticle) { markRead([article.id]); const path = safeNotificationPath(article.path); if (path) { window.location.assign(path); } else setDetail(article); }
  return <><button ref={trigger} type="button" className={s.trigger} aria-label={`通知${unread ? `，${unread} 条未读` : ''}`} title="通知" aria-haspopup="dialog" aria-expanded={open} onClick={() => { setOpen(true); setDetail(null); }}><Bell/>{unread > 0 && <span className={s.badge}>{unread}</span>}</button>{open && createPortal(<div className={s.layer}><div className={s.backdrop} onClick={close}/><div ref={panel} role="dialog" aria-modal="true" aria-label={detail ? '站内信详情' : '通知看板'} className={detail ? s.detail : s.panel}>{detail ? <><header className={s.detailHeader}><h2>{detail.title}</h2><button type="button" className={s.close} aria-label="关闭通知" onClick={close}>×</button></header><div className={s.detailContent}><div className={s.body} dangerouslySetInnerHTML={{ __html: sanitizeNotificationBody(detail.body) }}/>{detail.cover && <img src={detail.cover} alt="通知封面"/>}<time className={s.detailTime}>{formatDate(detail.published)}</time></div><footer className={s.detailFooter}><button type="button" onClick={() => setDetail(null)}>我知道了</button></footer></> : <><header className={s.header}><div><h2>通知</h2><button type="button" className={s.close} aria-label="关闭通知" onClick={close}>×</button></div><nav><div className={s.tabs}><button type="button" aria-pressed={filter === 'all'} className={filter === 'all' ? s.active : ''} onClick={() => setFilter('all')}>全部</button><button type="button" aria-pressed={filter === 'unread'} className={filter === 'unread' ? s.active : ''} onClick={() => setFilter('unread')}>未读{unread > 0 && <span>{unread}</span>}</button></div><button type="button" className={s.readAll} disabled={!unread} onClick={() => markRead(messages.map(article => article.id))}>全部已读</button></nav></header><div className={s.list}>{shown.map(article => <button type="button" className={`${s.notice} ${article.receipts[userId].read ? '' : s.unread}`} key={article.id} onClick={() => openArticle(article)}><h3>{article.title}</h3><p>{article.summary || notificationText(article.body)}</p>{article.cover && <img src={article.cover} alt="通知封面"/>}<div><time>{formatDate(article.published)}</time></div></button>)}{!shown.length && <div className={s.empty}><Bell/><h3>{filter === 'unread' ? '暂无未读通知' : '暂无通知'}</h3><p>新的消息会在这里通知你</p></div>}</div><footer>仅展示最近 30 条通知</footer></>}{error && <p className={s.error} role="status">{error}</p>}</div></div>, document.body)}</>;
}
