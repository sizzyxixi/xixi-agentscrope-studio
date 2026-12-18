import { useRef, useState } from "react";
import { ArrowUp, ArrowUpRight, ChevronDown, Coins, MessageSquarePlus, PanelLeft, Plus, Rocket, X } from "lucide-react";
import { homePluginGuides, toolbarPluginGuides, type PluginRule } from "../../app/plugin-capabilities";
import { previewPluginPrompt, type PluginPromptValue } from "../../app/plugin-prompt";
import { PluginPromptInput } from "../plugin/PluginPromptInput";
import { PluginQuickGuides } from "../plugin/PluginQuickGuides";

export function PluginHomePreview({ rule }: { rule: PluginRule }) {
  const editor = useRef<HTMLTextAreaElement>(null);
  const [selectedId, setSelectedId] = useState("");
  const [input, setInput] = useState<PluginPromptValue>({ text: "", variables: [] });
  const selected = rule.guides.find(guide => guide.id === selectedId);
  const value = selected ? previewPluginPrompt(selected.prompt) : input;
  const choose = (id: string) => { setSelectedId(id); requestAnimationFrame(() => editor.current?.focus()); };
  const reset = () => { setSelectedId(""); setInput({ text: "", variables: [] }); };
  return <aside className="plugin-preview-aside" aria-label="插件首页实时预览">
    <div className="plugin-preview-heading"><strong>插件首页预览</strong><span>实时更新 · 无需保存</span></div>
    <div className="plugin-home-preview">
      <header className="plugin-preview-header">
        <span className="plugin-preview-icon" aria-label="侧边栏"><PanelLeft size={17} /></span>
        <span className="plugin-preview-brand" aria-hidden="true" />
        <strong>MoonClaw</strong>
        <button type="button" className="plugin-preview-icon plugin-preview-new" aria-label="预览新建对话" title="新建对话" onClick={reset}><MessageSquarePlus size={18} /></button>
        <span className="plugin-preview-icon" aria-label="关闭窗口"><X size={18} /></span>
      </header>
      <div className="plugin-preview-body">
        <div className="plugin-preview-mascot" aria-hidden="true" />
        <h2>{rule.title || "首页标题"}</h2>
        <p className="plugin-preview-description">{rule.description || "填写首页副标题后在此显示"}</p>
        <div className="plugin-preview-suggestions">{homePluginGuides(rule.guides).map(guide => <button type="button" key={guide.id} onClick={() => choose(guide.id)}><span>{guide.name || "功能名称"}</span><ArrowUpRight size={15} /></button>)}</div>
      </div>
      <PluginQuickGuides guides={toolbarPluginGuides(rule.guides, true)} onChoose={prompt => { setSelectedId(""); setInput(previewPluginPrompt(prompt)); requestAnimationFrame(() => editor.current?.focus()); }} />
      <div className="plugin-preview-composer">
        <PluginPromptInput inputRef={editor} label="预览聊天输入框" placeholder="可以描述任务或任何问题" value={value} onChange={next => { setSelectedId(""); setInput(next); }} />
        <div className="plugin-preview-tools"><div><Plus size={19} /><span className="plugin-preview-upgrade"><Rocket size={13} />升级</span></div><div><span className="plugin-preview-balance" title="积分余额：420 积分"><Coins size={12} /></span><span>选择模型<ChevronDown size={11} /></span><span className="plugin-preview-send" aria-label="发送按钮"><ArrowUp size={17} /></span></div></div>
      </div>
    </div>
    <p className="plugin-preview-caption">点击功能可预览提示词，带背景色的变量可直接替换。</p>
  </aside>;
}
