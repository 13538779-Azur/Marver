# rebuild_spec.doc

## 基于Marver从MVP向V2.0迭代中，反复出现的“捡了西瓜丢了芝麻”的问题，制定本文档。
1. 架构已基本清晰。但细节仍处于混乱中：
- 命名混乱，包括函数、字段和标签；重复、冲突、近似；造成“同一事实，各自表述”；
- DAG及标签的持续编辑能力欠缺，以致系统无法实质性的推进；
- 主线与细节冲突：要么偏离架构主线，被带入枝节；要么细节调整不到位，无法落盘；

2. 现在整体的机制设计：
- 将calculators/独立为核心的资产模块，充分贯彻解耦原则：**代码即资产、参数即配置**；
- 从源头解决混乱的机制：函数、字段的新建和修改，通过模版完成，最终同步到 表 “asset_registry”中。将代码的物理存在即路径作为唯一的事实；
- 建立重构的过程管理页面：扫描现状——选择标的——制定方案——（执行）——验证——git，实现迭代循环。

3. 人机协同原则需进一步优化：
- 保持小步快跑的原则；
- 明确每次改动的具体范围及影响范围。给出基础评估；
- 先明确和对齐需求，文字或图确认；修改的部分不应处于“黑盒子”状态；
- 执行过程不脑补逻辑，不发散；任意新增或修改的逻辑、流程、命名、字段须征得人的同意；
- 不以改完立马“冒烟测试”为标准；一次一步；

## 一、calculators/的整体设计架构
1. 核心算法资产，包括：
- 函数 functions；承担输入——计算——输出的独立功能，薄装饰@registry
- 算子 operators ；能被DAG调用的节点，有@declare
- 标签 labels；评价算法，依赖上两部分输出“字符串+值”
- 采用一文件多函数的形式，方便人的整理和识别

2. 在目录calculators/下建立category.py
- 核心资产的物理目录，需要能建立同步机制
- 可以近似理解为 表 “asset_registry”的本地版，除了没有“asset_id”，是唯一的事实或者资产的静态manifest；
- 路径即分类：子文件夹名“type、kind、group”=表的列“asset_type	asset_kind	asset_group”
- 调用、解析 函数/算子的入口；

3. 在目录calculators/下建立_template_function.py
- 作为所有函数改造的模版；
- 与registry.py接口匹配

4.命名规则 
- 后端全部使用snake，无论是文件名还是字段名；（前端大驼峰，除了组件，尽量一一映射）；
- 函数命名全部使用“-”前缀；
- 函数名后部分尽量与输出字段一致（例外就是有多个输出项）
- 函数文件的命名，尽量使用 能总结内部算子特征的字段；严禁模糊、近似和宽泛；
- 算子的命名规则，使用业务模块；新建时须征询人的同意；

## 二、calculators/ 强关联方
1. infra/contracts/registry.py：
- 支持函数自注册和调用；
- 支持算子的注册和调用；
- 支持函数自注册和调用；
- 调用流程：
--   ① validator
--   ② 模糊查重
--   ③ bash 交互（询问用户）
--    ↓ 通过后
-- 区块 2 写台账
--    ↓
-- 区块 3 声明器（返回原函数）

2. @register_function 按函数挂：
- 一个文件里 5 个函数就挂 5 个装饰器，import 时逐个执行，登记 5 行；
- 同一算法，不同取值（比如ma5、10、20、40、60）做一层封装；

3. validate()中算子校验项：
- name 非空、全小写下划线
- category 三键齐全
- outputs 非空、无重复
- inputs 中不出现 df / code
- 函数体内 context.get 的字段 ⊆ inputs ∪ {df, code}

4. 在目录calculators/下建立category.py
- 核心资产的物理目录，需要能建立同步机制
- 可以近似理解为 表 “asset_registry”的本地版，除了没有“asset_id”，是唯一的事实或者资产的静态manifest；
- 路径即分类：子文件夹名三级=type、kind、group；
- 调用、解析 函数/算子的入口；

5. 在目录calculators/下建立_template_function.py
- 作为所有函数改造的模版；
- 与registry.py接口匹配

6. resolver 和 dag_engine.py
- resolver 只服务 DAG（整合进dag_engine）；
- dag_engine：拓扑排序 + 调度 + 解析； 

7. 现在有一个conflict.py文件，看是否独立承担功能，或并入某一个文件中的流程

## 三、当前进展
1. calculators/ 刚开始整理，架构已清晰，但大模块仍在搬家中；
2. 第一批落地的函数是2个indicators文件；
3. daily_indicators.py已拆开，还未验证是否符合模版
4. 现换手率比的命名已明确：
- _turnover_vs_dod turnover_vs_dod
- _turnover_vs_ma5 turnover_vs_ma5
5. 未确认是否完成“+注册器”
6. 现在文件结构：
_turnover_ratio, _typical_price, _daily_return, _amplitude - 4个基础指标
_ma - 内部辅助
_ma5, _ma10, _ma20, _ma40, _ma60 - 5个MA包装
_turnover_ma - 内部辅助
_turnover_ma3, _turnover_ma5 - 2个turnover包装
_turnover_vs_dod, _turnover_vs_ma5 - 2个比值函数
但问题是：_turnover_ratio, _typical_price, _daily_return, _amplitude 这4个呢？它们也是基础指标，应该登记吗？