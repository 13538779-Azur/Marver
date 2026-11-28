// typesStateLight.ts — 状态灯与执行状态的类型真值（不含配色，配色归映射处）
export type DoState = "idle" | "submitting" | "doing" | "paused" | "success" | "failed";
