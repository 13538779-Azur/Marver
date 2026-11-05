# 目录结构重构构思（MVP→2.0，目标：人一秒知道文件在哪、该改哪）

现有：

- `contracts`：契约、映射、外部适配
- `core`：**纯源事实层读写**（db_io/loader、fetch_daily、patch、dump_market_qlib）
- `support`：通用计算、指标、注册器，无业务、无 IO

新增一级子目录：**`Infra/runtime/`**

> 
> 定位：底层业务协调层，模块间通讯、运行时调度、接入入口；**不做具体业务算子（那是 Factory 干），不做源表原始 IO（那是 core 干）**

迁入 `Infra/runtime/` 三个文件：

1. `api_gateway.py`  # HTTP 接入网关，接收外部请求
2. `runner.py`       # 工单 / 样本主执行器，串联 Factory 算子
3. `paths.py`        # 运行时全局路径解析（不是源数据同步逻辑，属于运行时环境配置）

1. **db_io**：纯粹底层读写原语，只做执行 SQL、返回 DataFrame；无业务逻辑、无迁移逻辑、**不调用任何算子**。后续可考虑更名`loader`。
2. **sync**：上层逻辑组件，可以调用算子；使用 db_io 完成实际读写；是**唯一打通源表↔用户表**的模块（安全隔离）。

权限边界：

- db_io：提供原始读写能力，不对业务做约束，由调用方（sync）控制源表 / 用户表访问权限。
- sync：业务逻辑层，管控源表、用户表之间的数据流转，可调用算子；其它组件不许跨源‑用户表。
- 业务层（Factory/runner/api_gateway）：只访问用户表；要源表数据，等待 sync 同步完毕，不直接读源表。

> Infra 三分区边界铁则：
> 1. `contracts`：契约、映射、外部库适配桥接，无业务计算、无IO；定义字段、标签、外部库接口契约
> 2. `core`：数据库IO、源数据同步、ETL数据导出、原始数据拉取、全局路径、HTTP网关；只做存取、搬运、接入，**不做业务评价、形态判断、算子DAG编排**
> 3. `support`：纯通用数学、指标、注册器；无业务规则、无DB读写、不依赖Factory
> 👉 Infra 整体禁止 import Factory，单向依赖：Factory → Infra，禁止反向。

Infra 四分区边界铁则：
> 1. `contracts`：契约、映射、外部适配桥接，无业务计算、无IO；定义字段、标签、外部库接口契约
> 2. `core`：数据库IO、源数据同步、原始数据拉取、全局路径、HTTP网关；只做存取、搬运、接入，不做算子编排、业务判断
> 3. `flow`：DAG、依赖图、算子数据流编排、上下文透传；只负责串联，不写指标、不写形态业务规则
> 4. `support`：纯通用数学、指标、注册器；无业务规则、无DB读写、不依赖Factory
> 👉 Infra 整体禁止 import Factory，单向依赖：Factory → Infra，禁止反向。

## 九、新增文件/目录 增删改规范
1. 新增py文件：
   - contracts：映射、契约类，snake_case；配套md先写，py后同步
   - core：调度/IO/网关，snake_case
   - support：通用工具/指标，snake_case
   - Factory：业务算子、流程，snake_case；step、test、子脚本统一snake_case
2. 新增md文档：
   - 契约真相源（Name/Label Mapping）固定放在 `Infra/contracts/`
   - 普通备忘、设计文档放 `Docs/`
   - md文件名可读化，不受snake_case约束；对应的py镜像强制snake_case
3. 删除文件：
   - 先在本边界表标记【废弃/待移除】，git提交标记；**不直接删**，等全链路调用清理干净再删
4. 修改文件：
   - 契约类：先改md真相源，再同步py；禁止py单独改、文档不同步
   - core/db_io/sync：底层基础设施，改动必须先备份、最小改动、单基线验证
   - Factory业务算子：改动后必须同步更新work_order、参数、标签文档
5. 禁止：
   - Infra 导入 Factory
   - support 写DB、写业务判断
   - core 写形态、评价、标签逻辑
   - 把契约定义散落在各个业务py里
   
   
   先拿之前拿到的清单，把 `Infra` 完整核对一遍：

```
./Infra/__init__.py
./Infra/contracts/__init__.py
./Infra/contracts/adapter_qlib.py
./Infra/contracts/column_mapping.py
./Infra/contracts/manifest.py
./Infra/core/__init__.py
./Infra/core/api_gateway.py
./Infra/core/dataflow.py
./Infra/core/db_io.py
./Infra/core/fetch_daily.py
./Infra/core/patch_user_daily.py
./Infra/core/paths.py
./Infra/core/runner.py
./Infra/core/sync.py
./Infra/support/__init__.py
./Infra/support/base_calculators.py
./Infra/support/indicators.py
./Infra/support/registry.py
```

✅ Infra 一共 3 个子目录：`contracts` / `core` / `support`，没有别的子文件夹。

---

## 修正 Infra 部分表格（最终定稿，直接替换进文档）

```
### 8.2 后端核心文件职责边界（Infra）
| 路径 | 职责 | 边界 | 阶段 |
|---|---|---|---|
| `Infra/contracts/Name_Mapping.md` | 命名/字段契约真相源 | 命名规则、字段映射权威定义；人工维护 | 持续 |
| `Infra/contracts/Label_Mapping.md` | 业务标签真相源 | 标签枚举、形态、UI显示名；人工维护 | 持续 |
| `Infra/contracts/column_mapping.py` | DB中文→fact英文映射 | 只管源数据表中文列翻译 | 近期，中期合入name_mapping.py后取消 |
| `Infra/contracts/name_mapping.py` | 全局命名字典 | 字段、别名、单位映射代码镜像 | 待建 |
| `Infra/contracts/label_mapping.py` | 标签枚举代码镜像 | 和Label_Mapping.md一一对应 | 待建 |
| `Infra/contracts/manifest.py` | 流水线特征契约 | 特征输出清单，后期合并入name_mapping.py | 已存在，中期取消 |
| `Infra/contracts/adapter_qlib.py` | Qlib适配层 | 对接qlib数据集、训练、特征提取，隔离qlib对外暴露 | 长期保留 |
| `Infra/core/db_io.py` | 数据库读写底层 | 统一SQL入口、批量写入、参数查询，只做IO，不做业务计算 | 长期保留 |
| `Infra/core/sync.py` | 源数据同步搬运 | 行情/基础数据拉取、清洗、入库，纯数据搬运，不做指标和形态判断 | 长期保留 |
| `Infra/core/fetch_daily.py` | 日线原始数据拉取 | 给sync调用的日线获取逻辑 | 长期保留 |
| `Infra/core/patch_user_daily.py` | 日线补数补丁 | 修复缺失日线、局部修正 | 长期保留 |
| `Infra/core/paths.py` | 全局路径管理 | 统一项目路径、快照目录、缓存路径 | 长期保留 |
| `Infra/core/dataflow.py` | 算子数据流调度 | 任务编排、上下游依赖、数据透传 | 长期保留 |
| `Infra/core/runner.py` | 业务主运行器 | 加载工单、参数、串联Factory算子，对外统一执行入口 | 长期保留 |
| `Infra/core/api_gateway.py` | HTTP接口网关 | 对外提供API，转发请求到runner/dataflow | 长期保留 |
| `Infra/support/registry.py` | 算子注册器 | 装饰器、自动发现、算子注册，Factory依赖它注册 | 长期保留 |
| `Infra/support/base_calculators.py` | 底层通用计算函数 | 收益、时间窗口、基础统计，无业务形态逻辑 | 长期保留 |
| `Infra/support/indicators.py` | 标准技术指标 | MA、振幅、量比等通用指标，不包含业务标签 | 长期保留 |

### 8.1 顶层文件夹
| 文件夹 | 职能 | 边界/职责说明 |
|---|---|---|
| `Infra/` | 后端基础设施层 | 数据库IO、数据同步、Qlib对接、命名契约、注册器、通用计算。不承载具体业务流程 |
| `Factory/` | 业务算子工厂 | R1基础评价、R2锚点定位、R3逻辑分支、业务状态机、样本流程编排。可调用Infra，不允许反向 |
| `Docs/` | 文档中心 | 开发备忘、工作单；**注意：字段&标签契约现已迁移至 `Infra/contracts/`，本目录仅存放普通业务备忘，不再维护命名真相源**。无代码逻辑 |
| `Data/` | 数据存储 | 数据库导入脚本、快照、宽表、交易日历。非代码库，只放数据与落盘 |
| `Local_Dev/` | 本地调试 | 临时调试脚本、图工具。不入生产流水线 |
| `Frontend/` | 前端React | 组件、页面、路由、菜单。通过API调用Infra/Factory后端 |
| `Qlib_src/` | Qlib源码 | 第三方量化库源码，外部引入，**禁止业务代码直接修改** |

| `Docs/` | 文档中心 | 开发备忘、工作单。无代码逻辑 |

```
> 📌 唯一人工维护真相源
> - 📍 当前实际物理路径：`Infra/contracts/Name_Mapping.md`（文件已移动就位，git基线：2ae8b88）
> - 📍 标签枚举真相源：`Infra/contracts/Label_Mapping.md`（已新建，文档可读风格命名）
>
> 配套代码镜像（部分py文件尚未新建，为规划目标路径）：
> - `Infra/contracts/column_mapping.py` 👉 DB中文→基础fact英文（近期；中期合入 name_mapping.py 后取消）
> - `Infra/contracts/name_mapping.py` 👉 全局统一命名字典（**尚未新建**，持续维护）
> - `Infra/contracts/manifest.py` 👉 流水线特征契约（**文件已存在**，后期合入 name_mapping.py 后取消）
> - `Infra/contracts/label_mapping.py` 👉 标签枚举代码镜像（**尚未新建**，py强制 snake_case）
>
> 规则：**字段/标签定义先改对应md，再同步py字典，禁止逆向修改py不同步文档**。
> 迁移策略：长周期分批迭代；历史磁盘快照永不改写，内存层做别名兼容。
> ⚠️ 注意：`Infra/contracts/name_mapping.py`、`label_mapping.py` 尚未新建；`manifest.py` 已有实体文件。
```

改动汇总：

1. 增加标签 md 真相源记录 `Label_Mapping.md`，注明已新建；
2. 增加 `label_mapping.py` 代码镜像条目，标记待建，备注 py 强制 snake_case；
3. 修改规则行：扩展为**字段 / 标签**先改对应 md；
4. 末尾警告同步新增待建的 `label_mapping.py`。

直接整段替换原文头部这块即可。完成后下一条。

今天 14:14

OK。然后本文件中，很重要的增项中，需要标注清晰各文件夹以及核心文件的主要职能和边界

# 增项：文件清单与职责边界表（重点强化）

## 方案

在 `Name_Mapping.md` 的【文件清单与职责边界】章节，补齐**每个文件夹 + 核心文件的职能与边界**，并标注「持续 / 近期 / 中期 / 待建」阶段。

> 
> 建议位置：独立成节【文件夹与文件职能边界总表】，放章节末尾。

## 完整表格（供核对后写入）

```
## 八、 文件夹与核心文件职能边界总表

### 8.1 顶层文件夹
| 文件夹 | 职能 | 边界/职责说明 |
|---|---|---|
| `Infra/` | 后端基础设施层 | 数据库IO、数据同步、Qlib对接、命名契约、注册器、通用计算。不承载具体业务流程 |
| `Factory/` | 业务算子工厂 | R1基础评价、R2锚点定位、R3逻辑分支、业务状态机、样本流程编排。可调用Infra，不允许反向 |
| `Docs/` | 文档中心 | 命名/标签契约md、开发备忘、工作单。无代码逻辑 |
| `Data/` | 数据存储 | 数据库导入脚本、快照、宽表、交易日历。非代码库，只放数据与落盘 |
| `Local_Dev/` | 本地调试 | 临时调试脚本、图工具。不入生产流水线 |
| `Frontend/` | 前端React | 组件、页面、路由、菜单。通过API调用Infra/Factory后端 |
| `Qlib_src/` | Qlib源码 | 第三方量化库源码，外部引入，**禁止业务代码直接修改** |

### 8.2 后端核心文件职责边界（Infra）
| 路径 | 职责 | 边界 | 阶段 |
|---|---|---|---|
| `Infra/contracts/Name_Mapping.md` | 命名/字段契约真相源 | 命名规则、字段、映射权威定义；人工维护 | 持续 |
| `Infra/contracts/Label_Mapping.md` | 业务标签真相源 | 标签枚举、形态、显示名；人工维护 | 持续 |
| `Infra/contracts/column_mapping.py` | DB中文→fact英文镜像 | 只管源表中文列翻译 | 近期，中期合入name_mapping.py后取消 |
| `Infra/contracts/name_mapping.py` | 全局命名字典 | 命名+字段+映射的py | 待建 |
| `Infra/contracts/label_mapping.py` | 标签枚举镜像 | 对应Label_Mapping.md | 待建 |
| `Infra/contracts/manifest.py` | 流水线特征契约 | 与name_mapping重叠，后期合入取消 | 已存在→近中期取消 |
| `Infra/contracts/adapter_qlib.py` | Qlib对接插口 | 训练决策树、提取规则文本 | 保留 |
| `Infra/contracts/registry.py` | 函数自注册装饰器 | 运行时插件发现 | 保留 |
| `Infra/core/db_io.py` | 数据库读写 | 参数表、宽表、批量写入 | 保留 |
| `Infra/core/sync.py` | 数据同步搬运 | 行情抓取→入库，纯数据搬运 | 保留 |
| `Infra/core/dataflow.py` | 流水线编排 | 状态流转、算子调度 | 保留 |
| `Infra/core/runner.py` | 主流程运行器 | 执行sample流程，串联算子 | 保留 |
| `Infra/support/indicators.py` | 基础指标计算 | CP/TP/MA/振幅等 | 保留 |
| `Infra/support/base_calculators.py` | 底层通用算子 | calc_cum_return等裸函数 | 保留 |
| `Infra/support/registry.py` | 注册器实现 | 算子/输出项双注册 | 保留 |

### 8.3 Factory 业务算子职责边界
| 路径 | 职能 | 边界 | 阶段 |
|---|---|---|---|
| `Factory/sample_process.py` | 样本流程主入口 | 编排R1→R2→R3、输出结果 | 保留 |
| `Factory/business_mode.py` | 业务模式枚举 | Retrospect/PREV_TEST等模式定义 | 保留 |
| `Factory/eval_axis.py` | 评价轴组件 | 边界输入输出封装 | 保留 |
| `Factory/features.py` | 特征聚合 | 汇总各算子输出特征 | 保留 |
| `Factory/work_order.py` | 工单数据模型 | 工单配置、状态 | 保留 |
| `Factory/params/params_control.py` | 参数总控 | 全局+样本参数读写入口 | 保留 |
| `Factory/params/global_params.py` | 全局参数定义 | 顶层准则、评价规则 | 保留 |
| `Factory/params/sample_process_params.py` | 样本参数定义 | 形态/异动/股本等参数 | 保留 |
| `Factory/R1_Base_Evaluation/base_evaluation.py` | R1基础评价 | 无阻断标准单元 | 保留 |
| `Factory/R2_Mark_Anchors/step01_find_d0.py` | D0锚点定位 | V反转启动点 | 保留 |
| `Factory/R2_Mark_Anchors/step02_find_d1.py` | D1锚点定位 | 左侧拐点 | 保留 |
| `Factory/R2_Mark_Anchors/step02_sub_calc_return.py` | 收益计算子 | D0后收益统计 | 保留 |
| `Factory/R2_Mark_Anchors/step03_find_d5.py` | D5锚点定位 | D0向后高点 | 保留 |
| `Factory/R2_Mark_Anchors/verify03_rally_shape.py` | 主升形态评价 | 主升统计、形态标签 | 保留 |
| `Factory/R3_Logic_Branches/V_Reversal/step03_find_d2.py` | D2提取 | V_reversal专属 | 保留 |
| `Factory/R3_Logic_Branches/V_Reversal/step04_find_d3.py` | D3提取 | 信号日 | 保留 |
| `Factory/tags/abu_tags.py` | A/B/U标签 | 量能/异动标签 | 保留 |
| `Factory/tags/behavior_tags.py` | 行为标签 | 行为标签集合 | 保留 |
| `Factory/tags/macro_tags.py` | 宏观标签 | 宏观/大盘标签 | 保留 |
```

### 关键边界原则（写入文档）

1. **单向依赖**：`Factory` 依赖 `Infra`，`Infra` 不依赖 `Factory`；禁止反向。
2. **Docs 契约先行**：字段 / 标签 / 命名先改 Docs 契约，再同步 py，禁止逆向。
3. **Data 只放数据**：不放代码。
4. **Qlib_src 只读**：外部源码，业务禁止修改。
5. **命名契约文档**：Name_Mapping（字段）+ Label_Mapping（标签）双真相源。

> 
> 备注：8.2/8.3 阶段列可后续按实际演进标注（持续 / 近期 / 中期 / 待建）。

这份职责边界表先给你核对；确认后我按它写入文档。有出入的地方你直接指出。

> 📌 唯一人工维护真相源
> - 📍 当前实际物理路径：`Infra/contracts/Name_Mapping.md`（文件已移动就位，git基线：2ae8b88）
>
> 配套代码镜像（部分py文件尚未新建，为规划目标路径）：
> - `Infra/contracts/column_mapping.py` 👉 DB中文→基础fact英文（近期；中期合入 name_mapping.py 后取消）
> - `Infra/contracts/name_mapping.py` 👉 全局统一命名字典（**尚未新建**，持续维护）
> - `Infra/contracts/manifest.py` 👉 流水线特征契约（**文件已存在**，后期合入 name_mapping.py 后取消）
>
> 规则：**字段定义先改md，再同步py字典，禁止逆向修改py不同步文档**。
> 迁移策略：长周期分批迭代；历史磁盘快照永不改写，内存层做别名兼容。
> ⚠️ 注意：`Infra/contracts/name_mapping.py` 尚未新建；`manifest.py` 已有实体文件。
先修改这部分，整体替换。我已新建Label_Mapping.md。label_mapping.py待建。

# 筛选候选

规则重申：

1. `Infra/*`、`Local_Dev/*`：全部不动，保持 snake_case
2. `step*.py`、`test_*.py`、`__init__.py`：子步骤、测试、包初始化，**不改**
3. Factory 目录下：

- 子模块 / 工具：`business_mode.py`、`eval_axis.py`、`features.py`、`work_order.py`、tags 下面、params 下面 → 内部模块，维持 snake_case
- 各个子目录里 step、test 全部跳过

👉 **唯一符合「业务主文件，顶层业务入口」：`./Factory/sample_process.py`**

> 
> 判定理由：

- 示例业务流程入口，被 runner 调用；属于业务主脚本。
- 不是 step 子步骤，不是工具 util。

### 试点方案（就这一个文件，最小改动）

旧文件名：`sample_process.py`（snake_case）
新文件名：`sampleProcess.py`（camelCase 小驼峰）

⚠️ 重要约束：

1. **只改文件名**；文件内部类名、变量、函数全部保留 snake_case，不修改代码内部标识符。
2. 修改后全局项目内所有 `import Factory.sample_process` 要改为 `import Factory.sampleProcess`。
3. 运行流程、单元测试验证可正常导入执行。
4. 验证通过后：
1）更新 `Infra/contracts/Name_Mapping.md` 文件名章节（写入我们之前定好的命名约定）
2）git commit 代码 + 文档，留下基线。

### 需要确认的点

是否拿 `Factory/sample_process.py` 作为第一个试点重命名为 `sampleProcess.py`？
如果确认，我把要修改的文档片段给你，同时提醒哪些地方需要改 import。


笔	commit	内容
①	fafac5f + 2a3e906	gitignore 修正案 ×2（旧规则找回、Data/* 保白名单）
②	17285c3	db_io 并入 loader，三处换装
③	9c685b8	paths/runner/api_gateway 迁 coordinate
③b	ebd55ef	infra/runner 包退役（全库零引用）
④	00bd99e	contracts 新旧交替（状态机 WIP 已标注）
⑤	fae2565	两件搬家 + factory 九处引用换装
⑥	本轮块（输出未贴，待验）	删 AI评价.md
