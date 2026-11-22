// hooks/useCheckList.ts
import { useState, useEffect, useCallback } from "react";
import { serviceAssetRebuild } from "@/services/serviceAssetRebuild";

export type ChecklistItemId = string;

export interface ChecklistItem {
  id: ChecklistItemId;
  label: string;
  group: "baseline" | "contract" | "phase1" | "phase2" | "phase3" | "phase4";
  children?: ChecklistItem[];
}

// 静态原始清单（和我们刚才的 checklist 一一对应）
const staticRoot: ChecklistItem[] = [
  {
    id: "baseline",
    label: "✅ 已确认 · 固化基线",
    group: "baseline",
    children: [
      { id: "b1", label: "数据链路：fetch(仅下载) → sync(入库+派生User_daily) → patch(离散补写，无前端接口)", group: "baseline" },
      { id: "b2", label: "读契约：业务统一读 User_daily；元信息读概要；禁止直接读原始日线/冗余日均线", group: "baseline" },
      { id: "b3", label: "时间坐标系：day_id 为交易日序号，寻址强制 (code, day_id)", group: "baseline" },
      { id: "b4", label: "五类资产/数据划分规则", group: "baseline" },
      { id: "b5", label: "校验机定位：AssetRebuild = 观测校验看板；只读为主，仅有限写权限", group: "baseline" },
      { id: "b6", label: "前端UI基座：五态规范、控件基类、28px行高、三档文本亮度、page/tab页面骨架", group: "baseline" },
      { id: "b7", label: "重构策略：耦合模块组整体重写；单点缺陷补丁修复", group: "baseline" },
      { id: "b8", label: "实施顺序：架构边界 → 契约 → 机制 → 编码", group: "baseline" },
    ],
  },
  {
    id: "contract",
    label: "⏳ 待对齐 · 契约定稿（优先完成）",
    group: "contract",
    children: [
      { id: "c1", label: "流程三层 schema：流程定义(YAML) / work_order实例 / run运行记录", group: "contract" },
      { id: "c2", label: "标的范围（股票code集合）归属定义", group: "contract" },
      { id: "c3", label: "runs目录结构、subject单标的文件、meta.yaml 必填字段规范", group: "contract" },
      { id: "c4", label: "节点双标识：稳定 node_key + 展示名称，禁止中文名寻址", group: "contract" },
      { id: "c5", label: "inputs白名单规则：User_daily字段 + 上下文标的字段", group: "contract" },
      { id: "c6", label: "术语定义：run_type(A/Q)、特征后缀 _A/_H", group: "contract" },
      { id: "c7", label: "文件格式规约：YAML（人工编辑）/ JSON（机器产出）+ 配套校验schema", group: "contract" },
      { id: "c8", label: "import依赖黑名单（禁止引用方向）", group: "contract" },
    ],
  },
  {
    id: "phase1",
    label: "🛠️ 阶段一：校验护栏（最先落地）",
    group: "phase1",
    children: [
      { id: "p1-1", label: "AST扫描器：函数清单提取", group: "phase1" },
      { id: "p1-2", label: "Import扫描器：依赖关系图、越界引用检查", group: "phase1" },
      { id: "p1-3", label: "资产注册扫描：重名、依赖/输出冲突校验", group: "phase1" },
      { id: "p1-4", label: "统一事实输出结构", group: "phase1" },
      { id: "p1-5", label: "契约对比引擎：缺失 / 多余 / 冲突 / 越界 四类校验", group: "phase1" },
      { id: "p1-6", label: "AssetRebuild前端看板：差异列表、重构进度、git备注注入、冲突快照导出", group: "phase1" },
      { id: "p1-7", label: "CI常驻检查：引用方向、资产注册合法性", group: "phase1" },
    ],
  },
  {
    id: "phase2",
    label: "🛠️ 阶段二：核心引擎组（耦合模块整体重写）",
    group: "phase2",
    children: [
      { id: "p2-1", label: "asset_registry / resolver / dag_engine / runner / asset api 重构", group: "phase2" },
      { id: "p2-2", label: "YAML流程定义解析", group: "phase2" },
      { id: "p2-3", label: "work_order 表结构落地", group: "phase2" },
      { id: "p2-4", label: "新版run产出目录结构落地", group: "phase2" },
      { id: "p2-5", label: "新版寻址、依赖解析机制", group: "phase2" },
      { id: "p2-6", label: "基线对齐：同标的物+参数，输出和旧版本可比", group: "phase2" },
    ],
  },
  {
    id: "phase3",
    label: "🛠️ 阶段三：零散补丁 & 前端迁移",
    group: "phase3",
    children: [
      { id: "p3-1", label: "存量孤立bug修复（硬编码查询、schema读取错误等）", group: "phase3" },
      { id: "p3-2", label: "剩余页面迁移到标准page骨架，标题层级规范落地", group: "phase3" },
    ],
  },
  {
    id: "phase4",
    label: "🧹 阶段四：收尾",
    group: "phase4",
    children: [
      { id: "p4-1", label: "清理校验机临时工具面板，仅保留CI所需检查", group: "phase4" },
      { id: "p4-2", label: "全链路回归", group: "phase4" },
      { id: "p4-3", label: "全套契约文档归档", group: "phase4" },
    ],
  },
];

export function useCheckList() {
  const [checkedMap, setCheckedMap] = useState<Record<ChecklistItemId, boolean>>({});
  const [loading, setLoading] = useState(true);

  // 加载状态
  useEffect(() => {
    serviceAssetRebuild
      .fetchChecklistStatus()
      .then((d) => setCheckedMap(d?.data ?? {}))
      .catch(() => setCheckedMap({}))
      .finally(() => setLoading(false));
  }, []);

  const toggle = useCallback(async (id: ChecklistItemId) => {
    const next = { ...checkedMap, [id]: !checkedMap[id] };
    setCheckedMap(next);
    await serviceAssetRebuild.saveChecklistStatus(next);
  }, [checkedMap]);

  return {
    root: staticRoot,
    checkedMap,
    toggle,
    loading,
  };
}
