# HANDOFF · K线指标回填（快照，时间以 git 为准）

## 一、目标
User_daily 补 9 列 K 线指标（约 178.6 万行）；流程 = patch 一次性回填历史 → sync 每日增量。

## 二、已落定（不需再讨论）
1. DB（my_db@127.0.0.1:3306）：
   - User_daily 已有 9 列 DECIMAL(5,2) NULL（SHOW COLUMNS 已核验）：
     gap, daily_return, amplitude, upper_shadow, upper_shadow_ratio,
     lower_shadow, lower_shadow_ratio, body_change, body_change_ratio
   - TP 列库内既有（round(4) 口径）；typical_price 方案 A 弃用，职能归 TP
2. 算法口径（9 个百分比列 round(2)，TP round(4)）：
   - 昨收 = 按(代码,日期)排序后组内 shift(1)；缺昨收 → 6 个昨收依赖列 NULL（TP 与 3 个 ratio 不依赖）
   - daily_return=(收/昨-1)*100 | amplitude=(高-低)/昨*100 | gap=(开/昨-1)*100
   - upper_shadow=(高-max(开,收))/昨*100 | lower_shadow=(min(开,收)-低)/昨*100 | body_change=(收-开)/昨*100
   - 三个 *_ratio = 对应量/(高-低)*100（当日结构）| TP=(高+低+收)/3
   - 一字板(高=低)：3 个 ratio → 0（业务语义，归调用方，算子只产 NaN）
   - 溢出：百分比列 |值|>999.99（DECIMAL(5,2) 上限，新股首日可触发）→ 置 NULL（调用方兜底，TP 不参与）
3. 流程约定：
   - patch：overwrite 全量重算；写回只补库内 NULL 格（COALESCE 幂等，断点可重跑），主键 日线ID
   - sync：新行全 NULL → 自动补算，不传 overwrite
   - 算子守卫三态：overwrite | 列缺失 | 列全 NULL → 算；已有值 → 跳过

## 三、代码现状
- Infra/support/indicators.py：calc_kline_indicators 数学部分正确，但内嵌业务（违背四）：
  df_daily 批首行昨收回填 / 一字板 mask→0 / KeyError 报错
  ⚠️ 该 def 疑似嵌套在 calc_daily_indicators 体内（缩进），import 可用性未验证
- patch 脚本：patch_kline_indicators 草案已有（target_cols 含 TP、已去 typical_price；pct_cols 必须排除 TP）；
  run_patch 是否已挂 total_updated += patch_kline_indicators() 未确认
- 冒烟测试（import 嵌套 / 一字板 / TP）尚未跑

## 四、架构原则 ★（下一对话的重构依据）
indicators.py = 纯数学零件，高度解耦：
- 只管：输入列 → 输出列的数学定义（公式 / round / 组内 shift / 透传）
- 不管：源列从哪来、数据缺失怎么补、报错策略、一字板填 0、溢出兜底 —— 全部归调用方（patch/sync）
- 重构方向：签名收敛为 calc_kline_indicators(df, overwrite=False)；
  删 df_daily 回填、删 board mask、报错上移；
  昨收契约建议：df 含「昨收」列则透传使用，否则组内 shift(1)——调用方由此承接批首行回填

## 五、下一步（新对话按序执行）
1. 冒烟一条命令：验证 import（嵌套问题）+ 一字板 ratio=0 + TP round(4)
2. refactor indicators.py 成纯数学版（按四）
3. 调用方 patch_kline_indicators 承接：OHLC 补源与排序、批首行昨收回填（日线切片）、
   一字板→0、溢出→NULL、越界体检
4. 发射 patch → 验收（ratio/TP NULL=0；昨收依赖列 NULL=新上市首日行数；溢出清单）→ 交接 sync
