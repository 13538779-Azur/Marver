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
│   ├── core/        全局基础基座；严禁出现任何业务
│   │   ├── db.py  全局唯一的数据库接口；只做连接/query / execute
│   │   └──  api/         网关，按业务域划分
│   ├── contracts/   契约层
│   └──  support/     全局支撑+Asset_Rebuild模块
├── sync_data/  源数据处理
├── factory/  核心业务进程，待改造成“运行中心”
│   ├── work_order + process = 状态机。work_order 是 editor，process 是 executor
│   ├── DAG 流程编排可视化工具
├── calculators/  算子中心
│   ├── functions 四类函数（最小单元），解耦中。
│   │      ├── 原则：自注册、包含函数名、依赖及输出标的。
│   │      ├── calc        纯数学计算，输出数值；
│   │      ├── verify      逻辑判断，决定逻辑树的走向；
│   │      ├── evaluate    用于比较“对抗/边缘/合理”的函数；
│   │      └── classify    类型分辨；输出标签；
│   ├── operators/ 算子，为流程节点
│   └── label 标签模块
├──  frontend/ 前端 与后端业务一一映射（同处解耦中）
│   ├── main/  
│   ├── config/ 前端全局配置
│   ├── src/  
│   │      ├── services/     前端路由所有文件与后端业务名映射，大驼峰命名
│   │      ├── types/    前端契约
│   │      ├── src/pages/    页面容器与后端业务名映射，大驼峰命名
│   │      ├── src/hooks/    前端的业务逻辑层
│   │      ├── src/components 哑巴组件库，含渲染功能
│   │      │             └── src/components/widgets 标准零件库，含渲染功能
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