# 📜 Marver 全局统一命名字典及治理总纲
## 一、相关文件
### Infra/support/name_mapping.md  
> 📌 唯一人工维护真相源
> - 📍 当前实际物理路径：`Infra/contracts/Name_Mapping.md`（文件已移动就位）
> - 📍 标签枚举真相源：`Infra/contracts/Label_Mapping.md`（文档可读风格命名）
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


## 二、 基本规律
1. **文件夹**：
- Marver/ 下一级文件夹采用单驼峰（camel_case），首字母大写 
- 二三级文件夹全部采用小写（snake_case）
- 二三级文件夹，如出现大写，则代表该文件夹/文件，当前处于调整中
2. **文件名**：
- 前端文件使用双驼峰（camel_case）
- 后端文件强制全小写英文（snake_case），禁止大写和中文。
- 文档、备忘类允许中文
3. **映射名**：
- 所有映射名主体强制全小写英文（snake_case），禁止大写和中文。
4. **字段拼接与前后缀**
- 详四、五、六
1. **全小写主体**：所有映射名主体强制全小写英文（snake_case），禁止大写和中文。
2. **大写边界**：大写字母（`_H`, `_A`, `_Q`, `_S`, `_T_`）用于切分数据来源和时间戳。
3. **三阶数据层**：
   - 第一阶（基础事实 fact）：无后缀。来自数据库原始行情，由 `column_mapping.py` 完成中文→英文转换。
   - 第二阶（来源标记）：`_H` (人配置)、`_A` (算法输出)、`_Q` (Qlib输出)、`_S`(系统)。
   - 第三阶（落盘快照）：`第二阶 + _T_YYMMDD_HHMM`。
4. **标准后缀积木**（只许用这5类）：
   - *(无)* ：基础数值
   - `_date` ：时间日期
   - `_max` / `_min` ：硬性上下限
   - `_base` / `_ref` ：参考基线 / 单点参考
   - `_valid_min` / `_valid_max` ：参考的合理区间


## 三、 数据库原始列映射（column_mapping.py）
> 职责：入库读取时，把MySQL中文字段翻译为pandas dataframe英文字段；仅作用于源行情表。

| DB中文列名 | 标准英文(fact层，无后缀) | dtype | 备注 |
|---|---|---|---|
| 代码 | code | str | 股票代码 |
| 日期 | date | str | 交易日日期 |
| 开盘 | open | float | |
| 最高 | high | float | |
| 最低 | low | float | |
| 收盘 | close | float | |
| 昨收 | prev_close | float | |
| 成交量 | volume | int | |
| 成交额 | amount | float | |
| 换手率TR | turnover_ratio | float | |
| MA5 | price_ma5 | float | 5日收盘价均线 |
| MA10 | price_ma10 | float | |
| MA20 | price_ma20 | float | |
| MA40 | price_ma40 | float | |
| MA60 | price_ma60 | float | |
| TA3 | turnover_ma3 | float | 3日换手均线 |
| TA5 | turnover_ma5 | float | 5日换手均线 |
| CP | vwap | float | 成交均价 |
| TP | typical_price | float | 典型价格 (H+L+C)/3 |
| 盘后异动 | post_market_anomaly | int | |
| 最低价60日 | price_min_60 | float | 60日最低价格 |
| 最高价60日 | price_max_60 | float | 60日最高价格 |
| 间隔60最低天数 | days_since_min_60 | int | 距离60日最低的K线数 |
| 间隔60最高天数 | days_since_max_60 | int | 距离60日最高的K线数 |
| 总股本 | total_share | float | |
| 流通股本 | float_share | float | |
| 总市值 | market_cap | float | |
| 名称 | name | str | 股票简称 |

> 注意：本表只处理源数据库；精度格式按源表；算子业务输出（锚点、收益率）不在此处，在下面【二、第一阶】【四、第二阶算法结果】。

---
## 二、 第一阶：基础客观事实（无后缀，人机通用 fact层）
**说明**：由物理事实决定，算法从K线直接算出或直接读取数据库。可直接作为 Qlib 的 DataFrame 特征列名。

顺序收到——第①步改为先注册算子，后动库。DB 三步（加列/回填/增量）在其后。
追加内容（8 条 → indicators，Infra 算子注册；追加不触发任何计算）：
#	算子	公式	dtype/精度	符号	NULL 条件	
1	daily_return	(今收/昨收−1)×100	float/2	可负	无昨收	
2	amplitude	(最高−最低)/昨收×100	float/2	≥0	无昨收	
3	upper_shadow	(最高−max(开,收))/昨收×100	float/2	≥0	无昨收	
4	upper_shadow_ratio	(最高−max(开,收))/(最高−最低)×100	float/2	≥0	无昨收 或 最高=最低	
5	lower_shadow	(min(开,收)−最低)/昨收×100	float/2	≥0	无昨收	
6	lower_shadow_ratio	(min(开,收)−最低)/(最高−最低)×100	float/2	≥0	无昨收 或 最高=最低	
7	body_change	(收−开)/昨收×100	float/2	可负	无昨收	
8	body_change_ratio	|收−开|/(最高−最低)×100	float/2	≥0	无昨收 或 最高=最低	

| 映射名 (机器/Qlib) | 显示名 (前端 UI) | 类型 (dtype) | 精度 | 备注 / 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `open` | 开盘价 | `float` | 2 位 | |
| `high` | 最高价 | `float` | 2 位 | |
| `low` | 最低价 | `float` | 2 位 | |
| `close` | 收盘价 | `float` | 2 位 | |
| `typical_price` | 典型价格 | `float` | 4 位 | TP，(H+L+C)/3 |
| `vwap` | 筹码均价 | `float` | 4 位 | CP，当日总交易额/总交易量/100 |
| `turnover_ratio` | 换手率 | `float` | 3 位 | |
| `turnover_ma5` | 5日均换手 | `float` | 3 位 | TA5 |
| `ma5` | 5日均线 | `float` | 4 位 | |

| `hit_limit_up` | 触及涨停 | `bool` | - | 客观事实：最高价是否触及涨停 |
| `hit_limit_down` | 触及跌停 | `bool` | - | 客观事实：最低价是否触及跌停 |

---
## 三、 第二阶：人为配置规则 (后缀 `_H`)
**说明**：由研究员在前端主观设定，存入 MySQL `params` 表，用于裁判系统。
| 映射名 (机器Key) | 显示名 (前端 UI) | 类型 (dtype) | 精度 | 备注 / 说明 |
| :--- | :--- | :--- | :--- | :--- |
| **涨跌幅关卡** | | | | |
| `limit_up_ratio_H` | 涨停 (S) 阈值 | `float` | 2 位 | |
| `big_up_ratio_H` | 大涨 (A) 阈值 | `float` | 2 位 | |
| `limit_down_ratio_H` | 跌停 (G) 阈值 | `float` | 2 位 | |
| **裁判开关** | | | | |
| `hit_limit_up_H` | 启用触及涨停 | `bool` | - | True/False (判别值) |
| `hit_limit_down_H` | 启用触及跌停 | `bool` | - | True/False (判别值) |
| **振幅与量比** | | | | |
| `amplitude_max_H` | 振幅上限 | `float` | 2 位 | 硬性关卡 |
| `amplitude_min_H` | 振幅下限 | `float` | 2 位 | 硬性关卡 |
| `volume_ratio_base_H`| 量比基准线 | `float` | 2 位 | 单点参考 |
| **收益与回撤** | | | | |
| `stage_s_ratio_H` | S级累积下限 | `float` | 2 位 | 合理区间/关卡 |
| `drawdown_max_H` | 最大回撤上限 | `float` | 2 位 | 硬性红线 |
| `cumulative_return_ref_H`| 累积收益参考点 |`float` | 2 位 | 单点参考 |
| **流通股本** | | | | |
| `share_cap_max_H` | 股本关卡上限 | `float` | 2 位 | 硬性关卡 |
| `share_cap_min_H` | 股本关卡下限 | `float` | 2 位 | 硬性关卡 |
| `share_cap_valid_min_H` | 股本合理下限 | `float` | 2 位 | 合理区间 |
| `share_cap_valid_max_H` | 股本合理上限 | `float` | 2 位 | 合理区间 |

---
## 四、 第二阶：算法与模型结果 (后缀 `_A` / `_Q`)
> 重要：R2 V_reversal锚点、D0后主升收益统计全部在此层，由算子输出，定义在 `field_mapping.py`。
> qlib约定：`ret = Pe/Ps −1`（小数收益率，正负通用）；`*_ratio`代表倍率。
> `rally_*` 为本业务域私有字段，qlib无对应标准。

| 映射名 (代码变量 snake_case) | 前端camelCase | 显示名 (前端 UI) | 类型 (dtype) | 精度 | 备注 / 说明 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `anchor_date_A` | anchorDateA | 锚点日 D0x | `str` | - | 算法找出的日期 |
| `signal_date_A` | signalDateA | 信号日 D3 | `str` | - | 算法找出的日期 |
| `cumulative_return_A` | cumulativeReturnA | 累积涨幅 | `float` | 2 位 | 旧存量，逐步迁移至下面ret体系 |
| `whitebox_rules_Q` | whiteboxRulesQ | Qlib白盒规则 | `str` | - | 决策树提取的 Text |
| --- | --- | --- | --- | --- | --- |
| `d0_idx` | d0Idx | D0索引 | `int` | - | V反转启动锚点索引 _A |
| `d1_idx` | d1Idx | D1索引 | `int` | - | 左侧拐点锚点索引 _A |
| `d5_idx` | d5Idx | D5索引 | `int\|None` | - | D0向后高点索引；允许None(D0已是最后K线) _A |
| `cum_ratio` | cumRatio | 阶段收益倍率 | `float` | 4 | peak_close / d0_close，不减1 _A |
| `cum_ret` | cumRet | 阶段小数收益率 | `float` | 4 | 对齐qlib：cum_ratio‑1，正负兼容 _A |
| `cum_ret_pct` | cumRetPct | 阶段收益率(%) | `float` | 2 | (cum_ratio‑1)*100，报表展示 _A |
| `avg_daily_ret` | avgDailyRet | 日均小数收益率 | `float` |4 | cum_ret / rally_trade_days _A |
| `avg_daily_ret_pct` | avgDailyRetPct | 日均收益率(%) | `float` |2 | cum_ret_pct / rally_trade_days _A |
| `rally_peak_idx` | rallyPeakIdx | 主升高点索引 | `int` | - | (D0,END]区间最高收盘价日线id _A |
| `rally_peak_date` | rallyPeakDate | 主升高点日期 | `str` | - | _A |
| `rally_trade_days` | rallyTradeDays | 主升交易日数 | `int` | - | rally_peak_idx − d0_idx _A |
| `has_rally_stat` | hasRallyStat | 是否存在主升统计 | `bool` | - | D0为最后一根K线=False _A |
| `rally_shape` | rallyShape | 主升形态标签 | `str` | - | consecutive_board / box_oscillation / slow_bull / unknown _A |
| `has_rally_shape` | hasRallyShape | 主升形态有效 | `bool` | - | _A |

### 📌 存量旧别名对照表（LEGACY_ALIAS，field_mapping.py）
> 旧字段禁止新代码使用；仅用于兼容读取历史上下文/宽表，迁移完成后删除。

| 旧字段(废弃) | 新标准字段 |
|---|---|
| cum_gain | cum_ret |
| cum_gain_pct | cum_ret_pct |
| cum_return | cum_ratio |
| rally_days | rally_trade_days |
| avg_daily_gain | avg_daily_ret |
| avg_daily_gain_pct | avg_daily_ret_pct |
| has_return | has_rally_stat |
| t_idx | rally_peak_idx |
| t_date | rally_peak_date |

> 兼容工具函数：`resolve_legacy_feature(features)`，输入旧features字典，自动生成标准key；**保留原始旧key不删除，过渡期共存**。

---
## 五、 第三阶：运行落盘（带时间戳）
**说明**：存于 `data/runs/<run_id>/` 目录，用于绝对溯源。以下为文件命名示例：
*   **参数快照**：`drawdown_max_H_T_261021_1030.json`
*   **特征宽表**：`cumulative_return_A_T_261021_1030.json`
*   **模型规则**：`whitebox_rules_Q_T_261021_1030.txt`

> 业务字段落盘规则：算法输出字段，落盘文件名、内部key沿用第二阶 `*_A` 命名；快照后缀追加 `_T_YYMMDD_HHMM`。

等你继续。
> v1.1变更：补齐DB底层列映射、算子层收益率&锚点业务字段、新旧别名说明；对齐 column_mapping.py、field_mapping.py
> v1.2变更：总纲修正


## 版本变更日志
|版本|日期|变更简述|
|---|---|---|
|v1.0|旧版|初始版本|
|v1.1|2026‑10‑30|1.区分 column_mapping.py（DB原始列）与 field_mapping.py（算子业务字段）；2.补齐R2 V_reversal锚点、ret收益率体系、rally_*私有业务字段；3.增加存量旧别名对照表；4.明确长周期分批迁移原则，禁止全局sed爆破替换；5.对齐qlib ret语义定义|
