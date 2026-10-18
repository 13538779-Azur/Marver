# Vibe-Trading 现有架构梳理 + 问题清单

> 基准：已查证的目录结构、行数、代码片段。
> 标注：**【已查证】/【未查证】**——未查证的不下结论。

---

## 一、顶层结构

```
vendor/vibe_trading/
├── agent/              ← 后端（Python）【已查证轮廓】
├── frontend/           ← 前端（React + TS）【已查证轮廓】
├── desktop/electron/   ← 桌面壳【未查证】
├── wiki/               ← 文档站【未查证】
├── scripts/ tools/     ← 构建脚本【未查证】
├── Dockerfile / docker-compose.yml
└── pyproject.toml / requirements*.txt
```

---

## 二、后端 `agent/`

### 2.1 入口层

| 文件 | 行数 | 定位 | 判定 |
|---|---|---|---|
| `api_server.py` | 392 | REST API（FastAPI） | **薄 ✓** |
| `mcp_server.py` | **3188** | MCP 服务，76 个工具 | **厚 ✗**【未查证厚在哪】 |

`api_server.py` 自称 "Thin assembler"，做法：
```
① 建 FastAPI app
② 挂 middleware
③ 手动 import + register 20+ 个 route 模块
④ re-export 符号（为测试兼容）
```

`mcp_server.py` 3188 行，只看了开头 40 行（docstring 列举 76 个工具）。**未查证**：这 3188 行是"工具声明"还是"业务逻辑"。

### 2.2 `src/api/` —— HTTP 层

26 个文件，**10682 行**。

**分两类：**

**A. 基础设施（薄）**
| 文件 | 行数 |
|---|---|
| `spa.py` | 20 |
| `_compat.py` | 26 |
| `auth_routes.py` | 55 |
| `models.py` | 104 |
| `state.py` | 156 |
| `helpers.py` | 269 |
| `security.py` | 672 |

**B. Route 模块（厚薄不均）**

| 文件 | register 起始行 | 总行 | 之前占比 |
|---|---|---|---|
| `attribution_routes.py` | 36 | 100 | **36%** ✓ |
| `uploads_routes.py` | 51 | 187 | 27% ✓ |
| `connection_routes.py` | 44 | 213 | 21% ✓ |
| `swarm_routes.py` | 45 | 271 | 17% ✓ |
| `auth_routes.py` | 21 | 55 | 38% |
| `channels_routes.py` | 57 | 115 | 50% |
| `qveris_routes.py` | — | 231 | 【未查证】 |
| `portfolio_routes.py` | 121 | 271 | 45% |
| `options_routes.py` | 164 | 243 | 67% ✗ |
| `system_routes.py` | 197 | 468 | 42% |
| `sessions_routes.py` | 327 | 878 | 37% |
| `alpha_routes.py` | 349 | 791 | 44% |
| `scheduled_routes.py` | 425 | 949 | 45% |
| `settings_routes.py` | 586 | 818 | **72%** ✗ |
| `channels_config_routes.py` | 463 | 538 | **86%** ✗ |
| `runs_routes.py` | 838 | 1120 | **75%** ✗ |
| `live_routes.py` | 912 | 1368 | **67%** ✗ |

**C. 一个越界文件**

`attribution_core.py` —— 818 行，**纯计算**（无 HTTP、无 IO），却放在 `api/` 下。docstring 明说：抽出来是为了让 route 文件保持薄。

### 2.3 `src/` —— 业务模块（规模）

| 模块 | 文件数 | 行数 |
|---|---|---|
| `src/tools/` | **84** | **37802** |
| `src/channels/` | 33 | 20838 |
| `src/quantlib/` | 19 | 12318 |
| `src/api/` | 25 | 10682 |
| `src/agent/` | 13 | 6333 |
| `src/live/` | 11 | 4512 |
| `src/swarm/` | 9 | 4481 |
| `src/providers/` | 8 | 4361 |
| `src/trading/` | 12 | 3654 |
| `src/portfolio/` | 11 | 3563 |
| `src/factors/` | 9 | 3484 |
| `src/shadow_account/` | 11 | 3237 |
| `src/memory/` | 7 | 2969 |
| `src/strategy_discovery/` | 8 | 2852 |
| `src/scheduled_research/` | 8 | 2612 |
| `src/entities/` | 4 | 2528 |
| `src/session/` | 9 | 2328 |
| `src/config/` | 9 | 2255 |
| `src/strategy_store/` | 8 | 1859 |
| `src/goal/` | 5 | 1459 |
| `src/governance/` | 3 | 1367 |
| `src/openbb_bridge/` | 6 | 1054 |
| `src/core/` | **3** | **796** |
| `src/hypotheses/` | 3 | 731 |
| `src/channelsui/` | 8 | 459 |
| `src/security/` | 5 | 300 |
| `src/utils/` | 1 | 65 |
| `src/skills/` | 0(.py) | 0（全是目录） |

### 2.4 其它顶层目录

| 目录 | 状态 |
|---|---|
| `backtest/` | 【未查证】有 `engines/ loaders/ optimizers/` 子目录 |
| `cli/` | 【未查证】有 `commands/ ui/ utils/`，还有 `institutional/` 子目录 |
| `skills/` | 【未查证】顶层 1 个 skill 目录 |
| `evals/` | 【未查证】 |
| `scripts/` | 【未查证】 |
| `tests/` | 【未查证】 |

**注**：`backtest/` 和 `cli/` 在顶层，**与 `src/` 平级**——这点需要后续确认它们的边界。

---

## 三、前端 `frontend/`

### 3.1 结构

```
src/
├── components/    ← 布局、图表、聊天、设置、选项、持仓、run
│   ├── layout/
│   ├── chat/
│   ├── charts/
│   ├── common/
│   ├── options/
│   ├── portfolio/
│   ├── run/
│   └── settings/  ← 5 个文件（40KB / 14KB / 5KB / 13KB / 12KB）
├── pages/         ← 15 个扁平页面
├── hooks/         ← 5 个
├── i18n/          ← 多语言
├── lib/           ← 20+ 工具
├── stores/        ← 状态
├── types/
└── router.tsx
```

### 3.2 关键约束

- `router.tsx`：**18 条路由全平级写死**，加页面要改路由表。
- `Layout.tsx`：**NAV 数组硬编码在组件里**，加二级要改组件。
- `components/settings/` 里已有 5 个现成组件（`ChannelConfigPanel` / `ChannelSettings` / `ModelPicker` / `QVerisSettings` / `SourcePrioritySettings`），**归属未定**。

---

## 四、桌面壳 `desktop/electron/`

【未查证】。

---

## 五、问题清单

按严重程度排。

### P1 · 入口不插件式【已查证】

- **证据**：`api_server.py` 手工 import + register 20+ 个 route 模块。
- **影响**：加一个 route = 改入口。违反"插件式"。

### P2 · Route 文件厚薄差 10 倍，无约定【已查证】

- **证据**：`attribution_routes.py` 36% vs `channels_config_routes.py` 86%。
- **影响**：同一个目录里两种写法；新作者无法照抄标准。

### P3 · core 层是空壳【已查证】

- **证据**：`src/core/` 只有 3 文件 796 行，而 `src/tools/` 84 文件 37802 行。
- **影响**：业务逻辑无处下沉，散落各模块。

### P4 · 命名与位置语义混乱【已查证】

- **证据**：`attribution_core.py` 带 `_core` 却在 `api/` 下。
- **影响**：看名字猜不到位置，看位置猜不到职责。

### P5 · 两套入口风格不一致【已查证】

- **证据**：`api_server.py`（薄，函数式挂载）+ `mcp_server.py`（3188 行厚）。
- **影响**：不清楚 MCP 是"另一个 view"还是"独立业务"。【需查证】

### P6 · 前端路由/菜单硬编码【已查证】

- **证据**：`router.tsx` 18 条平级；`Layout.tsx` NAV 硬编码。
- **影响**：前后端一致的问题——加模块要改多处。

### P7 · 模块规模失控风险【已查证】

- **证据**：`src/tools/` 84 文件 37802 行。
- **影响**：单模块过大，是否也需要拆/自注册。【未查证：tools 内部结构】

### P8 · `backtest/` `cli/` 与 `src/` 关系不明【未查证】

- **证据**：三个目录平级，但 `backtest/` 有自己的 engines/loaders/optimizers。
- **影响**：不确定是否有平行实现。

### P9 · 插件加载机制未统一【未查证】

- **对象**：`skills/`（100+ 目录）、`trading/connectors/`（20 个）、`factors/zoo/`（5 个子目录）。
- **疑问**：是**扫描自注册**，还是 `__init__.py` 手写 import？这决定它们是不是真插件。
- **影响**：如果手写 import，那"加一个 skill"就还是要改代码。

### P10 · 前端 `components/settings/` 归属未定【未查证】

- **证据**：5 个现成组件，不知归到哪个菜单下。

---

## 六、待查证的清单

按优先级：

1. `src/core/` 3 个文件是什么（决定 core 层该放什么）。
2. `src/skills/` / `trading/connectors/` / `factors/zoo/` 的加载机制（决定"真插件"还是"假插件"）。
3. `mcp_server.py` 3188 行的结构（决定它是不是"第二个厚入口"）。
4. `backtest/` 与 `src/` 的边界。
5. `cli/` 与 `api_server.py` 的关系。
6. `desktop/electron/`。

---
