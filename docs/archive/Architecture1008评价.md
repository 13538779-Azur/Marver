# Marver_v2 架构文档评审意见

> 评审对象：`Architecture1008.md`
> 评审视角：把文档当成"能跑起来的东西"来看，而不是"能读懂的说明"。
> 结论先行：**方向对、结构全，但示例代码里有会直接报错的 bug，契约也留了几个大洞。先把契约定死、工厂改对、适配器改到真能跑，再谈扩展。**

---

## 一、总体评价

**做对的地方：**
- 分层清晰：Agent / Runner / Strategy / Adapter / Engine，职责边界写得明确
- 用契约（signal_df / 统一结果字典）解耦策略和引擎，思路正确
- 禁止跨项目 import、外部引擎不改源码、实盘默认关闭——这三条约束都是血泪经验
- 把 task_id、参数快照、日志绑定设计进去，可复现性好
- 有 Todo、有 Demo、有排期，能落地

**需要修的地方：**
- 示例代码里有几个会直接让 demo 跑不通的 bug（工厂循环 import、backtrader 时间索引、vnpy API 误用）
- 契约留了洞：`pos` 语义、`trade_records` schema、`execution_lag` 没定死
- 缺数据层设计、缺异常/结果持久化、缺引擎能力声明
- vnpy 和 vectorbt 塞同一个环境，后面必然冲突

下面按优先级逐条说。

---

## 二、P0｜必须修的错误（会直接报错）

### 2.1 策略/引擎工厂的循环 import

**问题代码：**

```python
# strategies/factory.py
from .marver_strategy import MarverStrategy
from .demo_ma_strategy import DemoMaStrategy

@register_strategy
class DemoMaStrategy(DemoMaStrategy):   # ← 同名类重定义，语义混乱
    pass
```

```python
# strategies/demo_momentum.py
from .factory import register_strategy   # ← 反向导入，循环依赖
```

factory 导入策略文件 → 策略文件导入 factory，Python 会抛 `ImportError` 或拿到半初始化模块。

**正确做法：注册器独立，`__init__.py` 触发注册。**

```
strategies/
├── registry.py          # 只放 register_strategy / STRATEGY_REGISTRY
├── base.py
├── marver_strategy.py
├── demo_ma_strategy.py
├── demo_momentum.py
└── __init__.py          # 只做 import 触发注册，不写别的
```

```python
# strategies/registry.py
STRATEGY_REGISTRY: dict[str, type] = {}

def register_strategy(cls):
    STRATEGY_REGISTRY[cls.__name__] = cls
    return cls

def get_strategy_class(name: str):
    if name not in STRATEGY_REGISTRY:
        raise KeyError(f"策略不存在: {name}, 可用: {list(STRATEGY_REGISTRY)}")
    return STRATEGY_REGISTRY[name]
```

```python
# strategies/__init__.py
from . import marver_strategy      # noqa
from . import demo_ma_strategy     # noqa
from . import demo_momentum        # noqa
```

```python
# strategies/demo_momentum.py
from .base import BaseStrategy
from .registry import register_strategy

@register_strategy
class DemoMomentumStrategy(BaseStrategy):
    ...
```

引擎工厂同样处理。**核心原则：registry 不 import 任何具体实现，`__init__.py` 负责触发注册。**

---

### 2.2 `class X(X): pass` 是错误写法

```python
@register_strategy
class DemoMaStrategy(DemoMaStrategy):
    pass
```

这不是"重新注册"，而是**新建一个同名子类**，父类指向同一个名字。能跑但语义误导，`isinstance` 和 pickle 都会出问题。**注册装饰器只应加在首次定义类的地方。**

---

### 2.3 backtrader 适配器的真实 bug

```python
dt = self.datas[0].datetime.date(0)
try:
    target_pos = self.target_pos_series.loc[pd.Timestamp(dt)]
except KeyError:
    return
```

**问题点：**
- `signal_df.index` 若带时分秒，`pd.Timestamp(date)` 对不上 → 全部 `KeyError` → 一笔交易都不做
- `ana_returns.get("rnorm100")` 不是总收益，是归一化对数收益率×100
- Backtrader 的 drawdown 是负数百分比，`/-100` 反而变正数，UI 会显示成"回撤 +12%"
- `equity_curve = pd.Series(dtype="float64")` 空占位，UI 画图直接崩
- `int((value * target_pos) / price)` 没做整手取整，A 股应 `// 100 * 100`

**修法参考：**

```python
class _SignalOnlyStrategy(bt.Strategy):
    params = (("signal_df", None),)

    def __init__(self):
        self.signal_df = self.p.signal_df
        self.equity_log: list[tuple[pd.Timestamp, float]] = []

    def next(self):
        ts = pd.Timestamp(self.datas[0].datetime.datetime(0))
        self.equity_log.append((ts, self.broker.getvalue()))

        if ts not in self.signal_df.index:
            return
        target_pos = float(self.signal_df.loc[ts, "pos"])
        value = self.broker.getvalue()
        price = self.data.close[0]
        # A股整手；其它市场用 config["min_lot"]
        target_size = int((value * target_pos) // (price * 100)) * 100
        self.order_target_size(target=target_size)
```

总收益和回撤都从 `broker` 直接算：

```python
final_value = cerebro.broker.getvalue()
total_return = final_value / initial_cash - 1
equity_curve = pd.Series(
    [v for _, v in strat.equity_log],
    index=[t for t, _ in strat.equity_log],
)
```

---

### 2.4 vnpy 适配器的根本问题

**问题一：把 DataFrame 塞进 setting**

```python
self.signal_df = setting["signal_df"]   # ← vnpy 会尝试序列化 setting
```

vnpy 的 `setting` 设计是 JSON 可序列化的参数字典，塞 DataFrame 序列化时会炸。

**问题二：`BacktesterEngine().add_strategy()` + `on_bar()` 不是 vnpy 官方 API**

vnpy 回测要走 `BacktestingEngine`，它自己加载数据、跑事件循环。手动喂 bar 会绕过撮合、日志、统计模块。

**问题三：`set_target_volume(target_pos * 100)` 隐含写死合约乘数**

`* 100` 是任意假设（A股1手=100股），应该从 `config["contract_size"]` 读。

**问题四：适配器硬依赖全局配置**

```python
from config.settings import cfg
```

单测适配器要 mock 全局配置，违背解耦。

**建议：vnpy 回测和实盘拆成两个类，不要用 `if ENABLE_REAL_TRADE` 分支。**

```python
class VnpyBacktestAdapter(BaseEngineAdapter):
    name = "vnpy"
    capabilities = {"backtest"}

    def run_backtest(self, df, signal_df, config): ...

class VnpyLiveAdapter(BaseEngineAdapter):
    name = "vnpy_live"
    capabilities = {"live", "paper"}

    def run_live(self, spec): ...   # 输入契约本来就不同
```

回测和实盘的输入契约不同（一个吃 signal_df，一个吃实时状态），硬塞进一个 `run_backtest()` 只会越来越乱。

**vnpy 应该独立进程**：依赖重（PyQt、gateway、C++扩展），与 vectorbt 塞同一环境冲突概率极高。适配器对 vnpy 应定位为"远程调用客户端"，而不是"库封装"。

---

## 三、P0｜契约设计（现在不定，后面越改越贵）

### 3.1 `signal_df` 的 `pos` 语义必须写死

当前文档说"pos 优先级高于 entry/exit"，但没定义：

| 问题 | 需明确 |
|---|---|
| `pos` 是目标仓位还是仓位变化？ | vectorbt `size=` 是每笔大小，不是目标仓位 |
| 做空怎么表示？ | 现在只有 0~1，没负数 |
| `pos` 变了但没触发 entry/exit 怎么办？ | 例如 0.5 → 0.8 |
| `entry=True` 但 `pos=0.5`，按谁执行？ | 冲突规则 |
| 撮合时点？ | t 收盘信号，t+1 开盘成交还是 t+1 收盘？ |

**建议写死：**

```
signal_df 契约：
- 索引：与输入 K 线 df 完全对齐（DatetimeIndex，升序，无重复）
- 字段：
    pos: float, 目标仓位序列
         - t 时刻的值表示 "t 收盘后持仓占净值比例"
         - 0 <= pos <= 1 多头；-1 <= pos < 0 空头（引擎不支持则报错）
         - pos 与前一根不同 → 视为调仓信号
    entry/exit: bool, 仅作参考/兼容，引擎优先用 pos 差分
- 严禁同一根 bar 上 entry=True 且 exit=True
- 严禁前视：t 时刻信号只能用到 t 及之前的数据
- 撮合时点由 config["execution_lag"] 显式声明，默认 1（下一根 bar）
```

**不写清这条，同一个 signal_df 在 vectorbt 和 backtrader 上结果差 2 倍都是可能的。**

---

### 3.2 `backtest_config` 缺关键字段

当前只有 `initial_cash / fees / slippage`，至少要补：

```python
{
    "symbol": "SH600000",
    "freq": "1d",
    "timezone": "Asia/Shanghai",
    "execution_lag": 1,           # 信号后第 N 根 bar 成交
    "execution_price": "open",    # open / close / vwap
    "initial_cash": 100000,
    "fees": 0.0005,               # 或 {"open": , "close": }
    "slippage": 0.001,
    "leverage": 1.0,
    "contract_size": 1,           # 股票=1，期货按合约
    "min_lot": 100,               # A股 100 股整手
    "max_pos_pct": 1.0,
    "engine_specific": {},        # 引擎私有配置隔离在这里
}
```

---

### 3.3 回测结果字典缺字段

```python
{
    "task_id": "...",
    "engine": "vectorbt",         # ★ 必须
    "strategy_name": "...",       # ★ 必须
    "start": "...", "end": "...", # ★ 必须
    "total_return": 0.23,
    "annual_return": 0.15,        # ★ 常用
    "max_drawdown": -0.12,        # 约定负数，写死
    "sharpe": 1.45,
    "sortino": ...,               # 可选
    "calmar": ...,
    "win_rate": 0.58,
    "total_trades": 42,           # ★ 不要只靠 len(trade_records)
    "equity_curve": pd.Series,    # ★ 索引必须与 df.index 对齐
    "trade_records": [...],       # schema 见下
    "config": {...},
    "warnings": [...],            # ★ 引擎差异/降级提示
    "engine_meta": {...},         # 引擎版本、耗时、原始文件路径
}
```

**`trade_records` 字段也要定死**（否则三引擎各返回各的，UI 又要分支判断）：

```python
{
    "entry_time": pd.Timestamp,
    "exit_time": pd.Timestamp,
    "symbol": str,
    "side": "long" | "short",
    "size": float,
    "entry_price": float,
    "exit_price": float,
    "pnl": float,
    "pnl_pct": float,
    "commission": float,
}
```

---

### 3.4 缺 `EngineAdapter.capabilities`

```python
class BaseEngineAdapter(ABC):
    name: str
    capabilities: set[str]   # {"backtest", "live", "optimize", "short", "futures"}
```

上层就能提前校验：想做空但引擎不支持 → 直接报错，而不是回测跑完发现全是 0 收益。

---

## 四、P1｜架构层面建议

### 4.1 runner 太薄，撑不住后面

现在 `run_task` 只做 4 件事。至少要补：

- **异常包装**：每个阶段独立 try，写日志带 task_id，返回结构化 `error` 字段
- **结果持久化**：写 `data/results/{task_id}/`，UI/Agent 从路径读，不必每次重跑
- **结果校验**：适配器返回字典缺 key / 类型错 → 早失败
- **异步化预留**：接口设计成 `submit_task() -> task_id` + `get_task_result(task_id)`，哪怕现在同步实现。Agent 后面一定要并发跑多个回测
- **数据加载入口**：不要在 runner 外让调用方自己传 df，应统一 data loader

```python
# runner.py 建议签名
def submit_task(strategy_name: str, engine_name: str,
                params: dict, backtest_config: dict,
                data_spec: dict) -> str:
    """返回 task_id，立刻返回；后台执行"""
    ...

def get_task_result(task_id: str) -> dict | None:
    """查状态与结果；未完成返回 None 或 {"status": "running"}"""
    ...
```

---

### 4.2 数据层设计缺失

文档 `data/` 只说了 cache/results/logs，没说数据怎么进来、怎么缓存、怎么标准化。**这是最容易出 bug 的地方。**

```
data/
├── raw/                    # 原始下载（按 source/symbol/freq 分目录）
├── processed/              # 复权后、对齐后的标准 parquet
├── cache/                  # 中间计算结果
└── results/{task_id}/      # 回测产物
```

缓存键：`{source}_{symbol}_{freq}_{adjust}_{start}_{end}_{asof}.parquet`

**一条铁律：引擎适配器永远不自己下载数据，只接受标准 df。**

---

### 4.3 vnpy 独立进程

- backtrader / vectorbt：同进程或子进程
- vnpy：**独立 Python 环境 + 独立进程**，通过 ZeroMQ / REST / 文件 IPC 通信

现在文档把 vnpy 当普通库 `from vnpy_ctastrategy import ...` 直接 import，后面打包成 py2app 会非常痛苦。

---

### 4.4 Agent 工具层缺"权限"与"确认"

`tool_run_backtest` 无所谓，但 `tool_deploy_live` 这类必须**人工确认**。

```python
@register_tool(requires_confirmation=True, danger_level="high")
def tool_deploy_live(...): ...
```

Agent 想调高危工具时，runner 层拦截，等 UI 确认。**不要相信 LLM 判断"这次是不是真的要下单"。**

---

## 五、P2｜文档本身的组织问题

1. **C1~C4 示例代码太长**，建议拆到 `docs/examples/`，文档里只留接口签名和一句说明
2. **契约（第七章）应放最前面**，放最后读者容易忽略。建议：契约 → 架构 → 模块职责 → 示例
3. **风险清单太稀**，只列了 5 条。真正会踩的坑至少还有：
   - 前视偏差
   - 复权方式不一致（前复权/后复权/不复权）
   - 时区 / 交易日历不一致
   - 引擎默认手续费模型差异
   - 做空/杠杆语义差异
   - NaN / 停牌处理差异
   - 内存爆炸（vectorbt 参数扫描）
4. **没写 Python 版本与依赖管理**（poetry / uv / pip-tools），也没说三个 vendored 引擎怎么装。建议：

```toml
# pyproject.toml
[project]
name = "marver_v2"
requires-python = ">=3.10,<3.12"

[project.optional-dependencies]
vectorbt   = ["vectorbt>=0.26"]
backtrader = ["backtrader>=1.9"]
vnpy       = ["vnpy>=3.0", "vnpy_ctastrategy", "vnpy_ctabacktester"]
agent      = ["openai", "langchain"]
all        = ["marver_v2[vectorbt,backtrader,agent]"]
```

**注意 vnpy 单独一个 extras，不要和 vectorbt 装同一个默认环境。**

5. **`Marver` / `Maver` 拼写不统一**，路径 `/Desktop/Marver` 和项目名 `Marver_v2` 要跟实际目录一致

---

## 六、P0｜修订后的核心契约（可直接复制进项目）

建议新建 `core/contracts.py`：

```python
# core/contracts.py
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Protocol
import pandas as pd

# ---------- 策略契约 ----------
class BaseStrategy(ABC):
    """
    输入：标准K线 df，DatetimeIndex，字段 open/high/low/close/volume
    输出：signal_df，同索引，字段 pos / entry / exit
    """

    @abstractmethod
    def run(self, df: pd.DataFrame, params: dict) -> pd.DataFrame: ...


# ---------- 引擎适配器契约 ----------
class BaseEngineAdapter(ABC):
    name: str = ""
    capabilities: set[str] = set()   # {"backtest", "live", "short", ...}

    @abstractmethod
    def run_backtest(self, df: pd.DataFrame, signal_df: pd.DataFrame,
                     config: dict) -> dict: ...


# ---------- 回测结果契约 ----------
REQUIRED_RESULT_KEYS = {
    "task_id", "engine", "strategy_name", "start", "end",
    "total_return", "annual_return", "max_drawdown", "sharpe",
    "win_rate", "total_trades", "equity_curve", "trade_records",
    "config", "warnings", "engine_meta",
}

def validate_result(result: dict) -> None:
    missing = REQUIRED_RESULT_KEYS - result.keys()
    if missing:
        raise ValueError(f"回测结果缺字段: {missing}")
    if not isinstance(result["equity_curve"], pd.Series):
        raise TypeError("equity_curve 必须是 pd.Series")
```

---

## 七、落地优先级（建议顺序）

| 优先级 | 任务 | 说明 |
|---|---|---|
| **P0** | 修工厂循环 import | 否则 demo 跑不起来 |
| **P0** | 修 backtrader 适配器 bug | 时间索引 / 总收益 / 回撤符号 |
| **P0** | 明确 signal_df 语义 | 定死 pos / execution_lag |
| **P0** | 定义完整 backtest_config / result schema | 写进 `core/contracts.py` |
| **P1** | runner 加错误处理、结果持久化、异步接口 | 保留字段 engine / strategy / start / end |
| **P1** | vnpy 拆回测/实盘两个类 + 独立进程方案 | 哪怕先跑通子进程调用 |
| **P1** | 数据层标准化（parquet + 缓存键） | 引擎适配器不下载数据 |
| **P2** | Agent 工具权限/确认机制 | 高危工具必须人工确认 |
| **P2** | 拆文档、补风险清单、统一依赖管理 | pyproject.toml 分 extras |
| **P3** | 补一致性测试 | 同一 signal_df 跑多引擎对比 |

---

## 八、一句话总结

**豆包这份文档结构完整、方向正确，但示例代码里藏了几个会直接让 demo 跑不通的 bug（工厂循环 import、backtrader 时间索引、vnpy API 误用），契约也留了 `pos` 语义、`trade_records` schema、`execution_lag` 这几个大洞。**

**"能写出来"和"能跑起来"之间还有一段距离。建议顺序：先把契约写死（core/contracts.py）、把工厂改对、把 backtrader/vnpy 适配器改到真能跑，再谈扩展。别急着按文档一次性全写完。**

---

*文档整理时间：2026-10-08*
*下一步建议：A. 直接生成 `core/contracts.py` 骨架  B. 生成修好 bug 的 `vectorbt_adapter.py` + `backtrader_adapter.py` 完整版*