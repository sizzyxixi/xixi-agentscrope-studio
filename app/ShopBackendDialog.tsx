"use client";
import { useEffect, useState } from "react";
import { FormDialog, FormDialogFooter, formDialogClasses as f } from "@/components/hero-ui/form-dialog";
import { consoleApi } from "@/lib/console-api";
import { claimShopsFromResources, type ShopResource } from "./product-claim";
import { mockShops } from "./store-demo/TargetShopPicker";
import { mockComposerShops } from "./composer-mock-shops";
import s from "./conversation-workspace.module.css";

const backends: Record<string, string> = {
  amazon: "https://sellercentral.amazon.com/",
  lazada: "https://sellercenter.lazada.sg/",
  temu: "https://seller.kuajingmaihuo.com/",
  shopee: "https://seller.shopee.com/",
  tiktok: "https://seller-us.tiktok.com/",
  "1688": "https://work.1688.com/",
};
export function shopBackendUrl(platform: string) {
  const normalized = platform.toLowerCase().replace(/[\s_-]/g, "");
  return Object.entries(backends).find(([key]) => normalized.includes(key))?.[1];
}
type Shop = { id: string; name: string; platform: string };

export function ShopBackendDialog({ token, agentId, agentName, allowMocks, onClose }: {
  token: string; agentId: string; agentName: string; allowMocks: boolean; onClose: () => void;
}) {
  const [shops, setShops] = useState<Shop[]>([]);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const examples = allowMocks ? agentId === "main"
      ? mockComposerShops.filter(shop => shop.authorized)
      : mockShops(agentId, agentName).filter(shop => shop.authorized).map(shop => ({ ...shop, platform: agentId })) : [];
    void (token ? consoleApi<{ resources: ShopResource[] }>(token, "resources?kind=shop", "GET", undefined, controller.signal)
      .then(result => claimShopsFromResources(result.resources)) : Promise.resolve([]))
      .then(real => { if (!controller.signal.aborted) { setShops([...real, ...examples]); setError(""); } })
      .catch(cause => { if (!controller.signal.aborted) { setShops(examples); setError(cause.message); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token, agentId, agentName, allowMocks, revision]);
  const url = shopBackendUrl(shops.find(shop => shop.id === selected)?.platform ?? "");
  return <FormDialog title="选择店铺后台" onClose={onClose}>
    <div className={s.shareBody}>
      <p>选择已授权店铺，平台后台将在新标签页打开。</p>
      {loading ? <p role="status">正在读取店铺…</p> : <label>店铺<select value={selected} onChange={event => setSelected(event.target.value)}>
        <option value="">选择店铺</option>{shops.map(shop => <option key={shop.id} value={shop.id}>{shop.name} · {shop.platform}</option>)}
      </select></label>}
      {!loading && !shops.length && !error && <p>暂无已授权店铺，请先连接店铺。</p>}
      {selected && !url && <p>此平台暂未配置后台入口，请直接使用平台的商家中心。</p>}
      {error && <p className={s.error} role="alert">{error}<button className="textButton" onClick={() => { setLoading(true); setRevision(n => n + 1); }}>重试</button></p>}
    </div>
    <FormDialogFooter><button className={f.secondaryButton} onClick={onClose}>取消</button><button className={f.primaryButton} disabled={!url || loading} onClick={() => { if (url) { window.open(url, "_blank", "noopener,noreferrer"); onClose(); } }}>打开店铺后台</button></FormDialogFooter>
  </FormDialog>;
}
