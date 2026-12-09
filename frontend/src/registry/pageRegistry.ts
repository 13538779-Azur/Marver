/**
 * registry/pageRegistry.ts —— 页面事实的唯一入口。
 *
 * 一页一条：路由、分组、菜单项名、页头标题/说明、页内局部词、容器组件。
 * key 就是容器文件名（同名同源）：改文件名或组件名，这里立刻编译报错。
 * 组件一律 lazy 动态导入：本文件不静态依赖任何页面，避免 registry → 页面 → PageHeader → registry 成环。
 *
 * 增页：新建容器文件 + 这里加一条。删页：删这一条，菜单与路由同时消失。
 */
import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import { Play, Tags, Settings, type LucideIcon } from "lucide-react";

export type GroupEntry = { key: string; name: string; icon: LucideIcon };

export const GROUPS: GroupEntry[] = [
  { key: "run", name: "回测研究", icon: Play },
  { key: "config", name: "标签管理", icon: Tags },
  { key: "other", name: "其他设置", icon: Settings },
];

export type PageEntry = {
  route: string;                 // 完整路径，如 "/labels/define"
  group: string;                 // GROUPS 的 key；菜单按它分组
  nav: string;                   // 菜单项名
  title: string;                 // 页头标题
  describe: string;              // 页头下一行说明
  words?: Record<string, string>; // 页内局部词（原来 uiText 的 board/tabs）
  component: LazyExoticComponent<ComponentType>;
};

export const PAGES = {
  Runner: {
    route: "/processing/runner", group: "run",
    nav: "运行中心", title: "运行中心", describe: "不让每一步进黑盒子",
    component: lazy(() => import("@/pages/runner/Runner").then(m => ({ default: m.Runner }))),
  },
  WorkFlow: {
    route: "/processing/workflow", group: "run",
    nav: "流程编排", title: "流程编排", describe: "自定义业务流程",
    component: lazy(() => import("@/pages/workflow/WorkFlow").then(m => ({ default: m.WorkFlow }))),
  },
  Strategies: {
    route: "/run/strategy", group: "run",
    nav: "策略中心", title: "策略中心", describe: "策略统一入口，待开发",
    component: lazy(() => import("@/pages/strategies/Strategies").then(m => ({ default: m.Strategies }))),
  },
  LabelDefine: {
    route: "/labels/define", group: "config",
    nav: "标签设定", title: "标签设定", describe: "基础标签阈值设置",
    component: lazy(() => import("@/pages/labels/LabelDefine").then(m => ({ default: m.LabelDefine }))),
  },
  LabelEdit: {
    route: "/labels/edit", group: "config",
    nav: "标签编辑", title: "标签编辑", describe: "复合标签组装",
    component: lazy(() => import("@/pages/labels/LabelEdit").then(m => ({ default: m.LabelEdit }))),
  },
  AssetsTree: {
    route: "/architect-tree", group: "other",
    nav: "现状盘点", title: "现状盘点", describe: "磁盘事实的唯一视图",
    component: lazy(() => import("@/pages/architect/AssetsTree").then(m => ({ default: m.AssetsTree }))),
  },
  AssetRebuild: {
    route: "/settings/asset-rebuild", group: "other",
    nav: "任务看板", title: "重构看板", describe: "资产重构的过程管理看板",
    words: { plan: "任务规划", git: "Git 记录" },
    component: lazy(() => import("@/pages/rebuild/AssetRebuild").then(m => ({ default: m.AssetRebuild }))),
  },
  SyncData: {
    route: "/settings/sync", group: "other",
    nav: "数据同步", title: "数据同步", describe: "源数据的同步",
    component: lazy(() => import("@/pages/sync/SyncData").then(m => ({ default: m.SyncData }))),
  },
  LabelResult: {
    route: "/labels/result", group: "config",
    nav: "标签结果", title: "标签结果", describe: "已保存标签的只读视图",
    component: lazy(() => import("@/pages/labels/LabelResult").then(m => ({ default: m.LabelResult }))),
  },
  TradeLog: {
    route: "/trade/log", group: "other",
    nav: "交易日志", title: "交易日志", describe: "每日交易计划与复盘",
    component: lazy(() => import("@/pages/rebuild/TradeLog").then(m => ({ default: m.TradeLog }))),
  },
} satisfies Record<string, PageEntry>;

export type PageKey = keyof typeof PAGES;
