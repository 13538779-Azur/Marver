
# 📜 Marver 终极数据字典与命名宪法 (v1.0)

## 一、 核心铁律
1. **全小写主体**：所有映射名主体强制全小写英文（snake_case），禁止大写和中文。
2. **大写边界**：大写字母（`_H`, `_A`, `_Q`, `_S`, `_T_`）用于切分数据来源和时间戳。
3. **三阶数据层**：
   - 第一阶（基础事实）：无后缀。
   - 第二阶（来源）：`_H` (人)、`_A` (算法)、`_S` (系统)、`_Q` (Qlib)。
   - 第三阶（落盘）：`第二阶 + _T_YYMMDD_HHMM`。
4. **标准后缀积木**（只许用这5类）：
   - *(无)* ：基础数值
   - `_date` ：时间日期
   - `_max` / `_min` ：硬性上下限
   - `_base` / `_ref` ：参考基线 / 单点参考
   - `_valid_min` / `_valid_max` ：参考的合理区间

---

## 二、 第一阶：基础客观事实（无后缀，人机通用）
**说明**：由物理事实决定，算法从K线直接算出或直接读取数据库。可直接作为 Qlib 的 DataFrame 特征列名。

| 映射名 (机器/Qlib) | 显示名 (前端 UI) | 类型 (dtype) | 精度 | 备注 / 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `open` | 开盘价 | `float` | 2 位 | |
| `high` | 最高价 | `float` | 2 位 | |
| `low` | 最低价 | `float` | 2 位 | |
| `close` | 收盘价 | `float` | 2 位 | |
| `typical_price` | 典型价格 | `float` | 4 位 | (H+L+C)/3 |
| `cost_price` | 筹码均价 | `float` | 4 位 | 当日总交易额/总交易量 |
| `turnover_ratio` | 换手率 | `float` | 3 位 | |
| `turnover_ma5` | 5日均换手 | `float` | 3 位 | |
| `price_ma5` | 5日均线 | `float` | 4 位 | |
| `price_change` | 当日涨跌幅 | `float` | 2 位 | (今收/昨收 - 1) * 100 |
| `amplitude` | 当日振幅 | `float` | 2 位 | (最高-最低)/昨收 * 100 |
| `upper_shadow` | 上影线幅度 | `float` | 2 位 | |
| `upper_shadow_ratio` | 上影线占比 | `float` | 2 位 | 上影线 / 振幅 |
| `body_change` | 实体涨跌幅 | `float` | 2 位 | (收-开)/昨收 * 100 |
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
**说明**：系统运行时由算法或 Qlib 算出的中间结果。

| 映射名 (代码变量) | 显示名 (前端 UI) | 类型 (dtype) | 精度 | 备注 / 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `anchor_date_A` | 锚点日 D0x | `str` | - | 算法找出的日期 |
| `signal_date_A` | 信号日 D3 | `str` | - | 算法找出的日期 |
| `cumulative_return_A` | 累积涨幅 | `float` | 2 位 | 基于基础事实的聚合 |
| `whitebox_rules_Q` | Qlib白盒规则 | `str` | - | 决策树提取的 Text |

---

## 五、 第三阶：运行落盘（带时间戳）
**说明**：存于 `data/runs/<run_id>/` 目录，用于绝对溯源。以下为文件命名示例：

*   **参数快照**：`drawdown_max_H_T_261021_1030.json`
*   **特征宽表**：`cumulative_return_A_T_261021_1030.json`
*   **模型规则**：`whitebox_rules_Q_T_261021_1030.txt`

## 🏗️ 六、命名生成/校验机制设计（展望）**“把规范变成基建”**

### 1. 核心枚举类（枚举死规则）
把规则写死在常量里，机器只认这几个字母。
```python
class Who(Enum):
    HUMAN = "H"
    ALGO = "A"
    SYSTEM = "S"
    QLIB = "Q"

class Suffix(Enum):
    NONE = ""
    DATE = "date"
    MAX = "max"
    MIN = "min"
    BASE = "base"
    REF = "ref"
    VALID_MIN = "valid_min"
    VALID_MAX = "valid_max"
```

### 2. 自动生成器（杜绝手写）
只要给出碎片，机器自动按 `{what}_{suffix}_{who}_{timestamp}` 的顺序拼接。
```python
def build_name(what: str, who: Who, suffix: Suffix = Suffix.NONE, timestamp: bool = False):
    parts = [what.lower()]
    if suffix != Suffix.NONE:
        parts.append(suffix.value)
    parts.append(who.value)
    
    name = "_".join(parts)
    if timestamp:
        name += f"_T_{datetime.now().strftime('%y%m%d_%H%M')}"
    return name
```

### 3. 极强正则校验（防御乱写）
如果有人不守规矩，手写了一个带中文字符、或者大写后缀乱放的名字，数据入库前直接被拦截报错。
```python
import re

def validate_name(name: str):
    # 严格匹配：小写主体 + 可选的标准后缀 + 大写来源 + 可选的时间戳
    pattern = r"^[a-z0-9_]+(_(date|max|min|base|ref|valid_min|valid_max))?_(H|A|S|Q)(_T_\d{6}_\d{4})?$"
    if not re.match(pattern, name):
        raise ValueError(f"🚨 命名违规：{name} 不符合宪法！")
    return True
```

### 4. 自动解析（溯源）
做数据看板或日志时，机器不用猜，一秒拆解这个字段的血缘。
```python
def parse_name(name: str):
    # 自动返回：{"what": "...", "suffix": "...", "who": "H", "timestamp": "..."}
    pass
```

