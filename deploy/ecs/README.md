# 阿里云 ECS 数据库与应用部署

## 最近一次生产发布（2026-12-10）

- 用户端：<https://xixistudio.shop/>；Web 与后端版本：`20261210-agents-7dee431be8b0`；应用源码提交：`7dee431be8b0abb20dd8c955517c4533f0b6ed3f`。功能合入 PR #5，候选环境修复 PR #6。
- 统一会话页头、消息和可拖动侧栏；新建智能体支持在同一弹窗中导入分享链接或填写名称、头像与描述。自定义技能支持 MD/ZIP 导入、从对话整理，以及按会话独立固定、替换和取消固定；固定规则进入该会话每轮的业务指令，不扩大工具权限。
- 智能体技能、工具、定时任务和记忆侧栏、分享范围、团队审批及安装演示随本次发布。浏览器内创建/安装智能体与训练剧本仍包含既有 Demo 状态；后端技能导入、会话固定规则、团队访问和记忆审批提供真实持久化 API。
- 应用三份增量迁移：新增八张表及会话归档列，沿用 `agentscope_app` 的后端 RLS 策略；原有账号、会话、文件和模型配置保留。数据库、代理及独立意图应用容器未替换。
- 453 项前端测试、365 项隔离后端测试及两项候选发布回归通过；类型检查、生产构建通过，lint 0 错误、28 项已有警告。Linux 生产依赖审计未报告漏洞。候选库与生产均验证 MD/ZIP 附属文件、会话固定隔离/替换/取消、归档及跨账号权限；生产登录、普通账号权限、加密文件读写验收通过，测试账号已清理，未调用付费模型。
- 发布目录：`/opt/moonclaw/releases/20261210-agents-7dee431be8b0`。生产切换前备份：`/opt/moonclaw/database/backups/agentscope-20261210T051220Z.dump`；候选验证前备份另行保留。
- 回滚配置：发布目录下 `previous-compose.yml`；原 Web 镜像 `agentscope-ecs-web:20261208-all-local-01`，原后端镜像 `agentscope-ecs-backend:20261112-ecs-01`。恢复配置后仅重建 `backend web`；保留本次兼容的增量表和列，不删除业务数据。

## 用户反馈发布（2026-12-08）

- 运营端：<https://xixistudio.shop/operations>；用户端：<https://xixistudio.shop/>；Web 版本：`20261208-feedback-6ddbaf6fa21f`，源码提交：`6ddbaf6fa21f72101c8eef3cea46f058fdfbce99`，功能 PR：<https://github.com/sizzyxixi/xixi-agentscrope-studio/pull/1>。
- 回复点踩支持原因多选、必填问题描述和可选日志；菜单入口为「问题反馈」。日志勾选项为「上传问题日志，帮助排查问题」，默认未选中，不显示 tooltip。
- 运营管理新增用户反馈列表，支持日期和组合筛选、筛选后点赞点踩统计、分页、覆盖维护备注和 CSV 导出。首两列与操作列固定，只有遮挡内容时显示阴影；保存提示复用前端公共组件。
- 当前仍为前端 Demo：反馈和备注保存在当前浏览器，后台列表与日志使用演示数据；需求文档中的服务端日志上传和下一轮 AI 上下文关联尚未接入。未增加后台接口或数据库迁移。
- 414 项前端测试、333 项隔离后端测试、类型检查、生产构建及本机 11 项 HTTP 检查通过；lint 0 错误、30 项已有警告。候选镜像与公网检查通过，原有 3 条站内信和 2 张配图逐字节一致；浏览器工具超时，本轮未完成新增视觉复核。
- 生产登录、权限隔离、会话持久化、加密文件上传下载验收通过；仅更新 Web，后端、数据库、代理及独立意图应用保持原版本。备份：`/opt/moonclaw/database/backups/agentscope-20261208T024941Z.dump`。
- 发布目录：`/opt/moonclaw/releases/20261208-feedback-6ddbaf6fa21f`；回滚镜像：`agentscope-ecs-web:20261204-audience-c06b5961fe69`，回滚配置：发布目录内的 `previous-compose.yml`。

## 通知对象选择发布（2026-12-04）

- 运营端：<https://xixistudio.shop/operations>；Web版本：`20261204-audience-c06b5961fe69`，源码提交：`c06b5961fe6962b0e0a7040b7d02fb8db86760ec`。
- 站内信通知对象支持单选「全部用户」「非付费用户」；新建不默认选中，发布前必选，已有内容编辑时回显。选择参与自动保存和发布；受众变更不撤回已有消息或重置已读状态。
- 沿用前端演示身份模拟受众，未接入真实支付订单判断；原3条站内信和2张配图保持不变。
- 类型检查、生产构建、lint通过（0错误、30项已有警告），397项前端与333项后端测试通过。候选镜像、生产登录、权限隔离、会话及加密文件验收通过；生产运营脚本与本地产物一致，并校验编辑器的两个可用单选项、无初始选择及非付费选项回显。
- 仅更新Web，后端、数据库、代理容器身份不变；备份：`/opt/moonclaw/database/backups/agentscope-20261204T091937Z.dump`。
- 发布目录：`/opt/moonclaw/releases/20261204-audience-c06b5961fe69`；回滚镜像：`agentscope-ecs-web:20261203-ops-ec0ca3743cae`，回滚配置见本次目录 `previous-compose.yml`。

## 运营列表字段发布（2026-12-03）

- 运营端：<https://xixistudio.shop/operations>；用户端：<https://xixistudio.shop/store-demo>。
- Web版本：`20261203-ops-ec0ca3743cae`，源码提交：`ec0ca3743cae1401bc3265a822967d5d9863cd86`。
- 运营文章列表新增发布时间（首次发布）与阅读量，阅读量紧跟标题。站内信汇总已有已读接收记录，帮助中心仅展示示例数值，未增加帮助阅读页或真实访问统计。
- 原3条站内信及2张配图保持不变，公网内容逐字节校验一致；生产浏览器已确认列顺序和数据显示正确。
- 类型检查、生产构建和lint通过（0错误、30项已有警告），396项前端及333项后端测试通过。候选镜像、生产登录、权限隔离、会话及加密文件检查通过。
- 仅更新Web，后端、数据库和代理容器身份不变；数据库备份：`/opt/moonclaw/database/backups/agentscope-20261203T020255Z.dump`。
- 发布目录：`/opt/moonclaw/releases/20261203-ops-ec0ca3743cae`；回滚镜像：`agentscope-ecs-web:20261202-inbox-99e306183782`，回滚配置见本次目录的 `previous-compose.yml`。

## 通知列表简化发布（2026-12-02）

- 用户端：<https://xixistudio.shop/store-demo>；运营端：<https://xixistudio.shop/operations>。
- Web 版本：`20261202-inbox-99e306183782`，源码提交：`99e3061837821c16aa646d1725d9d14dfc10c018`。
- 移除通知看板的全部/未读切换、筛选状态及对应空态；直接展示最近30条，保留未读红点、入口未读数和全部已读。需求文档同步调整。
- 原有3条站内信和2张配图保持不变，公网文件逐字节校验一致，阅读记录沿用原逻辑。
- 类型检查、生产构建与lint通过（0错误、30项已有警告），396项前端测试、333项后端测试通过。本地阅读后消息保留在当页；线上已验证无切换控件、消息及配图正常展示。
- 候选镜像、公网页面及生产登录、权限隔离、会话和加密文件检查通过。仅更新Web，后端、数据库和代理容器身份不变。
- 数据库备份：`/opt/moonclaw/database/backups/agentscope-20261202T110027Z.dump`；发布目录：`/opt/moonclaw/releases/20261202-inbox-99e306183782`。
- 回滚镜像：`agentscope-ecs-web:20261202-inbox-cccb9b15f1ec`，回滚配置见本次发布目录的 `previous-compose.yml`。

## 站内信首次生产发布（2026-12-02）

- 用户端：<https://xixistudio.shop/store-demo>；运营端：<https://xixistudio.shop/operations>。
- Web 版本：`20261202-inbox-cccb9b15f1ec`，源码提交：`cccb9b15f1ec501e065628c1606aadfcce528cfe`。
- 新增原工作台侧栏站内信入口、通知看板和内容运营页；发布渠道单选，通知对象固定全部用户，截止时间可选，编辑自动保存草稿。
- 随前端版本保留浏览器配置的3条已发布站内信：订阅成功通知、WEB3.0升级、欢迎使用 MoonClaw 站内信。配图转为随版本发布的静态文件，文字、配置、发布时间及图片原始字节均核对一致；不迁移用户身份或阅读记录。
- 用户端列表去除已读/未读文字，未读标题前展示红点；详情按标题、正文、配图、时间展示，底部「我知道了」。弹窗按提供的 MasterGo 设计核对。
- 下架停止新增投递并保留已接收消息；重新上架不重复投递或重置已读。当前仍是前端演示数据，后续运营编辑保存在各浏览器，未接入集中式消息后台。
- 类型检查、生产构建和 lint 通过（0错误，30项警告）；396项前端测试、333项后端测试通过。后端测试使用隔离的临时SQLite状态。
- 候选镜像、公网新旧页面、生产登录、权限隔离、会话、加密文件上传下载及通知配图字节校验通过；生产浏览器消息和详情验收通过，无控制台错误。
- 仅更新 Web；后端、数据库、代理容器身份保持不变。数据库备份：`/opt/moonclaw/database/backups/agentscope-20261202T100550Z.dump`。
- 发布目录：`/opt/moonclaw/releases/20261202-inbox-cccb9b15f1ec`；原镜像：`agentscope-ecs-web:20261201-listing-d19f1a0c6ce3`；回滚配置见该目录 `previous-compose.yml`。

## 生产发布记录（2026-11-27）


- 入口：<https://xixistudio.shop/store-demo>；新用户指引位于店铺经营右上角，旧引导链接跳转到店铺经营。
- Web 版本：`20261127-guide-78d05ad010a2`，源码提交：`78d05ad010a2a5dc1d2b2395f40cc5e9255feb74`。
- 新用户弹窗展示 1,000 积分权益，按钮为“开始使用”。选择未开店后进入 MoonClaw 助手对话，带入开店咨询；已开店显示经营功能指引。
- 默认亮色；创作界面的暗色适配随本次发布。会话初始化移到挂载后，旧引导入口在请求阶段重定向。生产包冷启动及线上浏览器检查未发现 hydration 或其他控制台错误。
- 类型检查、生产构建、lint（0 错误，28 项已有警告）、前端 386 项与后端 333 项测试通过。关键页面与 23 个静态资源公网检查通过，生产登录、权限隔离、会话及加密文件上传下载验收通过。
- 本地产物使用与上一版完全一致的依赖锁文件，复用已验证的 Linux 运行依赖；仅替换 Web，后端、代理和数据库容器身份保持不变。
- 发布目录：`/opt/moonclaw/releases/20261127-guide-78d05ad010a2`；回滚镜像：`agentscope-ecs-web:20261126-onboarding-bfde755674ca`。
- 数据库备份：`/opt/moonclaw/database/backups/agentscope-20261127T074555Z.dump`；回滚配置与发布结果分别保存在本次发布目录的 `previous-compose.yml`、`release.json`。

## 生产发布记录（2026-11-26）

- 入口：<https://xixistudio.shop/>；新用户指引：<https://xixistudio.shop/new-user-guide>。
- Web 版本：`20261126-onboarding-bfde755674ca`，源码提交：`bfde755674ca408a46ad58c1d903026538298c57`。
- 发布目录：`/opt/moonclaw/releases/20261126-onboarding-bfde755674ca`；原 Web 镜像：`agentscope-ecs-web:20261120-upload-da1dd4c932ed`。
- 本地生产构建、类型检查及 lint 通过（0 错误，28 项已有警告），前端 384 项、后端 333 项测试通过。
- 为避免在线上执行高负载编译，本次采用本地产物与原镜像的 Linux 运行依赖；已核对两版 `package-lock.json` 完全一致。`release-web.py --prebuilt` 核验镜像提交标记后进行预览、备份与切换。
- 数据库备份：`/opt/moonclaw/database/backups/agentscope-20261126T013549Z.dump`。仅替换 Web，后端、数据库与代理容器身份保持不变。
- 候选镜像检查、生产 API 验收、公网关键页面及 25 个静态资源检查通过；浏览器已验证新用户指引、推荐范围、连接店铺说明及横向滚动配置，检查页面无控制台错误。
- 回滚配置保存在本次发布目录的 `previous-compose.yml`，发布结果保存在同目录的 `release.json`。

## 正式域名与 HTTPS（2026-11-18）

- 主入口：<https://xixistudio.shop/>；商品库：<https://xixistudio.shop/products-demo>。
- Spaceship DNS：`@` 的 A 记录为 `47.86.15.93`，`www` 的 CNAME 为 `xixistudio.shop`，TTL 均为 300 秒；使用原有 Spaceship 名称服务器。
- HTTP 域名入口及 HTTPS 的 `www` 入口均跳转到 HTTPS 根域名，保留原路径及查询参数。
- Caddy 自动申请并续期 Let's Encrypt 证书，证书与 ACME 账户保存在现有 `caddy-data` 持久化目录，不上传私钥。
- 生效配置位于服务器 `/opt/moonclaw/config/Caddyfile`，仓库副本为 [Caddyfile](Caddyfile)。通过 `caddy validate` 后热加载，不重启 Web、后端或数据库。
- 修改前备份：`/opt/moonclaw/config/Caddyfile.before-xixistudio-20261118T013918Z`。原 IP 入口及独立意图平台路由保留。
- 域名与原 IP 属于不同浏览器站点，需要重新登录；原站点的 localStorage／IndexedDB 数据不会自动迁移到新域名，原 IP 入口可继续访问。

更新配置时需写入现有宿主机文件后执行 `docker exec agentscope-ecs-proxy-1 caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile`。Compose 采用单文件绑定挂载，不应只原子替换宿主机文件而让容器继续读取旧 inode。

## 固定商品示例

商品、SKU、参考图片、素材关联及创作任务的固定示例随 Web 源码发布，由 `createProductExampleWorkspace()` 统一提供。新站点或新账号首次创建工作区时初始化 8 个商品、9 个 SKU，包含创作模块使用的 SANTAL 香水；商品刊登通过单选店铺后进入经营中心对话，不生成本地草稿箱或已刊登状态。本地与线上使用同一份定义，无需搬运浏览器数据或数据库。

已有工作区原样恢复，发布和刷新不会覆盖用户修改或重新添加已删除的商品。旧版本已保存为空的商品库可点击“载入示例商品”显式载入。此操作仅引用随代码发布的静态素材，不复制登录信息、用户上传文件、真实店铺授权或本地操作记录，不触发外部采集／刊登请求。


## Web 正式发布（2026-11-17）

当前发布沿用入口 <http://47.86.15.93/>。商品库、草稿箱及素材交互更新只替换 Web 容器；后端、数据库、代理和独立业务应用保持运行。商品导入、认领、预刊登与直接刊登仍按已确认范围提供前端状态交互，未新增真实平台刊登接口。

发布前执行类型检查、lint、前端测试、`npm run test:service` 和 `npm run build:railway`。后端测试通过临时 SQLite 数据库运行，禁止读取开发环境 `.env` 中的数据库与模型凭据。

从待发布 Git 提交创建独立源码目录，使用 `package-source.py` 打包，再上传并解压到 `/opt/moonclaw/releases/<版本>/source`。不要直接打包带有未审阅改动的工作区。服务器执行：

```sh
python3 /opt/moonclaw/releases/<版本>/source/deploy/ecs/release-web.py \
  /opt/moonclaw/releases/<版本>/source --commit <完整Git提交SHA>
```

脚本构建镜像，在临时容器验证首页、商品库、素材库、店铺经营及健康检查，再备份数据库与原 Compose，最后仅更新 Web。切换后的登录、权限隔离和文件上传下载检查失败时自动恢复原 Web 镜像。测试不会调用收费模型，临时账号与文件会清理。

版本目录的 `release.json` 记录 Git 提交和原镜像，`previous-compose.yml` 保存回滚配置；公网 `/release.json` 仅包含版本、提交 SHA 与构建时间。保留旧镜像和备份，不在发布过程中清理持久化数据。

手动回滚时，将对应版本的 `previous-compose.yml` 恢复到 `/opt/moonclaw/app/compose.ecs.yml`，然后在应用目录执行 `docker compose -f compose.ecs.yml up -d --no-deps web`。不要运行初始化脚本或重建数据库。

## 当前应用部署（2026-11-12）

- 验收入口：<http://47.86.15.93/>。按用户要求暂不切换 `xixi.rest`，当前为 HTTP 验收环境。
- 应用目录：`/opt/moonclaw/app`，Compose：`compose.ecs.yml`，项目名 `agentscope-ecs`。
- 前后端镜像版本：`20261112-ecs-01`；Python 依赖锁定 AgentScope 2.0.11。
- Web：Next.js standalone；后端：FastAPI + AgentScope，单副本、单 worker、持久运行模式。
- Caddy 代理发布 HTTP 80。安全组新增仅 TCP 80 公网访问规则，操作已获得用户确认；数据库 5432 不开放公网。
- 数据库保留 `agentscope` 下 33 张业务表，新增 `agentscope_config` 下 14 张官方配置表，共 47 张。
- 新增结构来自 `generated/agentscope-config.sql`，由锁定版本的 SQLAlchemy 模型生成；没有导入旧 Supabase 账号、会话、文件或配置。
- 业务账号仍无数据库 CREATE、建角色和超级用户权限。官方配置 schema 和表由该角色拥有；启动前先检查 schema 是否存在，避免无必要的 CREATE SCHEMA 权限检查。
- 后端环境文件：`/opt/moonclaw/config/backend.env`，0600；DATABASE_URL 使用 Docker 网络名 `postgres`。
- 文件、个人/官方知识库索引、缓存：`/opt/moonclaw/app-data` 持久挂载到后端 `/data`；文件使用本地加密存储。
- 平台管理员 `sizzy` 已按用户明确授权创建。初始凭据位于服务器 `/opt/moonclaw/config/initial-admin.json`，0600；不写入 Git 或聊天。
- 模型、Embedding、MCP 和渠道配置属于新环境的后续配置，本次未迁移旧配置、未调用收费模型。

### 操作命令

服务器终端：

```sh
cd /opt/moonclaw/app
docker compose -f compose.ecs.yml ps
docker compose -f compose.ecs.yml logs --tail 100 backend web proxy
python3 deploy/ecs/smoke-app.py
```

`smoke-app.py --restart` 会重启后端以验证持久化；应在无正在运行的业务任务时执行。脚本使用私有初始管理员凭据，创建并清理一次性普通用户、会话和文件。

本机打包当前代码：

```sh
python3 deploy/ecs/package-source.py /tmp/moonclaw-ecs-app.tar.gz
```

打包包含未提交源码和必需的 `worker-configuration.d.ts`，排除本地凭据、运行数据、依赖缓存及用户文件。容器镜像构建仍使用现有 Railway Dockerfile，ECS Compose 覆盖后端启动命令以支持本地存储。

### 验证记录

- 本地 TypeScript 类型检查通过；平台配置相关 9 项测试通过。
- Linux 前后端生产镜像均构建成功。
- 公网首页及 `/api/console/health` 返回 HTTP 200，后端报告 `postgresql`、`persistent`、`2.0.11`。
- 管理员登录、官方配置 API、普通账号注册和权限隔离通过。
- 会话写入、文件上传/下载、管理员无法读取其他用户私有文件通过。
- 后端实际重启后，原登录令牌和上传文件仍可读取；测试记录已清理。
- 已生成包含两个 schema 的部署后备份：`agentscope-20261112T081505Z.dump`。
- 验收未产生收费模型调用；自动化浏览器对裸 IP 页面返回客户端拦截，页面视觉未通过该浏览器工具验收。

## 初次数据库安装（历史记录，2026-11-12）

- 实例：`i-j6cafjqd3bes5gl45200`，香港 `cn-hongkong`，2 vCPU / 4 GiB。
- 系统：CentOS 7.9；已有 Docker 26.1.4 / Compose 2.27.1。
- PostgreSQL 17.11，容器 `moonclaw-db-postgres-1`，重启策略 `unless-stopped`；Docker 已开机自启。
- 数据库 `agentscope`，业务 schema `agentscope`，六份源码迁移对应的 33 张业务表。
- 应用账号 `agentscope_app`：无超级用户、建库、建角色及 BYPASSRLS 权限。
- 33 张表均启用 RLS；专用 `backend_access` 策略允许后端账号读写，业务租户隔离继续由现有 Python 后端执行。数据库凭据仅供后端使用。
- 仅发布 `127.0.0.1:5432`，当前适用于同机后端连接。

原 Supabase 数据库、文件和本地项目 `.env` 均未改动。新库包含迁移内置模板及新环境初始化记录，不含原线上用户与会话数据。

## 服务器目录

`/opt/moonclaw/database/` 权限 0700，包含：

| 路径 | 用途 |
| --- | --- |
| `compose.yml` | PostgreSQL 容器配置 |
| `pgdata/` | 持久化数据；请勿清空 |
| `database.env` | 管理员初始化配置，0600 |
| `backend-database.env` | 实际后端 DATABASE_URL，0600 |
| `app.pgpass` | 验证用应用账号密码文件，0600 |
| `backup-database.sh` | 手动备份脚本，0700 |
| `backups/` | 自定义格式备份和 SHA-256 校验文件；当前为同机备份 |

密码在服务器生成，未写入仓库或聊天。不要直接打印或分享上述凭据文件。

## 后端接入

将服务器 `backend-database.env` 中的 DATABASE_URL 通过服务端环境配置注入 Python 后端。示意值：

```dotenv
DATABASE_URL=postgresql://agentscope_app:REDACTED@127.0.0.1:5432/agentscope?sslmode=disable
```

这个地址仅用于同机回环连接。跨主机连接需要单独配置私网与 TLS；不要直接把主机改成公网 IP。后端在容器内时应设计专用共享 Docker 网络，使用数据库服务地址，不能直接使用容器自身的 127.0.0.1。

现有 `deploy/railway/start-backend.sh` 仍要求 Supabase Storage 的变量，不能直接作为纯本地存储的启动脚本。当前文件存储支持 Supabase 和本地加密文件；阿里云 OSS 需要新增适配。知识库当前支持 Qdrant 本地持久化，无需额外部署向量数据库；需为向量目录配置持久化和 Embedding。

迁移旧业务时需同步数据、文件及原加密密钥，并验证后再切换连接。当前应用已部署；旧数据按用户要求不迁移。

## 检查与备份

在 ECS 上运行：

```sh
cd /opt/moonclaw/database
docker compose ps
docker compose exec -T postgres pg_isready -U postgres -d agentscope < /dev/null
./backup-database.sh
```

已完成 TCP 密码认证、应用账号读取、事务内写入和回滚；测试用户残留为 0。首份备份为 `agentscope-20261112T054620Z.dump`，已实际恢复到独立临时库并验证 33 张表；随后已清理该临时库。

尚未配置自动定期备份和异地备份。正式上线应补充调度、保留策略和异地存储。

## 新实例初始化

仅在新的 Linux 实例上使用，需已有 Docker Compose 和 Python 3.6+。打包 `compose.yml`、`setup-database.py` 与六份 `supabase/migrations/*.sql`，将迁移文件放在脚本同目录的 `migrations/`，以 root 执行脚本。脚本会拒绝覆盖已有数据或重复应用迁移。

原迁移中的 Supabase 浏览器角色授权撤销语句已适配为普通 PostgreSQL；保留 PUBLIC 权限撤销及 RLS，再为独立后端账号设置明确策略。

CentOS Linux 7 已于 2024-06-30 结束支持。正式长期运行前，应另行安排受支持系统的迁移；本次未重装操作系统。依据：https://www.centos.org/centos-linux/
