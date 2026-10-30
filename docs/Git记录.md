(base) RonideMBP:Marver Roni$ git log --oneline
2ae8b88 (HEAD -> main) feat: 建立Name_Mapping.md v1.1 字段字典基线，MVP向2.0过渡，长周期分批迁移
5c82349 refactor(infra): 日期类型契约固化，sync内部to_ts修复date与Timestamp比较异常 - db_io: params判断等价重构，增加批量写入、日期契约注释；底座as_df=False保留原生shturl.cc/AbY - sync: 新增to_ts局部转换，隔离类型适配，不污染公共底座 - 约定：业务批量写入统一使用execute(many=True)，禁止依赖query自动探测executemany分支
76e0862 搬家+注册中心下沉+ D0区间改造
f16ab3a feat(S03): 完成 V_reversal 专属的 D2 单指标提取，非 V_reversal 大类做严格守卫隔离
a8a72f7 feat(R2): 增加 d0_date 前测字段，新增 business_mode 模式定义并锁定 Retrospect
dca7d32 refactor: 底层用户表全中文化对齐，重构四级缓存取数，主流程骨架跑通无崩溃
b2142a3 chore: 忽略 qlib_src 的本地变动
60b00b7 feat(R2): 重构 calc_find_d0x 为标准单元，实现优雅分段搜索与双自注册
6781dee feat(R1): 完成基础评估标准单元改造，实现算子与输出项双自注册，彻底去阻断
627371a refactor: 统一 R2/R3 算子前缀为 calc_find_，函数命名规范化
f2e877c refactor: 全局目录大驼峰重构，修复所有 import 路径，主流程畅通无阻
bd91a85 chore: 存档，准备进行根目录大驼峰重构
e54de1d feat: 新浪行情抓取入库完美收官，单股ID推算+交易日自动补全+停牌过滤
8ed9a6f feat: 新浪抓取闭环，自动维护交易日，精准过滤停牌股，纯净写入日线表
f076f73 chore: 完成注册器基建与Round1算子改造，暂停命名统一
d617841 refactor: 剥离 Round4 波段校验算子至 round4_verify_swing.py，Round3暂留原文件
acbc5b2 feat: 新增 User_daily 历史字段分批补丁模板 (patch_user_daily.py)，同步流程阶段性收尾
9e6ca71 feat: 数据基座与衍生指标全面跑通，CP/TP/TA等增量成功入库
925ee15 refactor: 剥离基础指标计算至 infra/support/indicators，sync 仅做数据搬运
5787ddc refactor: 剥离辅助文件至 infra/support，修正底层依赖路径
323cf91 feat: 打通主流程，修复底层算子依赖，成功渲染前测研究状态树
9d317a8 refactor: 解耦 SampleProcess 页面，抽离 DateGridPicker, EvalAxis, MetricsGrid 至 components
6b2ff07 refactor: 统一前端 Tags 命名为 MacroTags，清理 Probe 残留，删除后端重复 sync 路由
41ae9e7 refactor: 前端页面统一为大驼峰命名，清理废弃组件引用
41e8f2e chore: 修复 sample_process 主流程全部导入依赖，恢复丢失的算子
4662efa chore: 清理废弃的路由/菜单，恢复底层算子文件，准备规范化 sample_process 命名
496c5d0 chore: 清理废弃的路由/菜单，恢复底层算子文件，准备规范化 sample_process 命名
ddd0e1d backup: 数据与代码基线，准备重构 SampleProcess 命名
fde119b feat: 补充 S04/S05 量价特征与区间累计涨幅输出
b5ea3b8 style(ui): S05 节点重命名为「次低价日 D4」，回归客观极值定义
4ec8433 style(ui): 修正 S04 子节点文案，优化映射名多行显示
c07cb1d refactor(config): 拆分前端参数配置与树状结构
55c030a feat(core): 备份 A/B/U 体系，D3 改为上帝视角次高日 (DH1)
267960d feat: 实现 K 线形态的双比值严密识别与稀疏标签输出
373b031 feat(ui): 完成量能双维度的7档对称联动与防呆设计
7d8b541 fix: 修复基础探针算法，完美对齐正轴/负轴非对称边界与炸板逻辑
3bdfaf9 feat: 基础评价UI细化与后端探针算法初版
0d6b514 style(ui): 修改左侧菜单文字 (探针标签->基础评价, 全局参数->全局评价)
f8eff71 refactor(ui): 对调标签管理与探针标签页面的内容与菜单名称
0df8b69 feat(ui): 优化 EvalAxis 为内联编辑模式，修复 S01 溢出
f40944d style(ui): 统一全局卡片的深灰视觉风格，去除刺眼的橙/蓝色
1d6baa4 style(ui): 采用标准双列排版重构 EvalAxis 边界输入框
d323f13 fix: 恢复 EvalAxis 组件完整能力，修复 R1/S02/S03 边界数轴缺失
093f062 chore: 提交当前 UI 状态以保护现场
dfb4876 feat(ui): S05更名为回溯校验并配置参数，修复三栏标题底线不对齐问题
b3f4977 style(ui): 调整侧边栏宽度至192px，优化字号、行距与左对齐排版
6ea2b48 style(ui): 统一页面字号、侧边栏一级/二级菜单对齐与居中
8589166 feat(ui): 完善 S03 输出项定义与多行 key 渲染
66f4882 feat(ui): 重构 S03 算法规则为 A/B/C 三套，并实现与 S02 联动的动态预览表
8ab3705 fix(ui): 优化子节点参数渲染，修改 S02 描述文案
cf038de refactor(ui): EvalAxis改为纵向4行布局，精简工单树状结构
6c5732b refactor: 主输出与判定输出分离，树结构精简
11216f6 feat(ui): 更新 S02 文案与布局，固化工作单参数
7120f68 refactor(ui): 抽离独立 EvalAxis 组件

2ae8b88 (HEAD -> main) feat: 建立Name_Mapping.md v1.1 字段字典基线，MVP向2.0过渡，长周期分批迁移
5c82349 refactor(infra): 日期类型契约固化，sync内部to_ts修复date与Timestamp比较异常 - db_io: params判断等价重构，增加
批量写入、日期契约注释；底座as_df=False保留原生shturl.cc/AbY - sync: 新增to_ts局部转换，隔离类型适配，不污染公共底座 
- 约定：业务批量写入统一使用execute(many=True)，禁止依赖query自动探测executemany分支
76e0862 搬家+注册中心下沉+ D0区间改造
f16ab3a feat(S03): 完成 V_reversal 专属的 D2 单指标提取，非 V_reversal 大类做严格守卫隔离
a8a72f7 feat(R2): 增加 d0_date 前测字段，新增 business_mode 模式定义并锁定 Retrospect
dca7d32 refactor: 底层用户表全中文化对齐，重构四级缓存取数，主流程骨架跑通无崩溃
b2142a3 chore: 忽略 qlib_src 的本地变动
60b00b7 feat(R2): 重构 calc_find_d0x 为标准单元，实现优雅分段搜索与双自注册
6781dee feat(R1): 完成基础评估标准单元改造，实现算子与输出项双自注册，彻底去阻断
627371a refactor: 统一 R2/R3 算子前缀为 calc_find_，函数命名规范化
f2e877c refactor: 全局目录大驼峰重构，修复所有 import 路径，主流程畅通无阻
bd91a85 chore: 存档，准备进行根目录大驼峰重构
e54de1d feat: 新浪行情抓取入库完美收官，单股ID推算+交易日自动补全+停牌过滤
8ed9a6f feat: 新浪抓取闭环，自动维护交易日，精准过滤停牌股，纯净写入日线表
f076f73 chore: 完成注册器基建与Round1算子改造，暂停命名统一
d617841 refactor: 剥离 Round4 波段校验算子至 round4_verify_swing.py，Round3暂留原文件
acbc5b2 feat: 新增 User_daily 历史字段分批补丁模板 (patch_user_daily.py)，同步流程阶段性收尾
9e6ca71 feat: 数据基座与衍生指标全面跑通，CP/TP/TA等增量成功入库
925ee15 refactor: 剥离基础指标计算至 infra/support/indicators，sync 仅做数据搬运
5787ddc refactor: 剥离辅助文件至 infra/support，修正底层依赖路径
323cf91 feat: 打通主流程，修复底层算子依赖，成功渲染前测研究状态树
9d317a8 refactor: 解耦 SampleProcess 页面，抽离 DateGridPicker, EvalAxis, MetricsGrid 至 components
6b2ff07 refactor: 统一前端 Tags 命名为 MacroTags，清理 Probe 残留，删除后端重复 sync 路由
41ae9e7 refactor: 前端页面统一为大驼峰命名，清理废弃组件引用
41e8f2e chore: 修复 sample_process 主流程全部导入依赖，恢复丢失的算子
4662efa chore: 清理废弃的路由/菜单，恢复底层算子文件，准备规范化 sample_process 命名
496c5d0 chore: 清理废弃的路由/菜单，恢复底层算子文件，准备规范化 sample_process 命名
ddd0e1d backup: 数据与代码基线，准备重构 SampleProcess 命名
fde119b feat: 补充 S04/S05 量价特征与区间累计涨幅输出
b5ea3b8 style(ui): S05 节点重命名为「次低价日 D4」，回归客观极值定义
4ec8433 style(ui): 修正 S04 子节点文案，优化映射名多行显示
c07cb1d refactor(config): 拆分前端参数配置与树状结构
55c030a feat(core): 备份 A/B/U 体系，D3 改为上帝视角次高日 (DH1)
267960d feat: 实现 K 线形态的双比值严密识别与稀疏标签输出
373b031 feat(ui): 完成量能双维度的7档对称联动与防呆设计
7d8b541 fix: 修复基础探针算法，完美对齐正轴/负轴非对称边界与炸板逻辑
3bdfaf9 feat: 基础评价UI细化与后端探针算法初版
0d6b514 style(ui): 修改左侧菜单文字 (探针标签->基础评价, 全局参数->全局评价)
f8eff71 refactor(ui): 对调标签管理与探针标签页面的内容与菜单名称
0df8b69 feat(ui): 优化 EvalAxis 为内联编辑模式，修复 S01 溢出
f40944d style(ui): 统一全局卡片的深灰视觉风格，去除刺眼的橙/蓝色
1d6baa4 style(ui): 采用标准双列排版重构 EvalAxis 边界输入框
d323f13 fix: 恢复 EvalAxis 组件完整能力，修复 R1/S02/S03 边界数轴缺失
093f062 chore: 提交当前 UI 状态以保护现场
dfb4876 feat(ui): S05更名为回溯校验并配置参数，修复三栏标题底线不对齐问题
b3f4977 style(ui): 调整侧边栏宽度至192px，优化字号、行距与左对齐排版
6ea2b48 style(ui): 统一页面字号、侧边栏一级/二级菜单对齐与居中
8589166 feat(ui): 完善 S03 输出项定义与多行 key 渲染
66f4882 feat(ui): 重构 S03 算法规则为 A/B/C 三套，并实现与 S02 联动的动态预览表
8ab3705 fix(ui): 优化子节点参数渲染，修改 S02 描述文案
cf038de refactor(ui): EvalAxis改为纵向4行布局，精简工单树状结构
6c5732b refactor: 主输出与判定输出分离，树结构精简
11216f6 feat(ui): 更新 S02 文案与布局，固化工作单参数
7120f68 refactor(ui): 抽离独立 EvalAxis 组件
f135758 style(ui): 统一页面主标题、分栏标题与 Tabs 字号层级
8a9e1ce feat: 彻底打通工单配置参数双写与标签管理
262c624 feat(ui): refactor R1 tree structure and fix input overflow
547cfb3 feat(ui): perfect left tree typography and add column header
af34430 feat(ui): finalize three-column layout and restore header button
feb6cb4 feat(ui): implement EvalAxis slider for boundary config
1d1ba24 feat(ui): finalize WorkOrderEditor layout with 5-round tabs and boundary config
051ff9b feat(ui): data-driven work order editor with boundary config
d95d879 feat(ui): refactor WorkOrderEditor to data-driven architecture
1800416 feat(core): align Round 1 architecture with zero-blocking flow
f09aa8b (tag: v0.1-cleanup) chore: ignore temporary qlib training script
009bf7e chore: ignore temporary qlib training script
e664832 chore: remove root node_modules from version control
d859e62 docs: archive historical docs, track work orders, update .gitignore
dca22a4 fix: 修复 Parquet 并发写死锁与 NaN 导致 API 崩溃，完成多浪扫描与前端 KPI 数据联动
e37e990 fix: 修复缩进报错与主升浪越界问题，完成工作单三栏式编排UI重构
e830a3a feat(ui): 优化 KPI 卡片双列布局，全面展示累计/主升浪涨幅与回撤天数
15784a1 milestone: 彻底打通多浪扫描、9级交叉评价与参数动态读取，前端成功亮起S+评级
c07d36d feat(params): 彻底打通前端参数保存、宽表自动扩列、精度推断与版本快照机制
7bf31ab milestone: 跑通全局参数保存与留痕机制，准备改造宽表结构
b5a156d refactor: 完成Strategies目录结构大清洗，修复内部依赖，系统满血运行
4c7018c feat(ui): 完成前测页极简输入框改造，打通动态名称与案例收藏闭环
c19fcb0 milestone: 流水线拓宽完成，准备接入阻断开关
b200770 feat(params): 重构全局参数页，完成16组主升浪评价公式的前后端打通与落库
2b350a8 feat(core): 重构基础设施层，打通数据同步全链路，建立命名与映射宪法
b0449ad fix: 清理脏数据并跑通前端参数页与基础计算闭环

2ae8b88 (HEAD -> main) feat: 建立Name_Mapping.md v1.1 字段字典基线，MVP向2.0过渡，长周期分批迁移
5c82349 refactor(infra): 日期类型契约固化，sync内部to_ts修复date与Timestamp比较异常 - db_io: params判断等价重构，增加
批量写入、日期契约注释；底座as_df=False保留原生shturl.cc/AbY - sync: 新增to_ts局部转换，隔离类型适配，不污染公共底座 
- 约定：业务批量写入统一使用execute(many=True)，禁止依赖query自动探测executemany分支
76e0862 搬家+注册中心下沉+ D0区间改造
f16ab3a feat(S03): 完成 V_reversal 专属的 D2 单指标提取，非 V_reversal 大类做严格守卫隔离
a8a72f7 feat(R2): 增加 d0_date 前测字段，新增 business_mode 模式定义并锁定 Retrospect
dca7d32 refactor: 底层用户表全中文化对齐，重构四级缓存取数，主流程骨架跑通无崩溃
b2142a3 chore: 忽略 qlib_src 的本地变动
60b00b7 feat(R2): 重构 calc_find_d0x 为标准单元，实现优雅分段搜索与双自注册
6781dee feat(R1): 完成基础评估标准单元改造，实现算子与输出项双自注册，彻底去阻断
627371a refactor: 统一 R2/R3 算子前缀为 calc_find_，函数命名规范化
f2e877c refactor: 全局目录大驼峰重构，修复所有 import 路径，主流程畅通无阻
bd91a85 chore: 存档，准备进行根目录大驼峰重构
e54de1d feat: 新浪行情抓取入库完美收官，单股ID推算+交易日自动补全+停牌过滤
8ed9a6f feat: 新浪抓取闭环，自动维护交易日，精准过滤停牌股，纯净写入日线表
f076f73 chore: 完成注册器基建与Round1算子改造，暂停命名统一
d617841 refactor: 剥离 Round4 波段校验算子至 round4_verify_swing.py，Round3暂留原文件
acbc5b2 feat: 新增 User_daily 历史字段分批补丁模板 (patch_user_daily.py)，同步流程阶段性收尾
9e6ca71 feat: 数据基座与衍生指标全面跑通，CP/TP/TA等增量成功入库
925ee15 refactor: 剥离基础指标计算至 infra/support/indicators，sync 仅做数据搬运
5787ddc refactor: 剥离辅助文件至 infra/support，修正底层依赖路径
323cf91 feat: 打通主流程，修复底层算子依赖，成功渲染前测研究状态树
9d317a8 refactor: 解耦 SampleProcess 页面，抽离 DateGridPicker, EvalAxis, MetricsGrid 至 components
6b2ff07 refactor: 统一前端 Tags 命名为 MacroTags，清理 Probe 残留，删除后端重复 sync 路由
41ae9e7 refactor: 前端页面统一为大驼峰命名，清理废弃组件引用
41e8f2e chore: 修复 sample_process 主流程全部导入依赖，恢复丢失的算子
4662efa chore: 清理废弃的路由/菜单，恢复底层算子文件，准备规范化 sample_process 命名
496c5d0 chore: 清理废弃的路由/菜单，恢复底层算子文件，准备规范化 sample_process 命名
ddd0e1d backup: 数据与代码基线，准备重构 SampleProcess 命名
fde119b feat: 补充 S04/S05 量价特征与区间累计涨幅输出
b5ea3b8 style(ui): S05 节点重命名为「次低价日 D4」，回归客观极值定义
4ec8433 style(ui): 修正 S04 子节点文案，优化映射名多行显示
c07cb1d refactor(config): 拆分前端参数配置与树状结构
55c030a feat(core): 备份 A/B/U 体系，D3 改为上帝视角次高日 (DH1)
267960d feat: 实现 K 线形态的双比值严密识别与稀疏标签输出
373b031 feat(ui): 完成量能双维度的7档对称联动与防呆设计
7d8b541 fix: 修复基础探针算法，完美对齐正轴/负轴非对称边界与炸板逻辑
3bdfaf9 feat: 基础评价UI细化与后端探针算法初版
0d6b514 style(ui): 修改左侧菜单文字 (探针标签->基础评价, 全局参数->全局评价)
f8eff71 refactor(ui): 对调标签管理与探针标签页面的内容与菜单名称
0df8b69 feat(ui): 优化 EvalAxis 为内联编辑模式，修复 S01 溢出
f40944d style(ui): 统一全局卡片的深灰视觉风格，去除刺眼的橙/蓝色
1d6baa4 style(ui): 采用标准双列排版重构 EvalAxis 边界输入框
d323f13 fix: 恢复 EvalAxis 组件完整能力，修复 R1/S02/S03 边界数轴缺失
093f062 chore: 提交当前 UI 状态以保护现场
dfb4876 feat(ui): S05更名为回溯校验并配置参数，修复三栏标题底线不对齐问题
b3f4977 style(ui): 调整侧边栏宽度至192px，优化字号、行距与左对齐排版
6ea2b48 style(ui): 统一页面字号、侧边栏一级/二级菜单对齐与居中
8589166 feat(ui): 完善 S03 输出项定义与多行 key 渲染
66f4882 feat(ui): 重构 S03 算法规则为 A/B/C 三套，并实现与 S02 联动的动态预览表
8ab3705 fix(ui): 优化子节点参数渲染，修改 S02 描述文案
cf038de refactor(ui): EvalAxis改为纵向4行布局，精简工单树状结构
6c5732b refactor: 主输出与判定输出分离，树结构精简
11216f6 feat(ui): 更新 S02 文案与布局，固化工作单参数
7120f68 refactor(ui): 抽离独立 EvalAxis 组件
f135758 style(ui): 统一页面主标题、分栏标题与 Tabs 字号层级
8a9e1ce feat: 彻底打通工单配置参数双写与标签管理
262c624 feat(ui): refactor R1 tree structure and fix input overflow
547cfb3 feat(ui): perfect left tree typography and add column header
af34430 feat(ui): finalize three-column layout and restore header button
feb6cb4 feat(ui): implement EvalAxis slider for boundary config
1d1ba24 feat(ui): finalize WorkOrderEditor layout with 5-round tabs and boundary config
051ff9b feat(ui): data-driven work order editor with boundary config
d95d879 feat(ui): refactor WorkOrderEditor to data-driven architecture
1800416 feat(core): align Round 1 architecture with zero-blocking flow
f09aa8b (tag: v0.1-cleanup) chore: ignore temporary qlib training script
009bf7e chore: ignore temporary qlib training script
e664832 chore: remove root node_modules from version control
d859e62 docs: archive historical docs, track work orders, update .gitignore
dca22a4 fix: 修复 Parquet 并发写死锁与 NaN 导致 API 崩溃，完成多浪扫描与前端 KPI 数据联动
e37e990 fix: 修复缩进报错与主升浪越界问题，完成工作单三栏式编排UI重构
e830a3a feat(ui): 优化 KPI 卡片双列布局，全面展示累计/主升浪涨幅与回撤天数
15784a1 milestone: 彻底打通多浪扫描、9级交叉评价与参数动态读取，前端成功亮起S+评级
c07d36d feat(params): 彻底打通前端参数保存、宽表自动扩列、精度推断与版本快照机制
7bf31ab milestone: 跑通全局参数保存与留痕机制，准备改造宽表结构
b5a156d refactor: 完成Strategies目录结构大清洗，修复内部依赖，系统满血运行
4c7018c feat(ui): 完成前测页极简输入框改造，打通动态名称与案例收藏闭环
c19fcb0 milestone: 流水线拓宽完成，准备接入阻断开关
b200770 feat(params): 重构全局参数页，完成16组主升浪评价公式的前后端打通与落库
2b350a8 feat(core): 重构基础设施层，打通数据同步全链路，建立命名与映射宪法
b0449ad fix: 清理脏数据并跑通前端参数页与基础计算闭环
b98aa5f fix(ui): 彻底修复行距挤压与列对齐问题，完成结果面板的完美三列布局
15c7bee chore(ui): 更新 S02 和 S03 节点的子参数文案
f754d56 style(ui): 优化数值轴渲染、修正树状连线对齐、补充中英文字段与列宽
da15ce1 chore: 调整 EvalAxis 组件，降低高度与添加参数标注
f5be08c feat(ui): 重构步骤与关键指标区域为三栏布局（大纲/结果/防伪），为数据对齐做准备
6dbb70e feat(ui): 完成 SampleInput 页面视觉重构（去外框/悬浮日历/指标卡排版）并锁定稳定版
bf35b7b feat: 成功接入真实的T02/T03二维流水线状态与Manifest特征契约，前后端全链路渲染打通
a35dcf9 feat: 完成业务模式抽象，前端页面重构为SampleInput并接入异步假数据
bc9fde5 feat: 架构大重构完成 (三层落地) + React到Qlib异步跑批全链路彻底打通
80f0a93 feat: 接入 ECharts 官方高级看板 UI，完成导航菜单文字及高度对齐
612cc4e chore: 修复 git 子模块警告，剔除废弃脚本，完善 .gitignore
94b19d5 feat: MVP核心流程跑通 - 架构重构、数据底座、T02~T04逻辑固化及UI工作台

2ae8b88 (HEAD -> main) feat: 建立Name_Mapping.md v1.1 字段字典基线，MVP向2.0过渡，长周期分批迁移
5c82349 refactor(infra): 日期类型契约固化，sync内部to_ts修复date与Timestamp比较异常 - db_io: params判断等价重构，增加
批量写入、日期契约注释；底座as_df=False保留原生shturl.cc/AbY - sync: 新增to_ts局部转换，隔离类型适配，不污染公共底座 
- 约定：业务批量写入统一使用execute(many=True)，禁止依赖query自动探测executemany分支
76e0862 搬家+注册中心下沉+ D0区间改造
f16ab3a feat(S03): 完成 V_reversal 专属的 D2 单指标提取，非 V_reversal 大类做严格守卫隔离
a8a72f7 feat(R2): 增加 d0_date 前测字段，新增 business_mode 模式定义并锁定 Retrospect
dca7d32 refactor: 底层用户表全中文化对齐，重构四级缓存取数，主流程骨架跑通无崩溃
b2142a3 chore: 忽略 qlib_src 的本地变动
60b00b7 feat(R2): 重构 calc_find_d0x 为标准单元，实现优雅分段搜索与双自注册
6781dee feat(R1): 完成基础评估标准单元改造，实现算子与输出项双自注册，彻底去阻断
627371a refactor: 统一 R2/R3 算子前缀为 calc_find_，函数命名规范化
f2e877c refactor: 全局目录大驼峰重构，修复所有 import 路径，主流程畅通无阻
bd91a85 chore: 存档，准备进行根目录大驼峰重构
e54de1d feat: 新浪行情抓取入库完美收官，单股ID推算+交易日自动补全+停牌过滤
8ed9a6f feat: 新浪抓取闭环，自动维护交易日，精准过滤停牌股，纯净写入日线表
f076f73 chore: 完成注册器基建与Round1算子改造，暂停命名统一
d617841 refactor: 剥离 Round4 波段校验算子至 round4_verify_swing.py，Round3暂留原文件
acbc5b2 feat: 新增 User_daily 历史字段分批补丁模板 (patch_user_daily.py)，同步流程阶段性收尾
9e6ca71 feat: 数据基座与衍生指标全面跑通，CP/TP/TA等增量成功入库
925ee15 refactor: 剥离基础指标计算至 infra/support/indicators，sync 仅做数据搬运
5787ddc refactor: 剥离辅助文件至 infra/support，修正底层依赖路径
323cf91 feat: 打通主流程，修复底层算子依赖，成功渲染前测研究状态树
9d317a8 refactor: 解耦 SampleProcess 页面，抽离 DateGridPicker, EvalAxis, MetricsGrid 至 components
6b2ff07 refactor: 统一前端 Tags 命名为 MacroTags，清理 Probe 残留，删除后端重复 sync 路由
41ae9e7 refactor: 前端页面统一为大驼峰命名，清理废弃组件引用
41e8f2e chore: 修复 sample_process 主流程全部导入依赖，恢复丢失的算子
4662efa chore: 清理废弃的路由/菜单，恢复底层算子文件，准备规范化 sample_process 命名
496c5d0 chore: 清理废弃的路由/菜单，恢复底层算子文件，准备规范化 sample_process 命名
...skipping...


                   SUMMARY OF LESS COMMANDS

      Commands marked with * may be preceded by a number, N.
      Notes in parentheses indicate the behavior if N is given.
      A key preceded by a caret indicates the Ctrl key; thus ^K is ctrl-K.

  h  H                 Display this help.
  q  :q  Q  :Q  ZZ     Exit.
 ---------------------------------------------------------------------------

                           MOVING

  e  ^E  j  ^N  CR  *  Forward  one line   (or N lines).
  y  ^Y  k  ^K  ^P  *  Backward one line   (or N lines).
  f  ^F  ^V  SPACE  *  Forward  one window (or N lines).
  b  ^B  ESC-v      *  Backward one window (or N lines).
  z                 *  Forward  one window (and set window to N).
  w                 *  Backward one window (and set window to N).
  ESC-SPACE         *  Forward  one window, but don't stop at end-of-file.
  d  ^D             *  Forward  one half-window (and set half-window to N).
  u  ^U             *  Backward one half-window (and set half-window to N).
  ESC-)  RightArrow *  Right one half screen width (or N positions).
  ESC-(  LeftArrow  *  Left  one half screen width (or N positions).
  ESC-}  ^RightArrow   Right to last column displayed.
  ESC-{  ^LeftArrow    Left  to first column.
  F                    Forward forever; like "tail -f".
  ESC-F                Like F but stop when search pattern is found.
  r  ^R  ^L            Repaint screen.
  R                    Repaint screen, discarding buffered input.
        ---------------------------------------------------
        Default "window" is the screen height.
        Default "half-window" is half of the screen height.
 ---------------------------------------------------------------------------

                          SEARCHING

  /pattern          *  Search forward for (N-th) matching line.
  ?pattern          *  Search backward for (N-th) matching line.
  n                 *  Repeat previous search (for N-th occurrence).
  N                 *  Repeat previous search in reverse direction.
  ESC-n             *  Repeat previous search, spanning files.
  ESC-N             *  Repeat previous search, reverse dir. & spanning files.
  ESC-u                Undo (toggle) search highlighting.
  ESC-U                Clear search highlighting.
  &pattern          *  Display only matching lines.
        ---------------------------------------------------
        A search pattern may begin with one or more of:
        ^N or !  Search for NON-matching lines.
        ^E or *  Search multiple files (pass thru END OF FILE).
        ^F or @  Start search at FIRST file (for /) or last file (for ?).
        ^K       Highlight matches, but don't move (KEEP position).
        ^R       Don't use REGULAR EXPRESSIONS.
        ^W       WRAP search if no match found.
 ---------------------------------------------------------------------------
