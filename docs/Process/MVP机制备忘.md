# 文档二：`MVP机制备忘.md`

```markdown
# Marver MVP 机制备忘

> 用途：程序化前的机制总纲。
> 更新：2026-10-14
> 原则：只写机制，不写实现细节。

---

## 一、目录结构

```
~/Desktop/Marver/
├── core/                    基础设施
│   ├── loader.py            数据读写（两区块）
│   ├── output.py            输出管理
│   ├── config.py            连接信息、表名
│   └── paths.py             文件路径
├── strategy/                Task 层
│   ├── runner.py            总调度
│   ├── Task0_GainEvaluate/  GE 收益评估
│   ├── Task1_BasePick/       T1 初选
│   ├── Task2_ShapeClass/     T2 形态分类
│   ├── Task3_StageDivide/    T3 D0前分析
│   ├── Task4_D0After/        T4 D0后分析
│   └── Task5_Overall/        T5 整体调整
├── data/
│   └── Run_ID/               变更清单 + 统计
│       ├── R_261014_0109.json
│       └── R_261014_0109_stats.json
└── docs/                     文档
```

**根目录只有目录，没有代码文件。**

---

## 二、Task 内部（4 文件）

```
TaskN_XXX/
├── __init__.py          调度：跳过判断 → 读 → 算 → 落盘 → 传
├── Manifest_T{N}.py     接口声明（输入 / 输出 / time_range / trigger）
├── Strategy_T{N}.py     算法 + 判定
└── Params_T{N}.py       声明 + 默认值（值不硬编码）
```

**文件命名规则**：`{类型}_T{num}.py`，`{num}` 从文件夹名 `Task{num}_XXX` 提取。

---

## 三、数据库表

| 表 | 角色 |
|---|---|
| `User_base` | 一股一行，主数据表（含原始 + 中间 + 结果） |
| `User_daily` | 一股多行，时间序列 |
| `概要` / `日线` / `日均线` / `交易日` / `日线天数` | 源表，只读 |
| `params` | 参数表（profile 区分） |

---

## 四、参数分层（硬规则）

```
Params_T{N}.py    声明（键名 / 类型 / 说明）+ 默认值
params 表         实际值（按 profile 区分）
                  profile = T1_v1 / T1_v2 / ...

读参数：
  库里有（按 profile）→ 用库里的
  库里没有           → 用 Params_T{N}.py 的默认值

硬规则：参数值不进代码。
```

---

## 五、变更清单机制

### 5.1 每次跑生成

```
data/Run_ID/R_<YYMMDD>_<HHMM>.json

内容：
{
  "时间": "...",
  "取值范围": "2025-06-01 ~ end",
  "任务hash": {
    "GE": {"params": "xxx", "strategy": "yyy"},
    "T1": {"params": "xxx", "strategy": "yyy"},
    ...
  }
}
```

**只存 hash，不存值。**

### 5.2 跳过判断

```
每 Task 开头：
  比对 上次 hash vs 本次 hash
  相同 + 输出有值 + 上游没跑 → 跳过
  不同 / 输出为空 / 上游跑了  → 执行
```

**三个条件（任一触发就跑）：**
1. 自己参数 hash 变了
2. 自己策略 hash 变了
3. 上游 Task 跑了（在 `ctx["ran_tasks"]` 里）

### 5.3 核心价值

- 重复跑（没变） → 全跳过
- 改参数 → 从该 Task 起往下跑
- 切参数对比 → 快照文件独立留存

---

## 六、数据读取机制

### 6.1 四级缓存

```
① CTX（内存，本次运行）
   ├─ 有 → 直接用
   └─ 没有 → ② User_base（一股一行）
              ├─ 有 → 直接用
              └─ 没有 → ③ User_daily（一股多行）
                         ├─ 有 → 直接用
                         └─ 没有 → ④ 源表（只读）
                                    └─ 计算
                                        → 写回 ③
                                        → 再写回 ②
```

**ctx 内容**：list（名单）+ 字段（值）+ 时间范围。

### 6.2 时间范围

- **一个范围**：`2025-06-01 ~ end`
- 存 `ctx["time_range"] = {"start": "...", "end": "..."}`
- User_daily 读取按此过滤

### 6.3 loader 接口

| 函数 | 作用 |
|---|---|
| `get_user_daily()` | 一次读全，模块级缓存 |
| `get_field(ctx, fields, ...)` | 四级缓存取数 |
| `init_userbase()` | 初始化 User_base |
| `load_user_daily()` | 按需装载 |

---

## 七、runner 机制

```
run_pipeline(ctx=None, time_range=None, until=None)
  ↓
init_userbase()
load_user_daily()
  ↓
discover()           # 扫 strategy/Task*
all_tasks()          # 按 TASK_ORDER
  ↓
until 过滤（可选）
  ↓
gen_run_id()
_build_changes()     # 收集 hash → cur
load_last_run_changes()
save_run_changes()
  ↓
ctx = {run_id, time_range, cur_snapshot, last_snapshot, ran_tasks}
  ↓
for t in tasks:
    out = t.run(ctx)
    skipped = out.pop("_skipped", False)
    ctx.update(out)
    if not skipped: ran_tasks.add(t.TASK_NAME)
    _trigger_g0_suffix(...)   # GE_t1 触发（暂关）
  ↓
run_stats(ctx)       # 统计落盘
```

### until 语义

```
run_pipeline(until="T1")  → 只跑 GE + T1
run_pipeline()            → 全跑
```

### GE 后缀触发（暂关）

- T1 的 Manifest 声明 `trigger_g0_suffix` → T1 跑完触发 GE 算 GE_t1
- **当前不触发**，因为 T1 只做分类，不产生新池子收益

---

## 八、职责边界

| 模块 | 管什么 | 不管什么 |
|---|---|---|
| runner | 排流程、注入变更清单、统计 | 数据、算法 |
| loader | 数据读写、缓存、变更文件 | 业务逻辑 |
| output | 读 Manifest 建列 + 写库 | 计算 |
| Task | 任务边界、调度 | 算法、值 |
| Strategy | 算法 + 判定 | 具体值 |
| Params | 声明 + 默认值 | 逻辑、实际值 |

---

## 九、字段命名规则

**全后缀：先说是什么 + 步骤后缀。**

```
是什么：
  GE              收益评价
  Cum             累计涨幅
  D_start / D_end 起点日 / 终点日
  W_dstart_lo/hi  起点窗口
  W_range_lo/hi   计算范围窗口
  close_D_start   起点日收盘价
  close_D_end     终点日收盘价
  mkt_cap_D_start 起点日市值
  i               间隔天数
  Eva             分类标签

步骤后缀：
  t0  T0 步骤
  t1  T1 步骤
  ...

例：
  GE_t0 / Cum_t0 / D_start_t0 / close_D_start_t0
  GE_t1 / Cum_t1 / ...
  Eva_t1
```

**注意**：`GE` 不是步骤，是"收益评估"这个任务名；`t0` 才是步骤后缀。

---

## 十、Task 链

```
GE   收益评估    全池 → S/A/B/C/D
T1   初选        Sat/R1/R2/R3/MisR/NotS
T2   形态分类    U/S/A/B/C/NotS
T3   D0前分析    D2 / PD0~PD3
T4   D0后分析    信号 A/B/D
T5   整体调整    待补
```

### T1 分类逻辑（6 类）

```
Sat  = C1 ∧ C2 ∧ C3
R1   = RC1 ∧ ¬C1 ∧ C2 ∧ C3
R2   = RC2 ∧ ¬C2 ∧ C1 ∧ C3
R3   = RC3 ∧ ¬C3 ∧ C1 ∧ C2
MisR = C1 ∧ (RC2∧¬C2) ∧ (RC3∧¬C3)
     ∨ C2 ∧ (RC1∧¬C1) ∧ (RC3∧¬C3)
NotS = 其他
```

**参数**：24 个（C1/RC1/C2/RC2/C3/RC3 各 4 个：下限开闭 / 下限值 / 上限值 / 上限开闭）

---

## 十一、增加新策略 / 新步骤 / 并行策略

### 新增 Task

| 要改 | 改什么 |
|---|---|
| 新建 | `TaskN_XXX/` + 4 文件 |
| runner | 不用改 |
| 其他 | 不用改 |

### 新增小步骤（串行）

改 `__init__.py` 的 `run()`。产出新字段则加 Manifest。

### 新增并行策略

新增 `Strategy_T{N}_fNN.py` + `Params_T{N}_fNN.py`，`__init__.py` 调度。

---

## 十二、改东西时同步哪些文件

| 改什么 | 同步 |
|---|---|
| 参数值 | 改 params 表（profile） |
| 算法 | `Strategy_T{N}.py`（hash 变，自动重跑） |
| 新增输出字段 | Manifest + `__init__.py` |
| 新增数据依赖 | Manifest + `__init__.py` + loader |
| 改 Task 顺序 | `TASK_ORDER` + 检查上下游 |

**通用检查清单**：
```
□ Task 的 __init__.py
□ Manifest
□ Strategy
□ Params
□ 变更清单结构
□ 下游 Task 的输入
```

---

## 十三、统计机制

`run_stats(ctx)` 在 runner 尾部调用。

- 单字段分布：所有分类字段（`_Eva / _type` 结尾，`GE_t* / Eva_*` 开头）
- 交叉分布：各分类字段 × 所有 `GE_t*`
- 落盘：`data/Run_ID/<run_id>_stats.json`

---

## 十四、清理中间结果

MVP 阶段手动：

```sql
UPDATE User_base SET T2_Eva=NULL, T2_i=NULL, ...;
```

将来：
- `clean_task("T2")` 读 Manifest.outputs 批量置空
- 只置空，不 DROP COLUMN

---

## 十五、待补 / 待改

| # | 项 | 优先级 |
|---|---|---|
| 1 | T1 参数落库（profile） | 高 |
| 2 | params 表读写接口接进 Task | 高 |
| 3 | T2~T4 跳过判断加全（现在只有 T1 有） | 高 |
| 4 | T2~T4 字段改名（对齐全后缀规则） | 中 |
| 5 | GE_t1 触发重新打开（T1 有池子变化时） | 中 |
| 6 | 参数均衡器（统一入口 + 参数文件 + 命令行覆盖） | 中 |
| 7 | 树状分流图 / 可视化看板 | 中 |
| 8 | 对比机制（字段级 → 步骤级 → 运行级） | 中 |
| 9 | 总纲模块化（`core/mechanic.py`） | 低 |
| 10 | 字段注册表 | 低 |

---

## 十六、挂起备忘项

- 自动后缀（动态生成字段名）
- 增加改名映射
- 命名与计算规则单独文档
- `find_last_d0x` numpy 提速
- env 绑定项目
- 失败回滚

---

（完）
```

---

存哪：

- `~/Desktop/Marver/docs/Architecture.md`
- `~/Desktop/Marver/docs/MVP机制备忘.md`
