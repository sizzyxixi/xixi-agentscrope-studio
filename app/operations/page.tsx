import type { Metadata } from 'next';
import OperationsConsole from '@/components/operations/OperationsConsole';
export const metadata: Metadata = { title: 'MoonClaw 运营平台 · 运营管理' };
export default function OperationsPage() {
  return <OperationsConsole />;
}
