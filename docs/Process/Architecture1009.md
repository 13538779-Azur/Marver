这一轮只改 `Architecture1009.md`，两处改动：

1. 5 引擎定位表，Vibe-Trading 行加「（含其内置策略）」。
2. 删掉「4. 参考文档（非定稿）」整段。

`策略实现+UI.md` 不动，独立成一份。

---

```markdown
# Marver 项目 · 顶层文档

> 更新：2026-10-09
> 用途：**多对话衔接**。一份足够让下一个 AI 无需追问就能接手的文档。
> 原则：**只写已确认的事**、**现工作进展**和**下一步待办**，不写伪代码，不写排期。

---

## 一、项目定位

### 一句话

**Marver = 集成工具（外壳）；Marver_plus = 研究平台（内核）；4 引擎 = 被打包的工具。**

### 层级

```
Marver（新，集成工具）
├── 打包 Vibe-Trading（Agent）
├── 打包 Backtrader（回测）
├── 打包 VnPy（实盘）
├── 打包 ...（其他）
└── 打包 Marver_plus（研究平台 = 内核）
```

### 关键认知（之前误判已纠正）

| 误判 | 真相 |
|---|---|
| Marver 是"回测工具" | Marver 是"集成器" |
| Marver_plus 是"旧版本" | Marver_plus 是"内核" |
| 引擎是核心 | 引擎只是被打包的工具 |

---

## 二、架构原则

### 1. 满足多模块整合
### 2. 满足长期工作
### 3. 满足快速迭代和增加模块的灵活性

- 入口薄，逻辑厚。
- 插件式：新增功能 = 新增一个文件，不改调度方。
- 一个文件只做一件事（边界一览）。
- 配置与数据外置，bundle 外。

### 4.

- UI 只做三件事：输入、触发、展示。不重算数值。
- 数值计算只实现一次。

**推进节奏**：先搭页面骨架（空壳）→ 再建表 → 再接数据。

---

## 三、核心意图（最重要）

### Marver_plus 的 5 大功能

```
1. 回测研究（含因子参数研究 + 策略管理）
2. 细分类（特征编码）
3. 参数阈值优化 + 规范化
4. 数据可视化
5. GUI 快速自定义
```

### 核心难点

> **同一支股，可能有上百个指标影响；多只股，每支的关键指标都不一样。**

**解法**：算法分类 + 持续调整参数阈值。

**关键机制**：**特征编码 + 数据可视化 → 让每细分类的参数阈值变小，问题可解。**

### 双层结构

**外层**——逐步剥离"上帝视角"：

```
（已知收益）→ 找规律 → 应用规律（扩大规模）→ 修正规律
    ↓
拿掉"已知收益"这个作弊条件
    ↓
后三步持续循环
```

**内层**——每大步的小步（算法/参数视角）：

```
单一因子/参数 → 多因子/参数比较 → 权重/关联关系
```

**人视角业务步骤**：

```
形态 → 阶段 → 信号 → 时机
```

**两套是同一流程的两种描述。**

### 正反案例迭代

```
一、
  1. 算法粗分（正例/反例）
  2. 人工挑典型样本
  3. 参数初定
  4. 扩大范围看正反例增量比例

二、调整算法
   N → 回退到一
   Y → 进入三

三、算法精选
```

### 关键数字

**70% 的算法已经有了**（散在 Marver_plus + 聊天记录 + Jupyter）。

缺的是：
1. **参数阈值规范 + 优化机制**
2. **全过程自动化**

### 核心资产（不是回测引擎）

1. 已有的 70% 算法
2. 参数阈值库
3. 正反案例库
4. 分层细分的**流程编排**

### 代码要做的

**搭研究台，不是写策略。**

---

## 四、已有资产

### 1. 环境（已跑通）

```
~/Desktop/Marver/
├── envs/
│   ├── main/       ← backtrader + vectorbt + vnpy
│   └── agent/      ← Vibe-Trading（含 nodejs 22.12）
├── vendor/         ← 4 引擎源码（不改）
│   ├── backtrader/
│   ├── vectorbt/
│   ├── vnpy/
│   └── vibe_trading/
└── 空目录          ← agent / engines / strategies / params / ui / data
```

**验证状态**：
- `main` 环境：backtrader demo ✅ / vectorbt demo ✅ / vnpy import ✅
- `agent` 环境：Vibe-Trading Web UI ✅ / LLM 通道 ✅（Qwen3-8B via 硅基流动）

### 2. 5 引擎定位

| 框架 | 干什么 | 在 Marver 的角色 |
|---|---|---|
| backtrader | 回测（事件驱动） | 被打包（含其内置策略） |
| vectorbt | 回测（向量化） | 被打包（含其内置策略） |
| vnpy | 实盘 | 被打包（含其内置策略） |
| Vibe-Trading | Agent | 被打包（含其内置策略） |
| 社区版 vibetrading | 参考 | 已弃 |

### 3. 已识别算法清单

**A. 代码里有**（位置：`Marver_plus/`）

| # | 算法 | 干什么 |
|---|---|---|
| 1 | `_classify_one` | 按 C1/C2/C3 判 Normal/R-Cx |
| 2 | `find_last_d0x` / `find_d1` | 找 D0x / D1 |
| 3 | `find_d2` | 找地量日 |
| 4 | `check_01` / `check_02` | ED0_1 / ED0_2 特征 |
| 5 | `bar_type.classify` | 单日 K 线七档 A~G |
| 6 | `bit1_classify` | 按 i 分 S/A/B/C/D/E |
| 7 | `bit3_ta` | 按 TA_n 分档 0~9 |
| 8 | `bit5_signal` | 信号 A/B/S/X |
| 9 | `naming.py` 41 条 | 指标命名（字典） |
| 10 | `rules.py` 5 条 | 计算原则（规则） |

**B. 聊天记录里提过但没代码**

| # | 算法 |
|---|---|
| 11 | PD0~PD5 阶段划分 |
| 12 | 40+ 指标计算 |
| 13 | ESG 编码体系（E/G/S） |

**C. 零碎**

- Jupyter 里做过，**代码乱**，未系统整理

---

## 五、未解决问题

1. **参数阈值规范 + 优化机制**（核心待定）
2. **全过程自动化**（流程编排未做）
3. **30% 缺失算法**未识别（具体是什么还不清）
4. **Jupyter 里的碎片代码**未整理
5. **工作计划的落地步骤**未定（对话中逐步确定）

---

## 六、关键约束（不可违背）

1. **UI 只做三件事**：输入、触发、展示。不重算数值。
2. **数值计算只实现一次**。算法下沉到统一层，UI 不复制。
3. **每次运行带 `task_id` + 参数快照 + 版本号**。
4. **外部引擎不改源码**。业务逻辑全在适配层。
5. **不跨项目 import**。需要的代码复制进来，不引用外部目录。
6. **实盘默认关闭**，配置开关控制。

---

## 七、数据库关系

### 7.1 表分三类

**I 类 · 原始数据（只更新，不修改）**

| 表名 | 用途 | 更新规则 |
|---|---|---|
| `交易明细` | 盘中分笔（空，暂不用） | 只 INSERT 新行 |
| `概要` | 股票基础档案（pcode / name / 总股本...） | 只 INSERT 新行 |

**II 类 · 原始数据（只更新，不修改）**

| 表名 | 用途 | 说明 |
|---|---|---|
| `日线` | 日 K 数据 | **里面的"交易量"是数据方已用交易明细处理过的** |
| `交易日` | 日历 | — |

**III 类 · 计算结果（不重算，可追加列）**

| 表名 | 用途 | 说明 |
|---|---|---|
| `日均线` | MA60 / TA20 等 | 计算结果，原则上不重算 |
| `日线天数` | 各种间隔天数 | 同上 |

### 7.2 三类表的硬规则

| 类 | 更新规则 | 结构规则 |
|---|---|---|
| **I / II 类**（4 张） | **只 INSERT 新行**，不 UPDATE 旧行 | **不 ALTER**；有问题报错，不静默改 |
| **III 类**（2 张） | 原则上不重算 | **可追加新列** |
| **用户定义**（4 张） | 可覆盖 | 灵活 |

**用户定义表：**

| 表名 | 用途 |
|---|---|
| `基础选股`（原 `Base_Pick基础选股`） | 选股结果 |
| `params` | 参数表（profile / group / key / value / dtype） |
| `wh0916` | 策略元信息（strategy_id / name / type / version / status） |
| `strategy_notes` | 策略备注 |

### 7.3 硬性要求

> **命名 / 单位 / 计算规则** 必须**标识清楚、统一**。

### 7.4 命名/单位/计算规则现状

**已做，但只覆盖"指标层"，未覆盖"表-列层"。**

**已有的（在 `Marver_plus/core/`）**

| 文件 | 内容 | 形态 |
|---|---|---|
| `naming.py` | `NAMED_RULES`（41 条指标）+ `EVAL_RULES`（7 条评价） | Python list + CSV |
| `rules.py` | `BASIC_RULES`（5 条计算原则） | Python list + CSV |

**配套 CSV：**
- `docs/命名规则表.csv`
- `docs/0-basic-计算原则.csv`

**互通机制：**
- `load_named_rules()` / `write_named_rules()`
- `load_basic_rules()` / `write_basic_rules()`

**缺的**

**"表-列"级数据字典**——即每张表每一列的：名称 / 单位 / 来源 / 算法。

**待办，不在本阶段做。**

### 7.5 已知关键表结构

**`基础选股`（12 列，已改）**

```
code / name / feature_code / s01_Eva / s01_reason /
s01_price / s01_mkt_cap / share / mkt_cap / price / exp_return / date
```

**`params`**

```
profile / group_name / key_name / value_str / value_num / value_date / dtype
```

**当前约定**：`profile='s01'` 存全局一套参数（不 per-strategy）。

**`wh0916`**

```
strategy_id / strategy_name / strategy_type / version / status /
params_json / note / create_time / update_time
```

### 7.6 待办（不在本阶段）

| # | 任务 |
|---|---|
| 1 | 补"表-列"级数据字典（I/II/III 类 6 张表逐列定义） |
| 2 | 明确表与表之间的**关系/血缘**（JOIN 逻辑、外键、字段来源） |
| 3 | 确认命名/单位/计算规则，在 Marver_v2 里落在**哪一层**（文档 or 代码常量） |
| 4 | 新项目（Marver_v2）的参数存储（SQLite）与旧 MySQL `params` 的**同步策略** |

---

## 八、版权风险与应对

### 8.1 四个量化库：协议与风险

| 库 | 协议 | 版权/商业风险 |
|---|---|---|
| **Vibe-Trading** | MIT | 宽松。可自由使用、修改、闭源、商用、分发，保留版权声明即可。 |
| **VN.PY** | MIT | 同上。核心可放心用，保留许可声明。 |
| **Backtrader** | GPL-3.0 | 强传染。复制代码或链接分发，衍生作品可能必须 GPL 开源；对外分发需提供源码；商业闭源风险高。 |
| **VectorBT** | Apache 2.0 + Commons Clause | Apache 2.0 本身宽松，但 Commons Clause 禁止把软件本身当商品卖，包括收费 SaaS/托管服务。内部研究、修改可；商业售卖风险高。 |

### 8.2 版权核心原则

- 版权保护**表达**：代码、变量名、注释、结构。
- 不保护**思想**：算法、参数、时序规则、交易逻辑。
- 所以：**借鉴思想/参数可以，复制代码/结构不行。**

### 8.3 应对关键点

1. **只借鉴思想、参数、时序规则**，不复制源码、变量名、注释、目录结构。
2. **干净室操作**：看文档/接口/运行结果的人，不参与写代码；写代码的人只看规格说明。
3. **不直接 import Backtrader 并对外分发**，避免 GPL 链接传染。
4. **商业闭源/SaaS 项目**：避开 Backtrader 代码和 VectorBT 的 Commons Clause 销售限制，优先 MIT/BSD 库或完全自研。
5. **保留独立开发记录**：设计文档、版本历史，证明是独立实现。
6. **内部研究阶段风险低**；一旦对外分发、收费、SaaS，GPL 和 Commons Clause 是红线。
7. **Numba 等工具**：正常调用 `@njit`、`prange` 安全；复制 Numba 源码才有版权风险。

**一句话**：MIT 可放心用；GPL 和 Commons Clause 只可借鉴思想，不可复制、链接分发或商业销售，独立实现是关键。商业项目建议咨询专业律师。

### 8.4 Backtrader 与 VectorBT 的定位

- **Backtrader：对象导航 + 惰性计算，逐根 K 线模拟，适合前测研究、时机判断。**
- **VectorBT：向量化 + Numba，二维数组批量计算，适合大规模回测、参数提取。**
- **两者互补：Backtrader 验证时序，VectorBT 扫描参数。**

### 8.5 Backtrader 时序规则向量化三条

1. **信号延后一根**（`shift(1)`）：第 N 根收盘产生的信号，第 N+1 根开盘才成交，避免未来函数。
2. **指标只用历史**（`rolling`，不用 `center`）：指标只能基于截至当前的数据计算，不能偷看未来。
3. **冲突保守处理**（止损优先，不乐观）：同一根 K 线内多个事件冲突时，默认先触发止损，保守假设。

守住这三条，向量化回测就和逐根模拟一样可靠。

### 8.6 VectorBT 的真实时序机制

> 修正：早前给出的"VectorBT 时序规则向量化三条"是生硬套用 Backtrader 框架的产物，并非 VectorBT 官方或实践中存在的对应规则。以下是其真实的时序处理逻辑。

**1. 信号与执行：不自动延后，需手动 `shift`**

Backtrader 默认将信号延后一根 K 线执行，这是框架内置的行为。但 VectorBT **不会自动做这件事**。维护者 Oleg Polakow 在 Discussion #499 中明确表示：

> "vbt won't postpone order execution to the next bar, it executes what is being fed. If you issued a signal at the very first bar and specified the close price (default), it will execute the signal immediately... If you want it to be logically at 1 and 3, you should **forward shift your signal arrays** (given you're using `from_signals`)."

也就是说，**延后一根是你自己的责任**，不是 VectorBT 的默认行为。如果你不手动 `shift(1)`，信号会在当前 bar 立即以指定价格成交，这直接构成未来函数。

**2. 指标计算：Numba 循环天然只用历史数据**

VectorBT 的底层 Numba 函数在遍历时间序列时，**每个时间点只能访问过去的事件**。Issue #290 中维护者确认：

> "vectorbt uses regular loops to traverse through time-series data; that is, **only past events are available at each point in time**."

这一点是 VectorBT 的**架构保证**，不需要你额外做 `shift` 或 `center=False` 之类的操作。Numba 的逐行遍历天然杜绝了"指标偷看未来"的问题。但需要注意：**如果你自己写指标时用了 `center=True` 或全序列计算再回填**，那就绕过了这个保护，责任在你。

**3. 止损/止盈冲突：由 `ConflictMode` 等参数显式控制**

VectorBT 不像 Backtrader 那样有"默认保守假设"。它通过一组显式参数来管理冲突，而非隐式的优先级规则。`Portfolio.from_signals` 支持以下冲突处理机制：

- **`ConflictMode`**：处理同一 bar 内多个信号冲突
- **`DirectionConflictMode`**：处理多空方向冲突
- **`OppositeEntryMode`**：处理反向入场信号
- **`upon_stop_exit`**：止损退出模式

在 Discussion #516 中，有用户询问同一 tick 内止损触发和入场信号同时发生时的行为，得到的回答是：`from_signals` **严格限制为每个 tick 一个信号**；如果需要多信号处理，必须使用更低层的 `from_order_func`。

换句话说，**VectorBT 不替你做"保守优先"的决策，而是把冲突解决的开关交给你**。你选择什么模式，就得到什么行为。没有默认的"止损优先"。

### 8.7 修正后的对比

| 维度 | Backtrader | VectorBT |
|---|---|---|
| 信号延后 | **框架默认**下一根开盘成交 | **不自动延后**，需手动 `shift` |
| 指标未来函数 | 惰性计算 + 声明与取值分离 | Numba 循环**天然只用历史**，但自写指标需注意 |
| 冲突处理 | 默认**止损优先**（保守假设） | 通过 `ConflictMode` 等参数**显式指定**，无默认保守规则 |

**结论**：Backtrader 的"三条纪律"是它框架强制你遵守的；VectorBT 把时序控制权**交给了你**——信号延后需要手动做，冲突规则需要显式设。它不会替你"守纪律"，而是给你工具，让你自己守。

---

## 九、当前环境状态（接手前必读）

### 工作路径

- **主项目**：`~/Desktop/Marver/`
- **内核参考**：`~/Desktop/quant_code/Marver_plus/`
- **引擎源码**：`~/Desktop/Marver/vendor/`

### 环境切换注意

- `source ~/.zshrc` → **退回 base**（conda 环境被重置）
- 每次开工先 `conda activate ~/Desktop/Marver/envs/main` 或 `envs/agent`
- `which python` 确认路径

### 环境残留（可忽略）

- `~/Desktop/quant_code/envs/`（旧 bt / vbt，可删）
- `~/Desktop/quant_code/` 下的旧源码（作为备份）

---

## 十、衔接指引（给下一个 AI）

### 接手前必读

1. 本文档（顶层）
2. `~/Desktop/Marver/` 目录现状
3. 前一份对话总结（如没有，本文档第二节足够）

### 用户偏好（重要）

- **一次一步**，不要多方案
- **先问清需求**，再动手
- **不推测**，不确定就停
- **代码最小可验证**
- **不写伪代码**

### 每次开工先确认

```
1. 当前在哪个 env？
2. 上一轮做到哪？
3. 这一轮目标是什么？
```

### 遇到分歧

**停下来问，别猜。** 用户会用"一个个说"、"先想清楚"来纠正。

---

（完）
```

---
