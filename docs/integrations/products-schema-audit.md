# 商品采集字段与展示契约

日期：2026 年 11 月 20 日
依据：既有 `products`（38 列）、`products_sku`（29 列）。字段类型、含义及示例见[商品采集需求文档](../../../PRD/商品库管理需求文档.md)第 6 节。

## 1. 数据边界

不增加、删除或修改商品表列，不改写 `attributes`、`variables`、`extend`、`variants` 的历史结构。界面隐藏字段不等于删除数据。`products_sku.pid` 关联 `products.id`，`products_id` 表示商品业务编号，BIGINT 按字符串传递。

商品表保存来源事实。素材文件与范围关联、采集失败、经营会话、AI 执行及导出任务属于独立对象，不占用商品状态或扩展 JSON。`claim_status` 保留历史认领含义，当前刊登入口不读取或修改。

## 2. SPU 字段

| 位置 | 字段 | 处理 |
| --- | --- | --- |
| 列表商品编号 | `products_id` | 使用业务编号，不使用自增 ID 补位；详情隐藏 |
| 基础信息 | `cn_title`、`title`、`cn_description`、`description` | 中英文分别保存，可编辑 |
| 基础信息 | `spu_code`、`brand_name`、`category_name`、`supply_source`、`target_user`、`keyword`、`remarks` | 可编辑；货源自由文本，类目与品牌只维护名称 |
| 更多资料 | `ingredient`、`efficacy` | 按来源只读，适用品类选填，不作为全品类采集必填 |
| 更多资料 | `source_type`、`source_product_id`、`source_url` | 来源资料只读；有有效 HTTP／HTTPS 链接时提供跳转，无链接不要求补填 |
| 更多资料 | `detail_synced_at`、`last_gathered_at`、`last_gather_batch_no`、`created_at`、`updated_at` | 按原值展示，普通编辑不伪造采集时间 |
| 图片与视频呈现 | `main_image`、`images`、`video` | 用于缩略图或素材，不在基础资料显示链接输入项及原始字段 |
| 详情隐藏 | `id`、`customer_id`、`customer_uid`、`brand_id`、`category_id`、`status`、`claim_status`、`operate_platform`、`ai_choose`、`deleted_at` | 系统维护或保留历史，不进入普通文本编辑 |
| 详情隐藏 | `attributes`、`variables`、`extend` | 保留源值，不显示原始 JSON 或销售规格，不提供规格维度编辑 |

主商品行进入 SPU 独立详情。SPU 编辑仅校验、提交基础信息中的 11 个字段，保留 SKU 的最新资料与图片。显式清空不从历史别名恢复，编辑一种语言不覆盖另一种语言；来源及系统值不得由前端生成。

## 3. SKU 字段

| 字段 | 处理 |
| --- | --- |
| `sku_code`、`source_sku_code` | 分别展示 ERP 货号与来源原始货号，可编辑；SKU 不设独立名称 |
| `spec` | 列表、SKU 详情和刊登使用的可读规格，可编辑；不要求解析下标 JSON |
| `price` | 可编辑；缺失与 0 区分，链接来源为货源售价／报价，不自动成为成本价或店铺售价，不推定币种 |
| `weight`、`weight_unit` | 重量与单位合并展示，可编辑；优先新单位，缺失兼容历史 `weight_class`，仍无单位时按 g，不静默换算数值 |
| `product_length`、`product_width`、`product_height` | 产品尺寸仅展示有值的维度并标明长／宽／高名称，全部为空显示 —；编辑时分别保存，单位 cm，缺失值保留空值 |
| `package_length`、`package_width`、`package_height` | 包装尺寸仅展示有值的维度并标明长／宽／高名称，全部为空显示 —；编辑时分别保存，单位 cm，缺失值保留空值 |
| `images` | 用于缩略图和 SKU 素材，不展示原始 JSON |
| `id`、`products_id`、`pid`、`customer_id`、`customer_uid`、`sku_id` | SKU 详情隐藏，由系统维护 |
| `size`、`variants`、`spec_id` | SKU 详情隐藏，历史值保留；不以旧尺寸文本补齐六项尺寸 |
| `weight_class` | 仅用于历史单位兼容，不单独展示或编辑 |
| `batch_no`、`created_at`、`updated_at`、`deleted_at`、`claim_status`、`collect_status` | SKU 详情隐藏，追溯及状态由相关业务对象处理 |

SKU 行进入当前 SKU 的独立详情。SKU 编辑仅校验、提交货号、来源货号、规格、价格、重量、重量单位及六项尺寸，保留主商品及其他 SKU 的最新资料。移除 SKU 前确认目标，保留主商品、其他 SKU 和素材库原文件。

## 4. 图片与素材关联

`products.images` 与 `products_sku.images` 分别保持 mediumtext、text 类型，内容为包含 `image_name`、`url` 的多图 JSON 文本。`main_image` 保留独立主图含义；无图对象的首张上传图片成为主图，继续添加或引用图片保留已有主图。

素材分别属于 SPU 或指定 SKU，详情只读取当前对象的来源文件与直接关联素材。同一文件可以被不同对象分别关联；同一目标去重，名称按目标独立维护。

| 操作 | 字段与关联处理 |
| --- | --- |
| 添加图片 | 绑定当前详情对象，同步维护图集、文件及关系；新建时主商品图片与各 SKU 主图分别暂存，商品保存成功后一并提交，取消时丢弃；移除新 SKU 时丢弃其图片关联 |
| 修改来源图片名称 | 更新当前对象图集中的 `image_name` |
| 修改关联素材名称 | 更新当前对象的关联名称；多 SKU 关系按目标拆分，其他 SKU 名称保留 |
| 替换主图 | 主图不能直接删除；验证成功后一次性替换当前对象主图、图集与关联，失败保留原值，原文件及其他对象保持不变 |
| 删除来源图片 | 仅删除非主图，更新当前对象图集及关联，保留主图 |
| 删除关联素材 | 主图不能直接删除；其他素材解除当前对象关系，原文件与其他对象关系保留 |
| 引用图片 | 校验当前对象与选图，按需登记来源图片的文件引用，带入 AI 作图，不自动生成 |

素材库关联完成后携带目标商品、目标 SKU（如有）与素材标识定位对应详情。各对象保存时分别校验并保留其他对象的最新值。

## 5. 服务校验

文本更新只提交白名单；素材、父子关系、账号归属、字段精度及权限由服务端校验。新采集的映射、必填、去重和保存边界按[采集接入契约](erp-product-collection.md)执行，不使用普通编辑的宽松规则绕过采集确认。

页面的固定示例、浏览器保存及本地会话展示不代表数据库 CRUD、来源服务或平台刊登已经接通。实际入库、软删除与平台执行必须具有真实服务结果。
