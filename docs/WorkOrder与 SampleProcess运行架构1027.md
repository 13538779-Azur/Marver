最终的**《WorkOrder 与 SampleProcess 运行架构蓝图》**

---

### 📜 核心架构蓝图 (v2.0)

#### 1. WorkOrder (Editor / 作战计划)
*   **职责**：只管“步骤、函数名、专属参数”。
*   **存储**：写本地 JSON；写数据库（整段 JSON 存入专属字段）。
*   **输出物约束**：
    *   **Round 1~3**：严格声明（如 `outputs: ["D0x_idx"]`），主流程强校验。
    *   **Round 4 (升维)**：宽松声明，直接扔进 `features` 容器。

#### 2. SampleProcess (Exciter / 调度引擎)
*   **调度机制**：基于**装饰器注册 (`@register`)** 的动态分发。彻底抛弃硬编码。
*   **执行循环**：按工单 JSON 的步骤循环 -> 查注册表找函数 -> 统一传参 `(context, params)` -> 接收结果。
*   **上下文 `context` 管理**：
    *   导航节点直接放第一层（如 `context["D1_idx"]`）。
    *   所有衍生特征统一挂载到子容器（`context["features"]`）。

#### 3. 算子标准化 (Unified Operators)
*   废除以前乱七八糟的函数签名，**全面统一为 `func(context, params)`**。
*   算子从 `context` 取原料，从 `params` 取阈值，将结果字典返回。

#### 4. 独立参数与 RunID (配置与版本的分离)
*   **WorkOrder** 不存参数值，只存结构。
*   **参数值** 独立存在 MySQL 和 JSON 里，每次修改自动生成一个新版本的 `run_id`。
*   **Runner** 负责拿着 WorkOrder 结构和指定 `run_id` 的参数，丢给 `SampleProcess` 启动执行。

---

这套架构已经把“数据的流转（第一层）”、“参数的版本（第二层）”、“算子的调度（第三层）”完美解耦。
