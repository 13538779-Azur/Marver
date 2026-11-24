/**
 * 状态：未接入（无渲染器/编辑器消费，仅作契约地基，勿当作在跑）
 * blockRegistry.ts — 前端页面块名册（唯一寻址真值）
 *
 * 与后端 registry 的分工：
 *   后端：只下发业务语义（块类型 id + 属性数据 + 顺序）
 *   前端：本文件负责 id → 组件 的映射与契约
 *
 * 三条纪律：
 *   1. 本名册是唯一寻址真值，后端不得下发明细或样式；
 *   2. 后端未注册的 type → resolveBlock 返回 null，由渲染层降级为占位块，不报错、不静默丢弃；
 *   3. props 契约住前端，后端只给序列化数据。
 */
import type { ComponentType } from "react";
import { PageHeader } from "@/containers/PageHeader";
import { RunningOutput } from "@/containers/RunningOutput";
import { FlatTable } from "@/widgets";
import { TabText } from "../../main/config/typography";

export const BLOCK_UNKNOWN = "__unknown__";

export type BlockType =
  | "page_header"
  | "run_output"
  | "flat_table"
  | "tab_text";

export interface BlockSpec {
  /** 开发态显示名 */
  label: string;
  /** 运行态渲染组件 */
  component: ComponentType<any>;
  /** 默认属性（新建块时用） */
  defaults?: Record<string, unknown>;
  /** 可容纳子块的槽位名；空数组表示叶子块 */
  slots?: string[];
}

export const blockRegistry: Record<BlockType, BlockSpec> = {
  page_header: {
    label: "页头",
    component: PageHeader,
    defaults: { title: "", describe: "" },
  },
  run_output: {
    label: "运行输出",
    component: RunningOutput,
    defaults: { title: "运行输出", logs: [], status: "idle" },
    slots: [],
  },
  flat_table: {
    label: "平铺表格",
    component: FlatTable,
    defaults: { headers: [] },
    slots: ["children"],
  },
  tab_text: {
    label: "页签文字",
    component: TabText,
    defaults: {},
    slots: [],
  },
};

/** 未知类型返回 null，由调用方降级为占位块 */
export function resolveBlock(type: string): BlockSpec | null {
  return (blockRegistry as Record<string, BlockSpec>)[type] ?? null;
}

export function listBlocks(): { type: BlockType; label: string }[] {
  return (Object.keys(blockRegistry) as BlockType[]).map((t) => ({ type: t, label: blockRegistry[t].label }));
}
