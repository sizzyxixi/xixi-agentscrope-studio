"use client";

import { useState, type ReactNode } from "react";
import { ArrowUpRight, Check, ChevronRight, Coins, Crown, LayoutDashboard, Settings } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/hero-ui/popover";
import { useToast } from "@/components/OperationFeedback";
import { usePreferences } from "@/components/PreferencesProvider";
import { FormDialog } from "@/components/hero-ui/form-dialog";
import { StudioButton } from "./StudioControls";
import s from "./account-menu.module.css";

// Standard monthly prices and paid allowances follow PackageCenter; no checkout is performed.
const plans = [
  { id: "hobby", name: "免费版", price: "免费", quota: 500, description: "开启你的 AI 跨境之旅", features: ["体验智能体自由对话", "体验内容创作与店铺工具"] },
  { id: "basic", name: "基础版", price: "¥99", quota: 4000, description: "入门卖家首选", features: ["全智能体自由对话", "个人店铺日常管理"] },
  { id: "pro", name: "专业版", price: "¥480", quota: 18000, description: "多店运营首选", features: ["选品与内容批量生成", "多平台店铺协同运营"] },
  { id: "flagship", name: "旗舰版", price: "¥980", quota: 33000, description: "全链路托管首选", features: ["生成到上架全流程自动化", "复杂任务极速响应"] },
  { id: "custom", name: "定制版", price: "按需定制", quota: 100000, description: "为团队配置专属方案", features: ["成员共享企业积分池", "专属折扣与定制服务", "7 × 24 小时专属支持"] },
] as const;
type PlanId = typeof plans[number]["id"];
const number = (value: number) => value.toLocaleString("zh-CN");

export function AccountMenu({ userId, children, onSettings, onOverview }: { userId: string; children: ReactNode; onSettings: () => void; onOverview: () => void }) {
  const { t } = usePreferences();
  const [open, setOpen] = useState(false);
  const [packagesOpen, setPackagesOpen] = useState(false);
  const [planId, setPlanId] = useState<PlanId>("hobby");
  const toast = useToast();
  const storageKey = `moonclaw-account-plan-v1:${userId}`;
  function changeOpen(value: boolean) {
    setOpen(value);
    if (!value) return;
    try {
      const saved = localStorage.getItem(storageKey);
      if (plans.some(plan => plan.id === saved)) setPlanId(saved as PlanId);
    } catch { /* Browser storage is optional. */ }
  }
  const plan = plans.find(item => item.id === planId)!;
  const used = 80;
  const remaining = plan.quota - used;
  function selectPlan(id: PlanId) {
    setPlanId(id);
    try { localStorage.setItem(storageKey, id); } catch { /* Keep the selection for this session. */ }
    toast.success(`已切换至${plans.find(item => item.id === id)!.name}`);
    setPackagesOpen(false);
    setOpen(true);
  }
  return <>
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent side="top" align="start" sideOffset={12} className={s.popup} aria-label="账户菜单">
        <section className={s.membership} aria-label="当前订阅">
          <div className={s.planRow}><span><Crown size={16}/><strong>{t(plan.name)}</strong></span><StudioButton className={s.upgrade} onClick={() => { setOpen(false); setPackagesOpen(true); }}>{planId === "custom" ? "管理套餐" : "升级"}<ArrowUpRight size={13}/></StudioButton></div>
          <div className={s.creditsTitle}><span><Coins size={14}/>剩余积分</span><div className={s.balance}><strong>{number(remaining)}</strong><small>/{number(plan.quota)}</small></div></div>
          <div role="progressbar" aria-label="剩余积分比例" aria-valuenow={remaining} aria-valuemin={0} aria-valuemax={plan.quota} className={s.progress}><span style={{ width: `${remaining / plan.quota * 100}%` }}/></div>
        </section>
        <nav aria-label="账户操作" className={s.actions}>
          <StudioButton onClick={() => { setOpen(false); onOverview(); }}><LayoutDashboard size={17}/><span>{t("工作台概览")}</span><ChevronRight size={14}/></StudioButton>
          <a href="/operation" onClick={() => setOpen(false)}><LayoutDashboard size={17}/><span>运营后台</span><ChevronRight size={14}/></a>
          <StudioButton onClick={() => { setOpen(false); onSettings(); }}><Settings size={17}/><span>设置</span><ChevronRight size={14}/></StudioButton>
        </nav>
      </PopoverContent>
    </Popover>
    {packagesOpen && <FormDialog title="升级套餐" description="按月订阅" onClose={() => { setPackagesOpen(false); setOpen(true); }} wide className={s.packageDialog}>
      <div className={s.packageBody}>
        <div className={s.plans}>{plans.map(item => <article key={item.id} className={`${s.planCard} ${item.id === planId ? s.current : ""}`}>
          <h3>{t(item.name)}</h3><p className={s.description}>{item.description}</p>
          <div className={s.price}>{item.price}<small>{item.id !== "hobby" && item.id !== "custom" ? "/ 月" : ""}</small></div>
          <p className={s.allowance}>{item.id === "custom" ? "积分按需配置" : item.id === "hobby" ? `${number(item.quota)} 积分体验额度` : `每月 ${number(item.quota)} 积分`}</p>
          {item.id === "custom" && item.id !== planId ? <a className={s.selectPlan} href="https://moonclaw.com/PackageCenter" target="_blank" rel="noopener noreferrer" aria-label="联系商务（前往套餐中心）">联系商务<ArrowUpRight size={13}/></a> : <StudioButton disabled={item.id === planId} className={s.selectPlan} aria-label={item.id === planId ? "当前套餐" : `${item.name}，${plans.findIndex(p => p.id === item.id) > plans.findIndex(p => p.id === planId) ? "升级" : "切换"}`} onClick={() => selectPlan(item.id)}>{item.id === planId ? "当前套餐" : plans.findIndex(p => p.id === item.id) > plans.findIndex(p => p.id === planId) ? "升级" : "切换"}</StudioButton>}
          <ul>{item.features.map(feature => <li key={feature}><Check size={14}/>{feature}</li>)}</ul>
        </article>)}</div>
        <p className={s.packageNote}>积分可用于智能体任务、图片与视频生成等能力，实际消耗随任务而变化。</p>
      </div>
    </FormDialog>}
  </>;
}
