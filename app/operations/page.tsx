import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'MoonClaw 运营平台 · 内容管理' };
export default function OperationsPage() {
  return <iframe title="MoonClaw 运营平台" src="/operations-demo/index.html" style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', border: 0, background: '#faf7ff' }} allow="fullscreen"/>;
}
