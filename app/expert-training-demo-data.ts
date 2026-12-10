/** 专家训练会话 Demo 剧本：构建 → 喂规则 → 沉淀知识库 → 刊登纠偏 → MCP → 定时任务 */

export type KnowledgeFileAttachment = {
  type: "knowledgeFile";
  id: string;
  name: string;
  summary: string;
  preview: string;
};

export type ConfirmWriteAttachment = {
  type: "confirmWrite";
  id: string;
  targetFile: string;
  ruleTitle: string;
  ruleBody: string;
};

export type ConnectorAttachment = {
  type: "connector";
  id: string;
  name: string;
  purpose: string;
  status: "pending_auth" | "bound";
};

export type ScheduleDraftAttachment = {
  type: "scheduleDraft";
  id: string;
  name: string;
  content: string;
  agentName: string;
  frequency: string;
  time: string;
  timezone: string;
  nextRunLabel: string;
  resources: string[];
};

export type DemoAttachment =
  | KnowledgeFileAttachment
  | ConfirmWriteAttachment
  | ConnectorAttachment
  | ScheduleDraftAttachment;

export type DemoMessage = {
  role: "user" | "assistant";
  text: string;
  attachments?: DemoAttachment[];
};

export type DemoStep = {
  /** 推进到本步时新增的消息（可多条） */
  messages: DemoMessage[];
  /** 底部进度说明 */
  label: string;
};

export const expertTrainingDemoSessionId = "expert-training-demo-tiktok-beauty";

/** 侧边栏「任务」下列出的固定演示会话（本地注入，不落后端） */
export const expertTrainingDemoSessionSeed = {
  id: expertTrainingDemoSessionId,
  title: "美妆 TikTok 刊登 · 训练演示",
  agentId: "expert-tiktok-beauty-demo",
  agentName: "美妆 TikTok 刊登专家",
  agentAvatar: "✦",
  createdAt: "2026-12-08T11:00:00.000Z",
  seedMessage: "帮我创建一个自定义智能体：美妆 TikTok 刊登专家。主要负责美妆品类在 TikTok 店铺的商品刊登与资料规范。",
} as const;

export const expertTrainingDemoMeta = {
  title: "美妆 TikTok 刊登 · 训练演示",
  subtitle: "美妆 TikTok 刊登专家",
  intro: "这是一次完整的训练对话：从创建智能体、沉淀刊登规则，到纠偏写入、连接投放能力与定时任务。可在底部继续发消息；右侧智能体面板会跟着对话里的知识、连接器与定时任务联动。",
  expertName: "美妆 TikTok 刊登专家",
};

/** 初始知识库文件（落入知识库后出现；删除仅影响本 Demo 状态） */
export const initialKnowledgeFile: KnowledgeFileAttachment = {
  type: "knowledgeFile",
  id: "kb-tiktok-beauty-listing",
  name: "美妆-TikTok刊登规则.md",
  summary:
    "美妆品类刊登至 TikTok 店铺的默认规则：定价公式、文案风格、包邮策略、品牌定义与适用范围。",
  preview: `# 美妆 · TikTok 刊登规则

## 适用范围
- 品类：美妆（护肤 / 彩妆 / 个护相关）
- 渠道：TikTok Shop 店铺刊登

## 定价公式
售价（店铺币）= 成本 × 2.8 + 平台预估佣金与物流加成；低于竞品中位价时保留 15% 毛利底线。

## 文案风格
短句、卖点前置；禁用绝对化功效承诺；成分与功效表述需可核对来源。

## 是否包邮
默认包邮（美国站标准件）；超大件或高价值套装单独标注运费。

## 品牌定义
品牌对外统一为「LunaBloom」；标题与卖点中不得出现未授权商标。
`,
};

export const ingredientRulePatch = {
  targetFile: "美妆-TikTok刊登规则.md",
  ruleTitle: "成分填写须查询后回填",
  ruleBody:
    "填写成分字段时，必须先到「成分信息库 / INCI 查询」核对成分名称与安全信息，再回填到刊登草稿；禁止凭记忆或臆造成分内容。",
};

export const demoConnector: ConnectorAttachment = {
  type: "connector",
  id: "mcp-tiktok-for-business",
  name: "TikTok for Business",
  purpose: "广告账户、系列与投放管理（投流）",
  status: "bound",
};

export const demoSchedule: ScheduleDraftAttachment = {
  type: "scheduleDraft",
  id: "sched-beauty-prelist",
  name: "美妆新品预刊登巡检",
  content:
    "每日检查美妆新品候选池：按《美妆-TikTok刊登规则.md》生成预刊登草稿；若已连接 TikTok for Business，同步巡检昨日投流异常并写入运行记录。",
  agentName: "美妆 TikTok 刊登专家",
  frequency: "每天",
  time: "09:00",
  timezone: "Asia/Shanghai",
  nextRunLabel: "明天 09:00 · Asia/Shanghai",
  resources: ["美妆-TikTok刊登规则.md", "TikTok for Business"],
};

/**
 * 完整训练剧本（一次展示全部对话）。
 * 业务顺序：创建智能体 → 喂规则 → 落入知识库 → 刊登 → 纠偏确认写入 → MCP → 定时任务。
 */
export const expertTrainingSteps: DemoStep[] = [
  {
    label: "创建智能体",
    messages: [
      {
        role: "user",
        text: "帮我创建一个自定义智能体：美妆 TikTok 刊登专家。主要负责美妆品类在 TikTok 店铺的商品刊登与资料规范。",
      },
      {
        role: "assistant",
        text: `已为你创建并就绪自定义智能体 **美妆 TikTok 刊登专家**。

### 角色简述
- 聚焦美妆品类在 **TikTok Shop** 的刊登与资料整理
- 按你沉淀的规则填写标题、卖点、定价、物流与品牌相关字段
- 后续可把规则写入知识库、绑定投放连接器，并配置定时巡检

接下来可以直接把刊登必要规则告诉我。`,
      },
    ],
  },
  {
    label: "喂入刊登规则",
    messages: [
      {
        role: "user",
        text: `美妆刊登到 TikTok 店铺时，请按下面规则执行：

1. **定价公式**：售价 = 成本 × 2.8 + 平台预估佣金与物流加成；若低于竞品中位价，仍须保留至少 15% 毛利。
2. **文案风格**：短句、卖点前置；不做绝对化功效承诺；成分相关表述要可核对。
3. **是否包邮**：美国站标准件默认包邮；超大件 / 高价值套装单独标运费。
4. **品牌定义**：对外品牌统一为「LunaBloom」，标题与卖点不得出现未授权商标。`,
      },
      {
        role: "assistant",
        text: `已记住这组美妆 · TikTok 刊登规则，摘要如下：

| 项 | 约定 |
| --- | --- |
| 定价 | 成本 × 2.8 + 佣金/物流加成，毛利底线 15% |
| 文案 | 短句卖点前置，禁用绝对化功效 |
| 包邮 | 标准件默认包邮，大件另标 |
| 品牌 | LunaBloom，禁未授权商标 |

需要的话，我可以把它们写入知识库，之后凡是 **美妆品类刊登到 TikTok 店铺** 都默认按此执行。`,
      },
    ],
  },
  {
    label: "落入知识库",
    messages: [
      {
        role: "user",
        text: "将这些刊登规则落入知识库。后续每次涉及到美妆品类刊登到 TikTok 店铺，都按这个规则走。",
      },
      {
        role: "assistant",
        text: `已配置完成。

### 已生效范围
- 品类：美妆
- 渠道：TikTok 店铺刊登
- 默认引用：\`美妆-TikTok刊登规则.md\`

### 规则要点
- 定价公式与 15% 毛利底线
- 短句卖点文案、禁用绝对化功效
- 标准件默认包邮
- 品牌统一为 LunaBloom

知识库文件已生成，可在下方卡片中 **查看** 或 **删除**（删除仅影响本演示状态）。`,
        attachments: [initialKnowledgeFile],
      },
    ],
  },
  {
    label: "演示刊登",
    messages: [
      {
        role: "user",
        text: "按规则帮我预刊登这款：LunaBloom 烟酰胺精华 30ml，成本 8 美元，主卖点是提亮与改善暗沉，目标美国站。",
      },
      {
        role: "assistant",
        text: `已按 **美妆-TikTok刊登规则.md** 起草预刊登草稿（演示）：

### 草稿摘要
- **标题**：LunaBloom Niacinamide Serum 30ml · Brightening Daily Care
- **定价**：成本 8 × 2.8 ≈ 22.4，加佣金/物流加成后建议售价 **\$28.90**（保留毛利底线）
- **包邮**：美国站标准件 · 默认包邮
- **品牌**：LunaBloom
- **卖点**：短句前置提亮 / 改善暗沉；未使用绝对化功效表述
- **成分**：草稿中已填入常见烟酰胺相关成分示意（待你确认）

如果你对某一字段有纠偏要求，直接说即可，我会改正并询问是否写回知识库。`,
      },
    ],
  },
  {
    label: "过程纠偏",
    messages: [
      {
        role: "user",
        text: "这里做得不对。遇到成分填写时，应到「成分信息库 / INCI 查询」查询成分信息，再回填，不要自己臆想。",
      },
      {
        role: "assistant",
        text: `已按你的要求改正：成分字段改为 **先查询「成分信息库 / INCI 查询」，核对后再回填**；当前草稿中的臆造成分已清空，等待真实查询结果。

是否把这条规则写入 \`美妆-TikTok刊登规则.md\`？写入后，后续美妆 · TikTok 刊登都会强制走「查询后回填」。`,
        attachments: [
          {
            type: "confirmWrite",
            id: "confirm-ingredient-rule",
            targetFile: ingredientRulePatch.targetFile,
            ruleTitle: ingredientRulePatch.ruleTitle,
            ruleBody: ingredientRulePatch.ruleBody,
          },
        ],
      },
    ],
  },
  {
    label: "确认写入规则",
    messages: [
      {
        role: "user",
        text: "好的",
      },
      {
        role: "assistant",
        text: `已写入 \`美妆-TikTok刊登规则.md\`。

新增条款：
> 填写成分字段时，必须先到「成分信息库 / INCI 查询」核对成分名称与安全信息，再回填到刊登草稿；禁止凭记忆或臆造成分内容。

知识库文件摘要已更新，可再次点击文件卡 **查看**。

若这条补充需要进入企业共享知识，确认后会进入待审；Owner 或管理员任一人审过即可。`,
        attachments: [
          {
            ...initialKnowledgeFile,
            summary:
              "美妆 · TikTok 刊登默认规则，并已追加：成分须经「成分信息库 / INCI 查询」核对后回填，禁止臆造。",
            preview: `${initialKnowledgeFile.preview}
## 成分填写
填写成分字段时，必须先到「成分信息库 / INCI 查询」核对成分名称与安全信息，再回填到刊登草稿；禁止凭记忆或臆造成分内容。
`,
          },
        ],
      },
    ],
  },
  {
    label: "连接 MCP",
    messages: [
      {
        role: "user",
        text: "帮我连接 TikTok for Business 的 MCP，用来做广告投流。",
      },
      {
        role: "assistant",
        text: `已为 **美妆 TikTok 刊登专家** 发起绑定 **TikTok for Business** 连接器（演示态）。

- 用途：广告账户、系列与投放管理
- 当前状态：连接器已绑定到智能体，**仍需在账号侧完成授权** 后才能真实拉数与改投放
- 授权完成后，即可在对话里直接说「创建系列 / 调预算 / 看报表」

下方为连接器状态条。`,
        attachments: [demoConnector],
      },
    ],
  },
  {
    label: "创建定时任务",
    messages: [
      {
        role: "user",
        text: "帮我建一个定时任务：每天上午 9 点（上海时区）检查美妆新品，按刊登规则生成预刊登草稿；如果 TikTok for Business 已授权，顺带巡检昨日投流异常。",
      },
      {
        role: "assistant",
        text: `已根据你的描述生成定时任务确认卡。请核对名称、执行规则与首次执行时间，确认后创建。`,
        attachments: [demoSchedule],
      },
    ],
  },
];

/** 展平后的完整消息列表（一键展开用） */
export function flattenDemoMessages(steps: DemoStep[] = expertTrainingSteps): DemoMessage[] {
  return steps.flatMap((step) => step.messages);
}
