### 05_rollback_global_params_ui.tsx
// 描述：从 GlobalParams.tsx 的 2.1 节中移除了以下字段配置

// --------- 移除的代码片段（原样） ---------
            { key: "strict_mode_S01_H", label: "严格模式：找底失败即中断", type: "select", options: ["false", "true"] },
            { key: "strict_mode_S02_H", label: "严格模式：拐点失败即中断", type: "select", options: ["false", "true"] },
            { key: "strict_mode_S03_H", label: "严格模式：地量失败即中断", type: "select", options: ["false", "true"] },
            { key: "strict_mode_S04_H", label: "严格模式：异动失败即中断", type: "select", options: ["false", "true"] },
