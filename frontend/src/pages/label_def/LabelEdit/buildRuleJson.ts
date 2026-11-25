/**
 * pages/label_def/LabelEdit/buildRuleJson.ts —— 集线器状态 → 后端可识别的规则树。
 *
 * 唯一拼树入口。RuleBuilder 不得再自己写一份。
 *
 * 叶子只有两种（与 algorithm/labels/label_classify.rule 一致）
 *   {"rail": <rail 名>, "tier": <档位 key>}   一个数值折档后命中
 *   {"label": <已有标签 key>}                  引用另一个标签（保引用，不内联）
 * 组合只有三种：all / any / not
 *
 * 分级口径与后端 grade() 相同：展开后的叶子数，引用的标签按其自身叶子数计入。
 */

export type Leaf = { rail: string; tier: string };
export type Ref = { label: string };
export type RuleNode =
  | { all: RuleNode[] }
  | { any: RuleNode[] }
  | { not: RuleNode }
  | Leaf
  | Ref;

export interface HubState {
  /** rail 名，或已有标签 key */
  group: string;
  /** 勾选的 tier；引用标签时为空 */
  keys: string[];
  /** 是否为引用已有标签 */
  isRef: boolean;
}

/** 一个集线器 → 规则节点。未选满返回 null（不生成半截规则）。 */
export function hubToNode(hub: HubState): RuleNode | null {
  if (!hub.group) return null;
  if (hub.isRef) return { label: hub.group };
  if (hub.keys.length === 0) return null;
  if (hub.keys.length === 1) return { rail: hub.group, tier: hub.keys[0] };
  return { any: hub.keys.map(k => ({ rail: hub.group, tier: k })) };
}

/** 多个条件合并：单条直接返回，多条用 all。空条件不计入。 */
export function combine(nodes: (RuleNode | null)[]): RuleNode | null {
  const valid = nodes.filter(Boolean) as RuleNode[];
  if (valid.length === 0) return null;
  if (valid.length === 1) return valid[0];
  return { all: valid };
}

/** 分级：展开后的叶子数。引用的标签按自身叶子数展开。 */
export function gradeOf(node: RuleNode | null, labels: { key: string; rule?: RuleNode }[]): number {
  return count(node, labels, new Set());
}

function count(node: RuleNode | null, labels: { key: string; rule?: RuleNode }[], path: Set<string>): number {
  if (!node || typeof node !== "object") return 0;
  if ("all" in node) return node.all.reduce((n, c) => n + count(c, labels, path), 0);
  if ("any" in node) return node.any.reduce((n, c) => n + count(c, labels, path), 0);
  if ("not" in node) return count(node.not, labels, path);
  if ("label" in node) {
    if (path.has(node.label)) return 0; // 环：后端会抛错，这里只保证不卡死
    const ld = labels.find(l => l.key === node.label);
    return ld?.rule ? count(ld.rule, labels, new Set([...path, node.label])) : 0;
  }
  if ("rail" in node && "tier" in node) return 1;
  return 0;
}

/** 结构树文本（右侧结果区的第一栏，纯展示）。 */
export function treeText(node: RuleNode | null, labels: { key: string; rule?: RuleNode }[] = []): string[] {
  if (!node) return [];
  return walk(node, "", labels, new Set());
}

function walk(node: RuleNode, indent: string, labels: { key: string; rule?: RuleNode }[], path: Set<string>): string[] {
  if ("all" in node) return [`${indent}ALL`, ...node.all.flatMap(c => walk(c, indent + "  ", labels, path))];
  if ("any" in node) return [`${indent}ANY`, ...node.any.flatMap(c => walk(c, indent + "  ", labels, path))];
  if ("not" in node) return [`${indent}NOT`, ...walk(node.not, indent + "  ", labels, path)];
  if ("label" in node) {
    if (path.has(node.label)) return [`${indent}↳ ${node.label}（环）`];
    const ld = labels.find(l => l.key === node.label);
    const head = `${indent}↳ ${node.label}${ld?.key ? "" : "（缺失）"}`;
    return ld?.rule ? [head, ...walk(ld.rule, indent + "  ", labels, new Set([...path, node.label]))] : [head];
  }
  if ("rail" in node) return [`${indent}${node.rail} = ${node.tier}`];
  return [];
}
