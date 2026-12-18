export type PluginPromptVariable = { id: string; start: number; end: number };
export type PluginPromptValue = { text: string; variables: PluginPromptVariable[] };

/** Only operational templates use backticks as placeholders; fenced code stays literal. */
export function parsePluginPrompt(template: string): PluginPromptValue {
  let text = "", cursor = 0;
  const variables: PluginPromptVariable[] = [];
  while (cursor < template.length) {
    if (template.startsWith("```", cursor)) {
      const close = template.indexOf("```", cursor + 3);
      const end = close < 0 ? template.length : close + 3;
      text += template.slice(cursor, end); cursor = end; continue;
    }
    if (template[cursor] !== "`") { text += template[cursor++]; continue; }
    const close = template.indexOf("`", cursor + 1);
    if (close < 0) throw new Error("变量格式不完整，请使用成对的反引号包裹变量");
    const name = template.slice(cursor + 1, close).trim();
    if (!name) throw new Error("请输入变量名称");
    if (name.includes("\n")) throw new Error("变量名称不能换行，请使用成对的反引号包裹变量");
    const start = text.length; text += name;
    variables.push({ id: `variable-${cursor}`, start, end: text.length }); cursor = close + 1;
  }
  return { text, variables };
}
export function previewPluginPrompt(template: string): PluginPromptValue {
  try { return parsePluginPrompt(template); } catch { return { text: template, variables: [] }; }
}
/** Keep untouched placeholders aligned; any edit inside a placeholder resolves it. */
export function editPluginPrompt(value: PluginPromptValue, next: string): PluginPromptValue {
  let start = 0;
  while (start < value.text.length && start < next.length && value.text[start] === next[start]) start++;
  let oldEnd = value.text.length, newEnd = next.length;
  while (oldEnd > start && newEnd > start && value.text[oldEnd - 1] === next[newEnd - 1]) { oldEnd--; newEnd--; }
  const delta = next.length - value.text.length;
  const variables = value.variables.flatMap(variable => {
    if (oldEnd <= variable.start) return [{ ...variable, start: variable.start + delta, end: variable.end + delta }];
    if (start >= variable.end) return [variable];
    return [];
  });
  return { text: next, variables };
}
