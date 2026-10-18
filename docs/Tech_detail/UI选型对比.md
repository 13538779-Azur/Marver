```markdown
# UI 选型对比 · NiceGUI vs Streamlit

> 用途：UI 技术选型决策记录。
> 更新：2026-10-14
> 状态：已定稿。

---

## 一、基础对比

| 维度 | Streamlit | NiceGUI |
|---|---|---|
| 语言 | Python | Python |
| 底层 | Tornado + React | FastAPI + Vue/Quasar |
| 交互模型 | 每次交互**全页重跑** | **局部刷新**，状态不丢 |
| 布局 | 上下堆叠为主 | 任意布局（网格、抽屉、卡片） |
| 组件 | 基础够用 | 更丰富（表格、树、图、终端） |
| 嵌入 | 难（自成一体） | `ui.run_with(app)` 可挂 FastAPI |
| 后台常驻 | 可以，但不擅长 | 天生支持 |
| 上手 | 1 小时 | 3~4 小时 |
| 美工 | 样式受限 | 可定制，但也不用从零 |

---

## 二、跟 Marver 架构的契合度

| Marver 层 | 需求 | Streamlit | NiceGUI |
|---|---|---|---|
| **Marver（外壳）** | 集成多引擎、菜单路由 | 勉强 | ✅ 可挂多应用 |
| **Marver_plus（内核）** | 参数配置 + 结果看板 | ✅ 够用 | ✅ 更合适 |
| **Vibe-Trading（Agent）** | 对话 + 流式输出 | ❌ 做不了 | ⚠️ 勉强，终态要 React |

---

## 三、跟当前工作进展的契合度

| 现状 | Streamlit | NiceGUI |
|---|---|---|
| 主链已跑通，要**参数均衡器** | 滑块够，但重跑会重绘全页 | ✅ 局部更新，滑块顺滑 |
| 要**树状分流图** | 静态图，交互弱 | ✅ 可做点击钻取 |
| 要**多步对比**（GE×T1×T2） | 表格堆叠 | ✅ 可做 tab / 分屏 |
| 要**跟 runner 联动** | 调 Python 直接跑 | ✅ 一样 |
| 要**以后嵌 Agent** | ❌ 不兼容 React 生态 | ⚠️ 可先做，后换 React |

---

## 四、三种终态路线

**路线 1：全程 Streamlit**
```
MVP → Agent
全程 Streamlit
```
- 代价：Agent 阶段做不了，要重写

**路线 2：Streamlit → React**
```
MVP 用 Streamlit → Agent 换 React
```
- 代价：中间换一次壳，逻辑层不动

**路线 3：NiceGUI → React**（推荐）
```
MVP 用 NiceGUI → Agent 换 React
```
- 好处：NiceGUI 更接近 React 的交互模型，迁移时心智负担小
- 好处：NiceGUI 基于 FastAPI，将来 React 也用 REST API，思路一致

---

## 五、跟 Vibe-Trading 的关系

| | Vibe-Trading 前端 | Streamlit | NiceGUI |
|---|---|---|---|
| 技术 | React | Python | Python + Vue |
| 能否复用 | — | ❌ | ❌ |
| 参考价值 | — | 低 | 中（交互模型） |
| 未来接 Agent | 直接接 | 接不了 | 需换 React |

**结论**：Agent 阶段必然换 React，Streamlit / NiceGUI 都是过渡。

---

## 六、结论

```
现在：NiceGUI 起步（交互好、易嵌、易迁）
将来：Agent 阶段换 React（复用 Vibe-Trading）
Marver_plus 的看板：NiceGUI 长期可用
```

**关键约束**：不管用哪个，**UI 只做输入、触发、展示，不重算数值**。
守住这条，换 UI 的成本都一样低。

---

## 七、NiceGUI 参考资源

### 官方
- 文档：nicegui.io/documentation
- 示例：GitHub `zauberzeug/nicegui` 的 examples 目录
- 社区项目：官方 Wiki 的 Community Projects

### 仪表盘模板
- `nicegui_dashboard`：含侧边栏、页头、卡片、表格的多页面应用

### 多页面教程
- 实时仪表盘 + CRUD + 文件上传 + 异步聊天的完整示例

### Agent 相关（为将来准备）
- `agex-ui`：Agent 驱动 UI 的演示，含流式响应

### 组件工具
- `NiceGui-UGForm`：表单构建器，适合参数配置界面
- `sioba-nicegui`：Web 终端嵌入，适合显示运行日志

---

（完）
```

存哪：`~/Desktop/Marver/docs/UI选型对比.md`
