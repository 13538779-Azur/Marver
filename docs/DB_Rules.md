# 数据库关系

> 用途：多对话衔接，数据库结构 / 硬规则 / 接口的唯一来源。
> 更新：2026-10-10
> 状态：**草案，待确认**
> 合并来源：`DB_Rules.md` + `db.py`

---

## 一、表分四类

### I 类 · 原始数据（只更新，不修改）

| 表名 | 用途 | 更新规则 |
|---|---|---|
| `交易明细` | 盘中分笔（空，暂不用） | 只 INSERT 新行 |
| `概要` | 股票基础档案（pcode / name / 总股本...） | 只 INSERT 新行 |

### II 类 · 原始数据（只更新，不修改）

| 表名 | 用途 | 说明 |
|---|---|---|
| `日线` | 日 K 数据 | **里面的"交易量"是数据方已用交易明细处理过的** |
| `交易日` | 日历 | — |

### III 类 · 原始数据计算（不重算，可追加列）

| 表名 | 用途 | 说明 |
|---|---|---|
| `日均线` | MA60 / TA20 等 | 计算结果，原则上不重算 |
| `日线天数` | 各种间隔天数 | 同上 |

### IV 类 · 用户定义（可覆盖，可追加）
| IV 类表 | 约定 |
|---|---|
| params | 追加式（记录每次改动），当前值=取最新一行 |
| wh0916 | 可覆盖 |
| 基础选股 | 可覆盖 |
| strategy_notes | 可覆盖 |

---

## 二、硬规则

| 类 | 更新规则 | 结构规则 |
|---|---|---|
| **I / II 类**（4 张） | **只 INSERT 新行**，不 UPDATE 旧行 | **不 ALTER**；有问题报错，不静默改 |
| **III 类**（2 张） | 原则上不重算 | **可追加新列** |
| **IV 类表**（4 张） | 可覆盖 | 用户定义，灵活 |

**用户定义表：**

| 表名 | 用途 |
|---|---|
| `基础选股`（原 `Base_Pick基础选股`） | 选股结果 |
| `params` | 参数表（profile / group / key / value / dtype） |
| `wh0916` | 策略元信息（strategy_id / name / type / version / status） |
| `strategy_notes` | 策略备注 |

---

## 三、通用规则

| 编号 | 规则 | 说明 |
|---|---|---|
| **GR4** | **本地 / 外地数据优先** | **当前：本地数据优先**；随开发进度调整（非终稿） |

**说明**：GR1（反例即报错）、GR2（天数用交易日）、GR3（数据溢出）归《命名与计算规则》。

---

## 四、已知关键表结构

### `基础选股`（12 列，已改）

```
code / name / feature_code / s01_Eva / s01_reason /
s01_price / s01_mkt_cap / share / mkt_cap / price / exp_return / date
```

### `params`

```
profile / group_name / key_name / value_str / value_num / value_date / dtype
```

**当前约定**：`profile='s01'` 存全局一套参数（不 per-strategy）。

### `wh0916`

```
strategy_id / strategy_name / strategy_type / version / status /
params_json / note / create_time / update_time
```

---

## 五、`db.py` 接口说明

### 5.1 定位

**唯一碰 DB 的地方。** 其他模块不直连数据库，都经 `db.py`。

### 5.2 配置来源

`DB_CONF` 从 `core/config.py` 引入，**不重复定义**。

DB 驱动：`pymysql` + `sqlalchemy`。

### 5.3 连接 / 查询 / 写入

| 接口 | 用途 |
|---|---|
| `get_engine()` | 返回 SQLAlchemy engine（单例） |
| `get_conn()` | 建立原生 pymysql 连接 |
| `get_cursor(conn)` | 从连接拿一个游标 |
| `query(sql, params, as_df)` | 通用查询；`as_df=True` 返回 DataFrame |
| `execute(sql, params, many)` | 通用写入 / 更新；`many=True` 走 executemany |
| `transaction(func)` | 事务装饰器 |

**`query` 的 params 支持：**

- `None`：无参数
- `tuple / list`：单条
- `list[tuple] / list[list]`：多条（pymysql executemany）

### 5.4 导入功能

| 接口 | 用途 |
|---|---|
| `load_upsert_statements(sql_file, table, key_cols)` | 从 SQL 文件解析出 upsert 语句 |
| `merge_into_mysql(sql_file, table, key_cols)` | 合并写入；返回 `inserted / updated / failed / before / after` |
| `create_and_import(new_table, src_table, sql_file, key_cols)` | 保留兼容；**建表逻辑已去掉**，只保留导入 |

### 5.5 参数读写

| 接口 | 用途 |
|---|---|
| `set_param(profile, group, key, value, dtype, descr)` | 写参数（新结构）；按 dtype 分流到 `value_str` / `value_num` / `value_date` |
| `get_param(profile, group, key)` | 按 dtype 读对应列 |
| `load_params(profile)` | 读一个 profile 下所有参数 |
| `_cast(vs, vn, vd, dtype)` | 内部：按 dtype 取值 |

**dtype 支持**：`str` / `int` / `float` / `date`。

### 5.6 事务

- `execute` 出错自动 `rollback`
- `transaction` 装饰器：出异常回滚，正常提交
- `merge_into_mysql` 每 500 条 `commit` 一次

---

## 六、待办（不在本阶段）

| # | 任务 |
|---|---|
| 1 | 补"表-列"级数据字典（I/II/III 类 6 张表逐列定义） |
| 2 | 明确表与表之间的**关系/血缘**（JOIN 逻辑、外键、字段来源） |
| 3 | 确认命名/单位/计算规则，在 Marver_v2 里落在**哪一层**（文档 or 代码常量） |
| 4 | 新项目（Marver_v2）的参数存储（SQLite）与旧 MySQL `params` 的**同步策略** |
| 5 | 未来新表（运行表 / 快照表 / 宽表）归哪一类（I / II / III / 用户定义） |
| 6 | **GR4 的具体定义**：本地 / 外地数据优先怎么判断、切换的开关在哪 |

---

（完）