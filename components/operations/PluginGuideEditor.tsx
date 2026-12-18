import { useState } from "react";
import { GripVertical, Plus, Trash2 } from "lucide-react";
import type { PluginGuide, PluginRuleIssues } from "../../app/plugin-capabilities";

export function PluginGuideEditor({ guides, onChange, errors = {} }: { guides: PluginGuide[]; onChange: (guides: PluginGuide[]) => void; errors?: PluginRuleIssues }) {
  const [announcement, setAnnouncement] = useState("");
  const patch = (id: string, value: Partial<PluginGuide>) => onChange(guides.map(guide => guide.id === id ? { ...guide, ...value } : guide));
  const move = (from: number, to: number) => {
    if (from < 0 || to < 0 || to >= guides.length || from === to) return;
    const next = [...guides], [item] = next.splice(from, 1); next.splice(to, 0, item); onChange(next); setAnnouncement(`${item.name || "功能"}已移至第 ${to + 1} 位`);
  };
  return <section className="plugin-guides-editor" aria-label="快捷功能配置">
    <div className="plugin-section-title"><h3>快捷功能</h3></div>
    <p className="plugin-field-hint">首页最多展示 3 项，同屏不重复。使用成对反引号标记变量，如 <code>{"`商品名称`"}</code>，带入聊天框后高亮显示。</p>
    {errors.guides && <p className="plugin-field-error" role="alert">{errors.guides}</p>}
    {!!guides.length && <div className="plugin-guide-head"><span>排序</span><span>功能名称<i aria-hidden="true">*</i></span><span>提示词<i aria-hidden="true">*</i></span><span>展示位置<i aria-hidden="true">*</i></span><span>操作</span></div>}
    {!guides.length && <div className="plugin-guides-empty">尚未添加快捷功能，添加后可在右侧预览。</div>}
    {guides.map((guide, index) => {
      const nameKey = `guides.${guide.id}.name`, promptKey = `guides.${guide.id}.prompt`, placementKey = `guides.${guide.id}.placement`;
      return <div className="plugin-guide-row" key={guide.id} onDragOver={event => { if (event.dataTransfer.types.includes("application/x-plugin-guide")) event.preventDefault(); }} onDrop={event => { event.preventDefault(); const from = guides.findIndex(item => item.id === event.dataTransfer.getData("application/x-plugin-guide")); move(from, index); }}>
        <button type="button" className="plugin-guide-drag" draggable aria-label={`拖动排序 ${guide.name || `功能 ${index + 1}`}`} title="拖动排序" onDragStart={event => { event.dataTransfer.setData("application/x-plugin-guide", guide.id); event.dataTransfer.effectAllowed = "move"; }}><GripVertical size={15} /><small>{index + 1}</small></button>
        <div className="plugin-guide-name"><input className="input" maxLength={24} aria-label={`功能名称 ${index + 1}`} placeholder="请输入功能名称" value={guide.name} data-plugin-field={nameKey} aria-invalid={!!errors[nameKey]} aria-describedby={errors[nameKey] ? nameKey : undefined} onChange={event => patch(guide.id, { name: event.target.value })} />{errors[nameKey] && <p id={nameKey} className="plugin-field-error" role="alert">{errors[nameKey]}</p>}</div>
        <div className="plugin-guide-prompt"><div className="plugin-guide-counted"><textarea className="input" rows={1} wrap="off" maxLength={2000} aria-label={`提示词 ${index + 1}`} placeholder={'例如：帮我分析 `商品名称` 在 `目标市场` 的销售机会'} value={guide.prompt} data-plugin-field={promptKey} aria-invalid={!!errors[promptKey]} aria-describedby={errors[promptKey] ? promptKey : undefined} onChange={event => patch(guide.id, { prompt: event.target.value })} /><span className="plugin-guide-count" aria-hidden="true">{guide.prompt.length} / 2000</span></div>{errors[promptKey] && <p id={promptKey} className="plugin-field-error" role="alert">{errors[promptKey]}</p>}</div>
        <div className="plugin-guide-placement" data-plugin-field={placementKey} tabIndex={-1}>{([['home', '首页推荐'], ['toolbar', '聊天快捷']] as const).map(([position, label]) => <label key={position}><input type="checkbox" aria-label={`${guide.name || `功能 ${index + 1}`} ${label}`} disabled={guide.placement === position} checked={!guide.placement || guide.placement === "both" || guide.placement === position} onChange={event => {
          const other = position === "home" ? "toolbar" : "home";
          const otherEnabled = !guide.placement || guide.placement === "both" || guide.placement === other;
          patch(guide.id, { placement: event.target.checked ? otherEnabled ? "both" : position : other });
        }} />{label}</label>)}{errors[placementKey] && <p className="plugin-field-error" role="alert">{errors[placementKey]}</p>}</div>
        <div className="plugin-guide-actions"><button type="button" className="red" aria-label={`移除 ${guide.name || `功能 ${index + 1}`}`} title="移除" onClick={() => onChange(guides.filter(item => item.id !== guide.id))}><Trash2 size={14} /></button></div>
      </div>;
    })}
    <div role="status" className="plugin-order-status">{announcement}</div>
    <button type="button" className="btn plugin-add-guide" disabled={guides.length >= 20} onClick={() => onChange([...guides, { id: crypto.randomUUID(), name: "", prompt: "", placement: "toolbar" }])}><Plus size={15} />添加快捷功能</button>
  </section>;
}
