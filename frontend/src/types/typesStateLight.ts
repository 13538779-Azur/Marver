// typesStateLight.ts — 状态灯与执行状态的类型真值（不含配色，配色归映射处）
// 注: done 指业务完成；接口响应字段的 "success" 属协议，不在此列
export type DoState = "idle" | "submitting" | "doing" | "paused" | "done" | "failed";

// 展开性（浮层/下拉/面板）—— 避开 K 线 open/close 与工单 open
export type ExpandState = "expanded" | "collapsed";
// 选择结果（原 checked）
export type PickState = "picked" | "unpicked" | "mixed";
