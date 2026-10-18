# Marver_v2 项目架构设计文档
> 项目路径：`/Desktop/Marver
> 目标：整合多种策略 + Agent调度 + 多回测/实盘引擎适配，复用历史项目资产，实现策略与引擎完全解耦。
> 现有外部资产：
> - `Marver_plus`：旧项目，复用 参数管理、UI可视化的思路
> - `Vibe‑Trading‑main`：抽取Agent核心逻辑，不直接整体引用
> - `backtrader-master / vnpy / vectorbt‑master`：外部回测&实盘引擎+策略基、测试实例，仅作为依赖库，禁止修改源码

## 一、目录结构设计
```
Marver_v2/
├── agent/                       # 从Vibe‑Trading抽取的Agent模块（剔除web/desktop无关代码）
│   ├── tools/                   # Agent自定义工具注册：运行回测、读取参数、导出报告、切换引擎
│   └── core.py                  # Agent核心调度、LLM调用、记忆模块
├── engines/
│   ├── adapters/
│   │   ├── backtrader_adapter.py
│   │   ├── vnpy_adapter.py
│   │   ├── vectorbt_adapter.py
│   │   └── vibe_adapter.py
│   └── base.py                  # 【关键】适配器抽象基类，统一所有适配器对外接口
├── strategies/
│   ├── base.py                  # 【关键】策略抽象基类，强制统一输入输出 signal_df
│   ├── marver_strategy.py       # 移植Marver自研选股策略
│   └── xxx_strategy.py          # 其他扩展策略
├── params/                      # 参数管理层，复用Marver_plus逻辑
│   ├── db.py                    # SQLite存储参数、task_id、配置快照
│   └── snapshot.py              # 参数导出为JSON快照
├── ui/                          # 复用Marver_plus可视化界面
├── data/
│   ├── cache/                   # K线行情缓存
│   ├── results/                 # 回测结果输出
│   └── logs/                    # 运行日志，全部关联task_id
├── config/                      # 配置目录：大模型密钥、数据库路径、实盘开关
├── runner.py                    # 顶层统一任务编排入口，Agent与UI均调用本模块
└── README.md
```

## 二、数据流架构
### 架构流程图
```
┌────────────────────────────┐
│ 双入口：                     │
│ ① Agent(本项目agent/)        │
│ ② UI(本项目ui/)             │
└───────────┬────────────────┘
            │提交任务：策略名称 + 参数 + 指定回测引擎
            ▼
┌────────────────────────────┐
│ runner.py 任务编排层        │
│ 1.生成/读取task_id任务标识  │
│ 2.保存参数快照至params库    │
│ 3.调用strategies生成signal_df│
└───────┬────────────────────┘
        │输出统一信号signal_df
        │字段：entry、exit、pos
        ▼
┌────────────────────────────┐
│ engines/adapters 适配器层   │
│ 1.将统一signal_df翻译为对应引擎输入格式 │
│ 2.调用外部回测/实盘引擎执行 │
│ 3.将不同引擎返回结果归一化为统一绩效字典 │
└───┬──────┬───────┬─────────┘
    ▼      ▼       ▼
backtrader vectorbt vnpy
                  │
                  ├─▶ 模式A：模拟回测
                  └─▶ 模式B：实盘交易员（配置开关控制，默认关闭）
```

### 重要约束
1. Agent**不引用外部文件夹 `Vibe‑Trading‑main`**，只把需要的核心逻辑拷贝至本项目`agent/`，丢弃web前端、桌面端、内置回测等无关代码，避免路径依赖，保证打包后正常运行。
2. `strategies`只负责输出标准信号`signal_df`，**不做任何撮合、资金计算逻辑**。
3. `adapters`只做格式翻译、调用外部引擎、归一化回测结果；**禁止在适配器内写策略业务逻辑**。
4. 外部引擎（vnpy/vectorbt/backtrader）作为第三方依赖，**不修改其源码**，全部通过适配器封装调用。

## 三、核心模块职责定义
### 1. agent 模块
仅抽取Vibe‑Trading三类核心能力，其余全部剔除：
1. LLM思考与调用逻辑
2. 工具注册框架，支持大模型调用内部函数（运行回测、修改参数、导出报告）
3. Agent记忆模块

> 禁止：直接复用Vibe‑Trading的Web、Desktop、原有内置回测代码。

### 2. engines 适配器层
- `base.py`：抽象基类，强制所有适配器实现统一方法：`run_backtest()`，入参统一，返回的回测绩效结果字典格式统一。
- 每个适配器负责：
  1. 将上层传来的`signal_df`转换为对应引擎需要的数据结构；
  2. 调用第三方引擎执行回测/模拟；
  3. 把各个引擎五花八门的输出，转换为上层统一的绩效结果；
- `vnpy_adapter`内置开关，区分**模拟回测模式 / 实盘交易模式**，配置文件控制，默认禁用实盘，防止误下单。

### 3. strategies 策略层
- `base.py`策略抽象基类，强制输入：K线DataFrame（open/high/low/close/volume），输出：信号DataFrame`signal_df(entry,exit,pos)`。
- 自研Marver选股策略移植到此目录，所有策略输出格式统一，不感知底层用哪个回测引擎。

### 4. params 参数管理
继承Marver原有规则：
1. 每一次任务运行分配唯一`task_id`；
2. 参数存入SQLite，同时支持导出JSON配置快照；
3. 日志、回测结果文件全部关联`task_id`，方便追溯；
4. UI只负责展示和修改参数，**不实现任何业务计算逻辑，计算全部下沉到strategies/engines**。

### 5. runner.py 顶层编排
作为唯一任务入口，Agent和UI都调用`runner.py`，职责：
1. task_id生成、参数快照持久化；
2. 根据任务配置加载指定策略；
3. 将策略输出信号交给对应的适配器；
4. 返回归一化回测结果给上层（Agent/UI）。

### 6. ui界面层
复用Marver_plus界面代码，严格遵守铁律：
> UI只做三件事：输入、触发任务、展示结果；不复制业务计算代码。

## 四、风险点与注意事项
1. **数据格式差异**：vectorbt / backtrader / vnpy 在时间索引、K线字段上格式各不相同，格式转换全部交给适配器处理，上层策略只维护一套标准K线DataFrame。
2. **实盘安全**：vnpy实盘必须配置开关，开发调试默认运行模拟回测模式。
3. **不要跨项目import**：禁止Marver_v2直接import外部`Vibe‑Trading‑main`目录下代码，打包、迁移环境极易报错。
4. **职责隔离**
    - 策略：只产生买卖仓位信号；
    - 适配器：翻译信号，调用引擎，归一化结果；
    - 引擎：负责撮合、资金模拟、实盘交易。

## 五、后续落地顺序
1. 搭建目录骨架，编写`engines/base.py`、`strategies/base.py`抽象基类样板；
2. 移植Marver自研策略到`strategies/`，保证输出标准`signal_df`；
3. 实现`runner.py`基础编排逻辑；
4. 逐个开发适配器，先做vectorbt、backtrader，后做vnpy；
5. 抽取Vibe‑Trading核心Agent代码放入`agent/`，注册自定义工具；
6. UI对接`runner.py`；
7. 完善params参数快照、task_id、日志系统。

## 六、核心基类样板代码
### 6.1 strategies/base.py 策略抽象基类
规定所有策略统一输入输出契约，所有自定义策略继承此类。
```python
from abc import ABC, abstractmethod
import pandas as pd

class BaseStrategy(ABC):
    """
    统一策略基类
    输入：标准K线DataFrame: open,high,low,close,volume，DatetimeIndex
    输出：signal_df，字段 entry(bool), exit(bool), pos(float 0~1)
    """

    @abstractmethod
    def run(self, df: pd.DataFrame, params: dict) -> pd.DataFrame:
        """
        :param df: K线数据，时间索引
        :param params: 参数字典，由params模块读取
        :return: signal_df: 同df索引，包含 entry / exit / pos
        """
        pass
```

示例实现（strategies/marver_strategy.py）
```python
from .base import BaseStrategy
import pandas as pd

class MarverStrategy(BaseStrategy):
    def run(self, df: pd.DataFrame, params: dict) -> pd.DataFrame:
        signal_df = pd.DataFrame(index=df.index)
        signal_df["entry"] = False
        signal_df["exit"] = False
        signal_df["pos"] = 0.0

        # 这里移植你Marver选股业务逻辑
        # ...你的计算...

        return signal_df
```

### 6.2 engines/base.py 适配器抽象基类
所有回测/交易适配器统一接口，上层`runner.py`不需要关心底层是什么引擎。
```python
from abc import ABC, abstractmethod
import pandas as pd
from typing import Dict, Any

class BaseEngineAdapter(ABC):
    """
    引擎适配器基类
    输入：标准signal_df + 原始K线df + 回测配置
    输出：统一格式绩效结果字典
    """

    @abstractmethod
    def run_backtest(
        self,
        df: pd.DataFrame,
        signal_df: pd.DataFrame,
        config: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        :param df: 原始K线数据
        :param signal_df: strategies输出标准信号
        :param config: 回测配置：初始资金、滑点、手续费等
        :return: result dict，统一绩效输出，例如：
            {
                "task_id": str,
                "total_return": float,
                "max_drawdown": float,
                "sharpe": float,
                "records": list,   # 交易记录
                "equity_curve": pd.Series
            }
        """
        pass
```

### 6.3 runner.py 顶层编排简化样板
```python
import uuid
from typing import Dict
from strategies.base import BaseStrategy
from engines.base import BaseEngineAdapter
from params.db import save_task_snapshot

def generate_task_id() -> str:
    return str(uuid.uuid4())

def run_task(
    strategy: BaseStrategy,
    engine_adapter: BaseEngineAdapter,
    df,
    params: Dict,
    backtest_config: Dict
) -> Dict:
    """
    统一任务入口：Agent / UI 全部调用本函数
    """
    task_id = generate_task_id()

    # 1.保存参数快照
    save_task_snapshot(task_id=task_id, params=params, backtest_config=backtest_config)

    # 2.执行策略，得到标准信号
    signal_df = strategy.run(df, params)

    # 3.调用适配器执行回测
    result = engine_adapter.run_backtest(df, signal_df, backtest_config)

    # 回填task_id
    result["task_id"] = task_id
    return result
```

## 七、数据契约（重要，所有模块必须遵守）
### 7.1 K线标准df契约（全项目统一）
- 索引：`DatetimeIndex`，时间列，排序升序
- 必须字段：`open, high, low, close, volume`
- 禁止：不同模块自己定义一套字段名

### 7.2 signal_df 信号契约（策略输出）
|字段|类型|含义|
|---|---|---|
|entry|bool|True=本时间点触发开仓|
|exit|bool|True=本时间点触发平仓|
|pos|float|目标仓位，0~1，0空仓，1满仓|

> 约定：pos优先级高于entry/exit，适配器内部自行翻译成各个引擎的下单指令。

### 7.3 回测返回结果契约（适配器输出归一化）
适配器无论调用vectorbt/vnpy/backtrader，输出字典**key必须统一**，UI和Agent直接读取，不用做分支判断。
```python
{
    "task_id": "xxx",
    "total_return": 0.23,          # 总收益
    "max_drawdown": -0.12,         # 最大回撤
    "sharpe": 1.45,                # 夏普比率
    "win_rate": 0.58,              # 胜率
    "equity_curve": pd.Series,     # 净值曲线
    "trade_records": [{}],         # 每一笔交易记录
    "config": {},                  # 本次运行参数快照
}
```

## 八、agent/tools 工具注册示例（伪代码）
> `agent/tools/backtest_tool.py`，把`run_task`包装成Agent可调用工具
```python
from agent.core import register_tool
from runner import run_task

@register_tool
def tool_run_backtest(
    strategy_name: str,
    engine_name: str,
    params: dict,
    backtest_config: dict
):
    """
    Agent调用工具：执行回测
    LLM通过函数调用触发本工具，内部调用runner.run_task
    """
    # 根据名字加载策略、加载适配器
    # ...省略策略&适配器工厂代码...
    result = run_task(strategy, adapter, df, params, backtest_config)
    return result
```

> Agent只负责：理解自然语言 → 调用工具；**不碰策略、不碰引擎底层**。

## 九、vnpy适配器特殊约定
`engines/adapters/vnpy_adapter.py`
1. 配置文件增加开关 `ENABLE_REAL_TRADE: bool`，默认`False`；
2. `run_backtest()`内部分支：
   - 开关关闭：使用vnpy回测模式；
   - 开关打开：实盘交易模式；
3. 实盘模式增加二次校验，task_id记录全部下单流水，**调试阶段禁止打开实盘开关**。

## 十、开发规范约束（加入文档）
1. **禁止跨文件夹import外部项目代码**
    - ❌ `import Vibe‑Trading-main.xxx`
    - ✅ 全部Agent代码复制到本项目`agent/`目录内。
2. **外部引擎不修改源码**：vnpy/vectorbt/backtrader仅通过pip可编辑模式安装，业务逻辑全部放在adapter层做封装。
3. **UI层禁止业务计算**：所有选股、信号、回测逻辑，必须下沉 strategies / engines / runner。
4. **任何运行任务必须生成task_id**，参数快照存入SQLite，日志、结果文件全部绑定task_id，方便复现问题。
5. 所有时间处理统一在适配器层做转换，上层策略只使用标准DatetimeIndex。

## 十一、风险清单（文档归档）
|风险|影响|规避方案|
|---|---|---|
|各引擎时间索引格式不一致|回测时间错位，信号对不上行情|适配器统一做时间格式转换，上层使用标准DatetimeIndex|
|调试误触发vnpy实盘|真实资金下单|配置开关，默认关闭实盘；实盘增加二次确认|
|直接import外部Vibe‑Trading‑main|打包、迁移环境直接报错|Agent核心代码复制到本项目，丢弃无关web/desktop模块|
|适配器内部写策略逻辑|策略分散，难以维护|严格遵循基类约定，策略逻辑全部放在strategies目录|
|参数不做快照|无法复现回测结果|每次run_task强制生成task_id，保存参数快照|

## 十二、开发阶段排期（细化）
1. **阶段1：项目骨架搭建**
    - 创建完整目录；编写`strategies/base.py`、`engines/base.py`；实现最小可运行`runner.py`。
2. **阶段2：策略层迁移**
    - 将Marver选股逻辑迁移至`strategies/marver_strategy.py`，输出标准signal_df。
3. **阶段3：参数模块移植**
    - 移植params SQLite存储，实现task_id、参数快照。
4. **阶段4：适配器开发（顺序优先）**
    1. vectorbt_adapter
    2. backtrader_adapter
    3. vnpy_adapter（先完成回测模拟，最后再开发实盘分支）
5. **阶段5：Agent模块抽取**
    - 从Vibe‑Trading复制Agent核心，剔除web/desktop；注册回测、参数读写等工具。
6. **阶段6：UI对接runner**
    - 复用Marver_plus UI，UI不再直接执行业务，调用`runner.run_task`获取结果展示。
7. **阶段7：联调测试 + 日志完善**
    - 同一个signal_df分别跑3个引擎，对比回测结果合理性；修复时间、滑点、撮合差异。
8. **阶段8：打包准备**
    - 确认无外部文件夹依赖，准备py2app打包配置。

## A. 项目开发Todo清单（可直接复制进项目，Markdown复选框）
保存为：`Marver_v2/TODO.md`
```markdown
# Marver_v2 TODO 开发清单
## 【阶段1｜骨架搭建】
- [ ] 创建完整目录树（agent、engines/adapters、strategies、params、ui、data、config）
- [ ] 编写 `strategies/base.py` 策略抽象基类
- [ ] 编写 `engines/base.py` 适配器抽象基类
- [ ] 实现最小版 `runner.py`，实现`run_task()`、`generate_task_id()`
- [ ] 创建 `.gitignore`，忽略缓存、日志、sqlite数据库、打包产物

## 【阶段2｜策略层迁移】
- [ ] 移植Marver选股逻辑，新建 `strategies/marver_strategy.py`，继承`BaseStrategy`
- [ ] 保证输出严格遵守signal_df契约：`entry / exit / pos`，索引与输入K线对齐
- [ ] 写简单单元测试：输入样本K线，验证signal_df输出字段、索引完整性

## 【阶段3｜参数持久化模块】
- [ ] 移植Marver_plus参数逻辑到 `params/db.py` SQLite
- [ ] 实现 `save_task_snapshot(task_id, params, backtest_config)`
- [ ] 实现快照导出JSON工具函数 `snapshot.py`
- [ ] 日志模块：日志写入 `data/logs/`，每条日志绑定`task_id`

## 【阶段4｜适配器开发（优先顺序）】
- [ ] vectorbt_adapter.py 实现继承`BaseEngineAdapter`
- [ ] backtrader_adapter.py 实现继承`BaseEngineAdapter`
- [ ] vnpy_adapter.py：先实现模拟回测分支
- [ ] vnpy_adapter.py：增加配置开关`ENABLE_REAL_TRADE`，完成实盘分支（延后）
- [ ] vibe_adapter.py（参考用，低优先级）
- [ ] ✅ 重要：每个适配器输出归一化统一绩效字典

## 【阶段5｜Agent模块抽取】
> 只拷贝核心，丢弃Vibe‑Trading‑main的web、desktop、示例
- [ ] 拷贝Agent核心调度、LLM调用、记忆模块到本项目`agent/`
- [ ] 实现工具注册装饰器 `@register_tool`
- [ ] 新增工具：`tool_run_backtest` 封装调用 `runner.run_task()`
- [ ] 新增工具：读取参数快照、导出报告工具
- [ ] 编写最小Agent测试脚本，通过LLM函数调用触发一次回测

## 【阶段6｜UI对接runner】
> UI不实现业务计算，只调用runner获取结果
- [ ] 迁移Marver_plus UI代码到`ui/`
- [ ] UI运行回测改为调用`runner.run_task()`
- [ ] UI展示归一化回测结果：收益、回撤、净值曲线、交易记录
- [ ] UI禁止直接调用策略、禁止直接调用适配器

## 【阶段7｜联调&一致性测试】
- [ ] 同一套K线 + 同一signal_df，分别跑 vectorbt / backtrader / vnpy模拟
- [ ] 对比三者输出绩效，排查时间、滑点、撮合差异
- [ ] 修复各引擎时间索引、时区、字段适配bug
- [ ] 全链路测试：Agent触发回测、UI触发回测，验证task_id、快照、日志完整落盘

## 【阶段8｜打包与交付】
- [ ] 检查：不存在跨目录import外部Vibe‑Trading‑main
- [ ] 整理 `config/` 默认配置文件，实盘开关默认关闭
- [ ] 编写py2app打包配置
- [ ] 最小示例demo脚本，快速演示全链路跑通
```

---

## B. 最小全链路 Demo 脚本
路径：`Marver_v2/demo_full.py`
> 模拟完整链路：模拟K线数据 → 自定义策略输出标准signal_df → runner调度 → Vectorbt适配器回测 → 打印归一化结果
> 不依赖数据库、UI、Agent，只验证【策略‑runner‑适配器】链路是否符合契约。

```python
"""
demo_full.py
最小全链路演示：策略 -> runner -> vectorbt适配器
运行：python demo_full.py
"""
import pandas as pd
import numpy as np

from strategies.base import BaseStrategy
from engines.adapters.vectorbt_adapter import VectorbtAdapter
from runner import run_task


# 1.构造测试K线（模拟行情，标准df契约）
def make_sample_ohlc(n=500) -> pd.DataFrame:
    np.random.seed(42)
    price = 100 + np.cumsum(np.random.randn(n) * 0.8)
    df = pd.DataFrame({
        "open": price + np.random.randn(n)*0.2,
        "high": price + abs(np.random.randn(n)*0.4),
        "low": price - abs(np.random.randn(n)*0.4),
        "close": price,
        "volume": np.random.randint(1000,10000,size=n)
    })
    df.index = pd.date_range(start="2025‑01‑01", periods=n, freq="D")
    return df


# 2.简单测试策略：双均线策略，继承BaseStrategy，输出signal_df
class DemoMaStrategy(BaseStrategy):
    def run(self, df: pd.DataFrame, params: dict) -> pd.DataFrame:
        short_win = params.get("short_window",10)
        long_win  = params.get("long_window",30)

        df["ma_s"] = df["close"].rolling(window=short_win).mean()
        df["ma_l"] = df["close"].rolling(window=long_win).mean()

        signal_df = pd.DataFrame(index=df.index)
        signal_df["entry"] = (df["ma_s"] > df["ma_l"]) & (df["ma_s"].shift(1) <= df["ma_l"].shift(1))
        signal_df["exit"]  = (df["ma_s"] < df["ma_l"]) & (df["ma_s"].shift(1) >= df["ma_l"].shift(1))

        # 目标仓位：金叉满仓1，死叉空仓0
        signal_df["pos"] = np.where(signal_df["entry"],1.0, np.where(signal_df["exit"],0.0,np.nan))
        signal_df["pos"] = signal_df["pos"].ffill().fillna(0.0)
        return signal_df


def main():
    # 模拟行情
    df = make_sample_ohlc(500)

    # 策略实例 + 参数
    strategy = DemoMaStrategy()
    strat_params = {"short_window":10,"long_window":30}

    # 选择适配器
    engine_adapter = VectorbtAdapter()

    # 回测配置
    bt_config = {
        "initial_cash": 100000,
        "fees":0.0005,
        "slippage":0.001
    }

    # runner统一入口
    result = run_task(
        strategy=strategy,
        engine_adapter=engine_adapter,
        df=df,
        params=strat_params,
        backtest_config=bt_config
    )

    # 打印归一化输出
    print("="*60)
    print(f"task_id: {result['task_id']}")
    print(f"总收益: {result['total_return']:.2%}")
    print(f"最大回撤: {result['max_drawdown']:.2%}")
    print(f"夏普比率: {result['sharpe']:.3f}")
    print(f"胜率: {result['win_rate']:.2%}")
    print(f"总交易笔数: {len(result['trade_records'])}")
    print("="*60)


if __name__ == "__main__":
    main()
```

## C1 vectorbt_adapter.py 最小可运行示例
文件路径：`Marver_v2/engines/adapters/vectorbt_adapter.py`
> 职责：接收标准`df + signal_df`，翻译成vectorbt输入，执行回测，**输出归一化结果字典**；只做适配，不写策略。

```python
import pandas as pd
import vectorbt as vbt
from typing import Dict, Any
from ..base import BaseEngineAdapter

class VectorbtAdapter(BaseEngineAdapter):
    def run_backtest(
        self,
        df: pd.DataFrame,
        signal_df: pd.DataFrame,
        config: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        :param df: 原始K线DataFrame（DatetimeIndex，open/high/low/close/volume）
        :param signal_df: strategies输出，字段 entry,exit,pos
        :param config: 回测配置: initial_cash, fees, slippage
        :return: 统一格式回测结果字典
        """
        initial_cash = config.get("initial_cash", 100000)
        fees = config.get("fees", 0.0005)
        slippage = config.get("slippage", 0.0)

        # ==========适配器翻译：标准信号 → vectorbt所需输入==========
        # pos:目标仓位；vectorbt直接接收position数组
        target_pos = signal_df["pos"]

        # 调用vectorbt回测核心
        pf = vbt.Portfolio.from_signals(
            close=df["close"],
            entries=signal_df["entry"],
            exits=signal_df["exit"],
            size=target_pos,
            init_cash=initial_cash,
            fees=fees,
            slippage=slippage,
        )

        # =========归一化输出，统一契约，上层不需要感知vectorbt对象==========
        equity_curve: pd.Series = pf.value()
        total_return = pf.total_return()
        max_drawdown = pf.max_drawdown()
        sharpe = pf.sharpe_ratio()
        win_rate = pf.win_rate()

        trades = pf.trades.records_readable.to_dict("records")

        result = {
            "task_id": "",  # task_id由runner回填
            "total_return": float(total_return),
            "max_drawdown": float(max_drawdown),
            "sharpe": float(sharpe) if not pd.isna(sharpe) else 0.0,
            "win_rate": float(win_rate) if not pd.isna(win_rate) else 0.0,
            "equity_curve": equity_curve,
            "trade_records": trades,
            "config": config.copy()
        }
        return result
```

### 使用示例（简单测试脚本）
```python
# test_vbt_adapter.py
import pandas as pd
from engines.adapters.vectorbt_adapter import VectorbtAdapter

adapter = VectorbtAdapter()

# 模拟输入，实际项目由strategies输出
# df为K线，signal_df来自BaseStrategy.run()
# res = adapter.run_backtest(df, signal_df, config={"initial_cash":100000})
```

### 关键注意点写进注释
1. 本适配器**不生成信号**；信号由上层`strategies`产出。
2. 所有vectorbt特有对象，全部在适配器内部消化，向外只输出普通dict/pandas基础对象。
3. 处理`NaN`：夏普、胜率在交易次数为0会返回NaN，要替换成0，防止上层UI/Agent解析报错。
4. `task_id`不在适配器内部生成，由顶层`runner.py`生成后回填。


---
## C2 backtrader_adapter.py 适配器实现
路径：`Marver_v2/engines/adapters/backtrader_adapter.py`
> 职责：接收标准`df + signal_df`，转换成backtrader的策略/数据结构，执行回测，输出**和vbt完全一致格式的归一化字典**。
> 重点：backtrader是事件驱动，这里适配器内部封装一个极简的bt策略，仅消费外部传入的signal_df，**不在适配器写业务策略逻辑**。

```python
import pandas as pd
import backtrader as bt
from typing import Dict, Any
from ..base import BaseEngineAdapter


class _SignalOnlyStrategy(bt.Strategy):
    """
    内部私有类：纯粹消费外部传入的signal_df，不实现任何业务逻辑
    只做一件事：读取信号df的 entry / exit / pos，执行下单
    """
    params = (
        ("signal_df", None),
    )

    def __init__(self):
        self.signal_df = self.p.signal_df
        self.target_pos_series = self.signal_df["pos"]
        self.order = None

    def next(self):
        dt = self.datas[0].datetime.date(0)
        try:
            target_pos = self.target_pos_series.loc[pd.Timestamp(dt)]
        except KeyError:
            return

        current_pos = self.position.size

        # backtrader 仓位是股数；这里简化：按目标仓位比例调仓
        if abs(target_pos - 0.0) < 1e-6:
            if current_pos != 0:
                self.close()
        elif target_pos > 0:
            # 简化：全部可用资金按目标比例做多
            value = self.broker.getvalue()
            price = self.data.close[0]
            target_size = int((value * target_pos) / price)
            if self.order:
                self.cancel(self.order)
            self.order = self.order_target_size(target=target_size)


class BacktraderAdapter(BaseEngineAdapter):
    def run_backtest(
        self,
        df: pd.DataFrame,
        signal_df: pd.DataFrame,
        config: Dict[str, Any]
    ) -> Dict[str, Any]:
        initial_cash = config.get("initial_cash", 100000)
        fees = config.get("fees", 0.0005)
        slippage = config.get("slippage", 0.001)

        # 1. 把标准K线df转为backtrader的DataFeed
        bt_df = df.copy()
        bt_feed = bt.feeds.PandasData(dataname=bt_df)

        # 2. 组装Cerebro引擎
        cerebro = bt.Cerebro()
        cerebro.addstrategy(_SignalOnlyStrategy, signal_df=signal_df)
        cerebro.adddata(bt_feed)

        cerebro.broker.setcash(initial_cash)
        cerebro.broker.setcommission(commission=fees)
        cerebro.broker.set_slippage_fixed(slippage)

        # 分析器，用于提取绩效
        cerebro.addanalyzer(bt.analyzers.Returns, _name="returns")
        cerebro.addanalyzer(bt.analyzers.DrawDown, _name="drawdown")
        cerebro.addanalyzer(bt.analyzers.SharpeRatio, _name="sharpe")
        cerebro.addanalyzer(bt.analyzers.TradeAnalyzer, _name="trades")

        # 运行回测
        result_run = cerebro.run()
        strat = result_run[0]

        # ========= 归一化输出，和Vectorbt适配器输出key完全对齐 =========
        ana_returns = strat.analyzers.returns.get_analysis()
        ana_dd = strat.analyzers.drawdown.get_analysis()
        ana_sharpe = strat.analyzers.sharpe.get_analysis()
        ana_trade = strat.analyzers.trades.get_analysis()

        total_return = ana_returns.get("rnorm100", 0.0) / 100.0
        max_drawdown = ana_dd.get("max",{}).get("drawdown",0.0) / -100.0

        sharpe_val = ana_sharpe.get("sharperatio",0.0) or 0.0

        # 计算胜率
        win_trades = ana_trade.get("won",{}).get("total",0)
        total_trades = ana_trade.get("total",{}).get("total",0)
        win_rate = win_trades / total_trades if total_trades > 0 else 0.0

        # 净值曲线：从cerebro提取
        equity_list = [cerebro.broker.getvalue()]
        # backtrader不方便直接拿完整净值序列；简易构造，如需要更精确可使用TimeReturn分析器
        equity_curve = pd.Series(dtype="float64")

        result = {
            "task_id": "",
            "total_return": float(total_return),
            "max_drawdown": float(max_drawdown),
            "sharpe": float(sharpe_val),
            "win_rate": float(win_rate),
            "equity_curve": equity_curve,
            "trade_records": [],
            "config": config.copy()
        }
        return result
```

## 使用demo测试backtrader
新建`demo_bt.py`
```python
from demo_full import make_sample_ohlc, DemoMaStrategy
from engines.adapters.backtrader_adapter import BacktraderAdapter
from runner import run_task

def main():
    df = make_sample_ohlc(500)
    strategy = DemoMaStrategy()
    strat_params = {"short_window":10,"long_window":30}
    adapter = BacktraderAdapter()
    bt_config = {"initial_cash":100000,"fees":0.0005,"slippage":0.001}
    res = run_task(strategy, adapter, df, strat_params, bt_config)
    print(f"总收益:{res['total_return']:.2%},最大回撤:{res['max_drawdown']:.2%},夏普:{res['sharpe']:.3f}")

if __name__ == "__main__":
    main()
```

## 重要备注（写进代码注释）
1. Backtrader与Vectorbt**撮合逻辑会有差异**：
   - vectorbt：`from_signals`按收盘价模拟成交；
   - backtrader：`next()`是拿到当根K线数据，**下一根K线才执行成交**。
   > 同一个signal_df，两个引擎出来绩效不会完全一模一样，属于正常现象。做联调测试时要理解这个差异。
2. 当前backtrader适配器里净值曲线、交易记录做了简化；后续可以扩展分析器把完整交易记录、净值序列补全。
3. `_SignalOnlyStrategy`是适配器内部私有类，**不要挪到外面**，属于适配层实现细节。

## C3 vnpy_adapter.py` 适配器（回测模拟模式，实盘分支预留开关）
> 文件路径：`engines/adapters/vnpy_adapter.py`
> ⚠️注意：vnpy的`CtaBacktester`回测模块，内部是事件驱动。适配器职责：接收标准`signal_df`，封装临时CTA策略消费信号；**不写业务策略**；区分模拟回测/实盘开关，实盘部分只预留框架，不在demo做真实下单。

```python
import pandas as pd
import numpy as np
from typing import Dict, Any
from vnpy_ctastrategy import CtaTemplate
from vnpy_ctabacktester import BacktesterEngine
from vnpy.trader.constant import Interval
from vnpy.trader.object import BarData
from ..base import BaseEngineAdapter
from config.settings import cfg

class _SignalConsumeCtaStrategy(CtaTemplate):
    """内部私有CTA策略：只消费外部传入signal_df，不实现业务逻辑"""
    author = "adapter"

    parameters = []
    variables = []

    def __init__(self, cta_engine, strategy_name, vt_symbol, setting):
        super().__init__(cta_engine, strategy_name, vt_symbol, setting)
        self.signal_df:pd.DataFrame = setting["signal_df"]
        self.signal_df = self.signal_df.copy()
        self.signal_df["dt"] = self.signal_df.index
        self.signal_df.set_index("dt",inplace=True)

    def on_bar(self, bar: BarData):
        """每根K线回调，读取信号，调仓"""
        dt = pd.Timestamp(bar.datetime)
        try:
            row = self.signal_df.loc[dt]
        except KeyError:
            return
        target_pos = float(row["pos"])

        vol = int(target_pos * 100)
        self.set_target_volume(vol)

    def on_init(self):
        self.write_log("信号消费策略初始化完成")

    def on_start(self):
        pass

    def on_stop(self):
        pass


class VnpyAdapter(BaseEngineAdapter):
    def run_backtest(
        self,
        df: pd.DataFrame,
        signal_df: pd.DataFrame,
        config: Dict[str, Any]
    ) -> Dict[str, Any]:
        initial_cash = config.get("initial_cash",100000)
        fees = config.get("fees",0.0005)
        slippage = config.get("slippage",0.001)

        # 实盘保护开关：适配器只做回测，实盘分支仅预留
        if cfg.get("ENABLE_REAL_TRADE",False):
            raise RuntimeError("VnpyAdapter demo仅支持回测模式，实盘模式禁止在demo调用")

        # 1. df转换为vnpy回测需要的bar数据
        bars = []
        for idx,row in df.iterrows():
            bar = BarData(
                symbol="TEST",
                exchange=None,
                datetime=idx.to_pydatetime(),
                interval=Interval.DAILY,
                open_price=float(row["open"]),
                high_price=float(row["high"]),
                low_price=float(row["low"]),
                close_price=float(row["close"]),
                volume=float(row["volume"]),
                turnover=0,
                open_interest=0
            )
            bars.append(bar)

        # 2. 启动vnpy回测引擎
        bt_engine = BacktesterEngine()
        bt_engine.set_capital(initial_cash)
        bt_engine.set_commission_rate(fees)
        bt_engine.set_slippage(slippage)

        # 注册临时策略，把signal_df传入setting
        setting = {"signal_df":signal_df}
        bt_engine.add_strategy(_SignalConsumeCtaStrategy,"signal_strategy","TEST",setting)

        # 喂K线回测
        for bar in bars:
            bt_engine.on_bar(bar)

        # =========归一化输出（和vbt/backtrader输出key完全对齐）=========
        statistics = bt_engine.get_statistics()
        equity_curve_df = bt_engine.get_equity_curve()

        total_return = statistics.get("total_return",0.0)
        max_drawdown = statistics.get("max_drawdown",0.0)
        sharpe = statistics.get("sharpe_ratio",0.0)
        win_rate = statistics.get("win_rate",0.0)

        equity_series = equity_curve_df["net_balance"] if not equity_curve_df.empty else pd.Series(dtype="float64")
        trade_records = bt_engine.get_trades()

        result = {
            "task_id":"",
            "total_return": float(total_return),
            "max_drawdown": float(max_drawdown),
            "sharpe": float(sharpe) if not np.isnan(sharpe) else 0.0,
            "win_rate": float(win_rate) if not np.isnan(win_rate) else 0.0,
            "equity_curve": equity_series,
            "trade_records": trade_records,
            "config": config.copy()
        }
        return result
```

> 注意：vnpy的回测模块相对重，demo主要用于验证适配器契约；真实开发时注意内存释放。
   - vnpy的回测引擎会占用内存，多次循环跑demo注意实例销毁；
   - 实盘开关强制在config，demo代码禁止开启实盘。

## C4 vibe_adapter.py：适配原版Vibe‑Trading策略&回测
> 文件路径：`engines/adapters/vibe_adapter.py`
> 用途：调用Vibe‑Trading原有策略逻辑，**做兼容层**。
> 两种模式：
> 1. 模式A：加载Vibe原生策略，执行，转换输出为标准`signal_df`，再走本项目回测；
> 2. 模式B：调用Vibe自带回测，把Vibe回测输出归一化为统一结果字典。

> 重要：本项目不直接import外部`Vibe‑Trading‑main`，**假设已经把Vibe策略模块拷贝到本项目`./vibe_src/`目录**。

```python
import pandas as pd
from typing import Dict,Any
from ..base import BaseEngineAdapter

# 注意：vibe_src 是从Vibe‑Trading‑main拷贝过来的策略/回测源码，放到本项目目录
# from vibe_src.strategies import VibeOriginalStrategy
# from vibe_src.backtest import VibeBacktestRunner

class VibeAdapter(BaseEngineAdapter):
    """
    适配Vibe‑Trading原有策略与回测
    两种工作模式：
        mode="convert"：调用Vibe策略生成信号，输出signal_df，交给本项目其他引擎回测
        mode="native"：直接调用Vibe自带回测，归一化输出结果
    """
    def run_backtest(
        self,
        df: pd.DataFrame,
        signal_df: pd.DataFrame,
        config: Dict[str, Any]
    ) -> Dict[str, Any]:
        mode = config.get("vibe_mode","convert")

        if mode == "convert":
            """convert模式：signal_df已经上层输出，仅复用Vibe内部回测计算"""
            # 这里是兼容层，输入标准signal_df，喂给Vibe自带回测
            # 伪代码，根据拷贝过来的vibe_src接口适配
            # vibe_bt_result = VibeBacktestRunner.run(df,signal_df,config)
            # 把vibe_bt_result转换成统一字典契约
            total_return = 0.0
            max_drawdown = 0.0
            sharpe = 0.0
            win_rate =0.0
            equity_curve = pd.Series(dtype="float64")
            trade_records = []

        elif mode == "native":
            """native模式：直接跑Vibe原生策略+原生回测，上层不需要传入signal_df"""
            # orig_strategy = VibeOriginalStrategy(params=config.get("vibe_strategy_params",{}))
            # signal_df = orig_strategy.generate_signal(df)
            # vibe_bt_result = VibeBacktestRunner.run(df,signal_df,config)
            total_return =0.0
            max_drawdown =0.0
            sharpe =0.0
            win_rate=0.0
            equity_curve=pd.Series(dtype="float64")
            trade_records=[]
        else:
            raise ValueError(f"不支持vibe_mode={mode}")

        result = {
            "task_id":"",
            "total_return": float(total_return),
            "max_drawdown": float(max_drawdown),
            "sharpe": float(sharpe),
            "win_rate": float(win_rate),
            "equity_curve": equity_curve,
            "trade_records": trade_records,
            "config": config.copy()
        }
        return result
```

> 使用提示：
1.  如果你要真正启用Vibe原生策略：
>  把Vibe‑Trading-main下面`strategy`、`backtest`目录复制到本项目`vibe_src/`；
>  解除上面代码注释，根据真实Vibe源码接口修改适配。
>  现阶段不拷贝的情况下，作为占位适配器。
2. **VibeAdapter说明**
   - 不直接引用外部文件夹源码，必须把Vibe需要的策略、回测代码拷贝进本项目`vibe_src/`目录，适配器才能真正跑通；
   - `convert`模式更推荐：Vibe策略输出信号，交给vbt/backtrader/vnpy回测，复用本项目整套归一化结果。
---

## D、Demo增加多策略：策略工厂模式
> 目标：新增策略只需要新增策略类，在工厂注册，demo通过字符串名字加载，不需要修改主demo逻辑。

### 新建 `strategies/factory.py`（策略工厂）
```python
from typing import Dict, Type
from .base import BaseStrategy
from .marver_strategy import MarverStrategy
from .demo_ma_strategy import DemoMaStrategy

# 策略注册表 key:策略名字(字符串)，value:策略类
STRATEGY_REGISTRY:Dict[str,Type[BaseStrategy]] = {}

def register_strategy(cls:Type[BaseStrategy]):
    """装饰器：注册策略"""
    STRATEGY_REGISTRY[cls.__name__] = cls
    return cls

def get_strategy_class(name:str) -> Type[BaseStrategy]:
    if name not in STRATEGY_REGISTRY:
        raise KeyError(f"策略不存在:{name},可用策略:{list(STRATEGY_REGISTRY.keys())}")
    return STRATEGY_REGISTRY[name]


# --------注册已有策略--------
@register_strategy
class DemoMaStrategy(DemoMaStrategy):
    pass

@register_strategy
class MarverStrategy(MarverStrategy):
    pass
```

### 新增策略流程（后续写任何新策略都按这套流程）
1. 在`strategies/`新建文件，继承`BaseStrategy`，实现`run()`，输出`signal_df`；
2. 使用`@register_strategy`装饰器注册；
3. Demo/Agent/UI 通过字符串名字`get_strategy_class("类名")`拿到策略类。

示例：新增简单动量策略 `strategies/demo_momentum.py`
```python
import pandas as pd
import numpy as np
from .base import BaseStrategy
from .factory import register_strategy

@register_strategy
class DemoMomentumStrategy(BaseStrategy):
    """简单动量策略：20日涨幅大于阈值开仓，小于阈值平仓"""
    def run(self, df: pd.DataFrame, params: dict) -> pd.DataFrame:
        lookback = params.get("lookback",20)
        threshold = params.get("threshold",0.08)

        df["ret"] = df["close"] / df["close"].shift(lookback) -1

        signal_df = pd.DataFrame(index=df.index)
        signal_df["entry"] = df["ret"] > threshold
        signal_df["exit"]  = df["ret"] < -threshold

        signal_df["pos"] = np.where(signal_df["entry"],1.0,np.where(signal_df["exit"],0.0,np.nan))
        signal_df["pos"] = signal_df["pos"].ffill().fillna(0.0)
        return signal_df
```

> 新增完，不需要改其他代码，工厂自动识别。

### 引擎工厂（配套，方便切换回测引擎）
新建 `engines/factory.py`
```python
from typing import Dict,Type
from engines.base import BaseEngineAdapter
from engines.adapters.vectorbt_adapter import VectorbtAdapter
from engines.adapters.backtrader_adapter import BacktraderAdapter
from engines.adapters.vnpy_adapter import VnpyAdapter
from engines.adapters.vibe_adapter import VibeAdapter

ENGINE_REGISTRY:Dict[str,Type[BaseEngineAdapter]] = {}

def register_engine(cls:Type[BaseEngineAdapter]):
    ENGINE_REGISTRY[cls.__name__]=cls
    return cls

def get_engine_class(name:str)->Type[BaseEngineAdapter]:
    if name not in ENGINE_REGISTRY:
        raise KeyError(f"引擎不存在:{name},可用:{list(ENGINE_REGISTRY.keys())}")
    return ENGINE_REGISTRY[name]

@register_engine
class VectorbtAdapter(VectorbtAdapter):pass
@register_engine
class BacktraderAdapter(BacktraderAdapter):pass
@register_engine
class VnpyAdapter(VnpyAdapter):pass
@register_engine
class VibeAdapter(VibeAdapter):pass
```


## E、更新demo脚本：多策略+多引擎一键切换
新建 `demo_multi.py`
```python
"""
demo_multi.py
支持：选择不同策略、不同回测引擎
"""
import pandas as pd
import numpy as np

from strategies.factory import get_strategy_class
from engines.factory import get_engine_class
from runner import run_task

def make_sample_ohlc(n=500) -> pd.DataFrame:
    np.random.seed(42)
    price = 100 + np.cumsum(np.random.randn(n) * 0.8)
    df = pd.DataFrame({
        "open": price + np.random.randn(n)*0.2,
        "high": price + abs(np.random.randn(n)*0.4),
        "low": price - abs(np.random.randn(n)*0.4),
        "close": price,
        "volume": np.random.randint(1000,10000,size=n)
    })
    df.index = pd.date_range(start="2025‑01‑01", periods=n, freq="D")
    return df


def main():
    df = make_sample_ohlc(600)

    # =========配置区，修改这里切换策略和引擎==========
    strategy_name = "DemoMomentumStrategy"   #可选 DemoMaStrategy / DemoMomentumStrategy / MarverStrategy
    engine_name = "VectorbtAdapter"           #可选 VectorbtAdapter / BacktraderAdapter / VnpyAdapter / VibeAdapter

    strat_params = {
        "lookback":20,
        "threshold":0.07
    }

    backtest_config = {
        "initial_cash":100000,
        "fees":0.0005,
        "slippage":0.001,
        "vibe_mode":"convert"
    }
    # ===============================================

    StrategyCls = get_strategy_class(strategy_name)
    EngineCls = get_engine_class(engine_name)

    strategy = StrategyCls()
    adapter = EngineCls()

    res = run_task(strategy,adapter,df,strat_params,backtest_config)

    print("="*70)
    print(f"策略:{strategy_name} | 引擎:{engine_name} | task_id:{res['task_id']}")
    print(f"总收益: {res['total_return']:.2%}")
    print(f"最大回撤: {res['max_drawdown']:.2%}")
    print(f"夏普: {res['sharpe']:.3f}")
    print(f"胜率: {res['win_rate']:.2%}")
    print(f"交易总笔数:{len(res['trade_records'])}")
    print("="*70)

if __name__ == "__main__":
    main()
```

### 使用方法
修改`main()`里面的`strategy_name`和`engine_name`字符串，即可切换。
新增策略只需要写策略类+加上`@register_strategy`装饰器，demo无需改动。

---

# 关键说明与坑点
**撮合差异**
   四个引擎对信号成交时机处理不一样，同样`signal_df`绩效会有差别，属于正常现象。
**扩展新引擎**：只需要写新适配器继承`BaseEngineAdapter`，注册到引擎工厂，demo不需要改动。

下一步：
A. 写config配置文件样板（settings.py，管理实盘开关、路径）
B. 或者写单元测试示例，自动跑全部策略+全部引擎做一致性校验。