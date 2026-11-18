# 架构优化重构spec（MVP→2.0）
## 一、Marver简介
1. 智能量化工具；
2. 数据工厂定位
3. 本地数据+本地运行；

## 二、顶层准则
1. **参数即配置、代码即资产**
2. **唯一真相**
- 代码→本地
- 数据→4张源表：其他表都是用户配置和中间结果
3. **解耦原则**
- 各文件和函数职能单一，边界清晰；不追求形式上的厚薄，目标是不出现“牵一发而动全身”。
- 单向依赖：业务层 → infra，不得反向；严禁双向依赖及引用循环。
- 尽量调用标准组件。
- 每个问题只留一个修改入口
4. **需要充分暴露问题**，报错分类：
- 无数据
- 数值不合理或溢出
- 程序循环或卡死
- 算法无结果

## 三、架构与业务模块
1. 三层：数据层 / 业务层 / 交互层
2. 四大模块
- A 源数据获取及处理；（已正常运营）
- B 数据加工；（正在改进）
- C 通过 Qlib 完成数据训练；（已完成接口契约）
- D 数据修正；（待定）
- B、C、D 形成持续的大流程循环
3. 本地机器分为：
- 机器1（本地机器）：完成模块 A、B、D。
- 机器2（Qlib）：完成模块 C。
4. 核心业务模块 B 的 4 种运行模式（run_model）
- 前测 PrevTest（上帝视角，提取规律-PCA 及相关因子的关联）
- 回测 BackTest（运用 PrevTest 结论，在历史数据中持续修正）
- 预测 ForeCast（运用 BackTest 结论，在实盘中预测并持续修正）
- 实盘 LiveTrade（运用 ForeCast 结论，实盘操作）
5. 全局架构及职能边界（以页面ArchitectTree为准）
Marver
├── infra/ 基础设施
├── sync_data/  源数据处理
├── factory/  核心业务进程，待改造成“运行中心”
├── calculators/  算子中心
├──  frontend/ 前端 与后端业务一一映射（同处解耦中）
│   ├── main/  
│   ├── config/ 前端全局配置
│   ├── src/  
│   │      ├── services/     前端路由所有文件与后端业务名映射，大驼峰命名
│   │      ├── types/    前端契约
│   │      ├── src/pages/    页面容器与后端业务名映射，大驼峰命名
│   │      ├── src/hooks/    前端的业务逻辑层
│   │      │             └── src/hooks/containers 通用逻辑
│   │      ├── src/components 哑巴组件库，含渲染功能
│   │      ├── src/widgets 哑巴标准零件库，含渲染功能
│   │      └── src/utils   （待删除）
└── Qlib_src  (qlib 源码，已完成 adapter 伪代码）

## 四、数据
1. 数据的安全、规范、及持续运行是第一要务。
2. 数据分层：
- 源表=事实=“概要、日线、交易日”+衍生表“日均线”。由 sync_data/ 下有限的文件具备写权限。
- 底层用户表：User_daily，同时作为源表的缓冲层。由 patch 一次性写入补充字段 + sync 每日更新。
- 研发过程用本地json承接数据读取。
3. 业务层用户表：其他表，随业务需要新建或改造：
- asset_registry 全局资产台账/元字典（统一存函数、字段、标签的命名、映射、依赖与输出声明）。
- params    参数表，按 asset_id + def_version 全量保留版本，查询取最新；kind = threshold / training / algo。
- module_config 纯 JSON 拼装交付层（将源数据拼装给 Process/Qlib）。
- label_params  标签业务实例表（存阈值、规则树，人类易读）。
- work_order   流程业务实例表（存节点实例参数、连线关系，替换原 node_catalog）。
- run_id        记录所有业务的运行情况。
4. 读取链路：CTX > 用户业务表 > User_daily > 源表。只有数据不够时才持续溯源读取。
5. 时间戳策略：
- 审计时间（这行何时写入）由 DB 的 timestamp 列负责，代码不塞。
- 业务时间戳（def_version / run_id / test_id）统一由 infra/support/time_utils 生成，格式 %y%m%d_%H%M。
- `asset_registry` 是台账，不是资产本身；资产以代码为准，台账只记录它长什么样。

## 五、前端
当下Marver前端的现状问题：
1 硬编码 #94a3b8、#1e293b、#475569、text-white，#334155、#94a3b8
2 封装成 Title/SubTitle/Text/Label 组件，而不是用tailwind
3 统一、扩展困难

改造 tailwind.config.ts 和Typography.tsx：
1. tailwind.config.ts 为全局配置：— 只注册“颜色/字体/圆角令牌”语义名映射到变量
- 颜色全部指向 CSS 变量：hsl(var(--foreground))、hsl(var(--muted-foreground))、hsl(var(--primary)) 等
- 字体三档：sans(Inter) / serif(仅 hero 问候用) / mono(JetBrains Mono)
- 圆角由 --radius 派生三档
- 装 @tailwindcss/typography 插件（prose 类）或由Typography.tsx完成
2. index.css — 变量的唯一真相
- 一套 CSS 变量 :root 暗色
- 语义色：--success/--danger/--warning/--info；
- 图表令牌：--chart-grid/--chart-text/--chart-axis
- 颜色唯一真相 = main/index.css 的变量块，彻底抛弃十六进制色值
- 4 级表面系统，注释写明"相邻表面亮度差 ≥5 点，否则分不清"
- 全局 base：body { @apply bf-background text-foreground; }
3.Typography 定位为：全局排版规范。 
- 建 9 个轻量组件，使用时直接 <CodeMain>...</CodeMain>。
4. 新建card类，作为标准视觉容器
- 现有组件，一部分分流到card
- 组件也必须使用令牌
5. 其他：
- 现有颜色整理：#94a3b8→text-muted-foreground，text-white→text-foreground，#1e293b→bg-card 等； #475569 这种深灰没有专门变量，是否用 text-muted-foreground/50或/60？
- primary 保留 Marver 的蓝（212 83% 66%）
- 是否新增定义状态色，或降级处理？（smoking、modifying等）


9 类文字的命名、字号、字重、颜色令牌（Token）一次性定死，成一套可复用的标准：
序号	业务角色	命名（拟定）	字号/行高	字重	绑定颜色令牌
1	页面大标题	PageTitle	text-xl	font-semibold	text-foreground
2	区块标题	SectionTitle	text-base	font-semibold	text-foreground
3	对象标题	ItemTitle	text-sm	font-medium	text-foreground
4	菜单一级/激活项	NavPrimary	text-sm	font-medium	text-foreground
5	菜单二级/常规项	NavSecondary	text-sm	font-normal	text-muted-foreground
6	页签	TabText	text-sm	font-semibold (激活)	激活 text-primary，未激活 text-muted-foreground
7	等宽主文本	CodeMain	text-sm	font-normal	text-foreground
8	等宽高亮	CodeHighlight	text-sm	font-bold	text-primary
9	等宽辅助	CodeMeta	text-xs	font-normal	text-muted-foreground
(注：悬停背景属于容器交互状态，不列为文本，统一用 hover:bg-white/5。)




9 类文字，只需要 4 个颜色令牌
色彩级别	Token 名称	视觉表现	适用场景	
主	text-foreground	亮白	标题、正文主干、等宽主文本	
辅	text-muted-foreground	中灰	菜单非激活、辅助文本、时间、Hash 前缀	
弱	text-muted-foreground/50	深灰	极弱信息（如路径、stats 行）	
高亮	text-primary	主题蓝	Tab 激活态、、强调项	
更新后的文字类型定义
序号	命名（已修正）	字号	字重	精简后颜色
1	PageTitle	text-xl	font-semibold	主
2	SubTitle	text-base	font-semibold	主
3	ItemTitle	text-sm	font-medium	辅
4	NavPrimary	text-sm	font-medium	主
5	NavSecondary	text-sm	font-normal	辅
6	TabText	text-sm	font-semibold	激活：高亮 / 未激活：辅
7	CodeMain	text-sm	font-normal	主
8	CodeHighlight	text-sm	font-bold	高亮
9	CodeMeta	text-xs	font-normal	弱
