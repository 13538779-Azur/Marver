/**
 * widgets/charts/graphToLadder.ts —— 规则 → 收敛面板（一个果、最多四个因）。
 *
 * 画布几何
 *   横向：一因一列（≤4），右侧一列留给果；同组不会二次出现，故列数 = 不同组数 + 引用标签数
 *   纵向：13 行封顶；每列行数 = 该因所属组的档数（顶部对齐，行距一致，不补齐、不留空槽）
 *   点位上限：13×4 + 1（52 个档位点 + 1 个果节点）
 *
 * 语义
 *   一个因可勾多档：该列画整组阶梯（淡色），勾中的档全部亮色，逐条连到果
 *   因是已有标签时不展开阶梯，只在该列放一个节点，纵向取 rowMax/2
 *   果节点只挂人输入的名字与叶子数，不带档位语义，纵向取 rowMax/2
 *   线 = 每个亮色点 → 果节点，条数 = 勾中的档数（含引用标签）
 *
 * 不含任何视觉参数（颜色、点径、线宽）—— 由组件按令牌决定。
 */
const MAX_FACTORS = 4;
const ROW_CAP = 13;

export type TierMeta = {
  tier: string;
  seq: number;
  slot: number | null;
  boundary: number | null;
  display: string | null;
  enabled: boolean;
};

export type RailMeta = { name: string; kind: string; tiers: TierMeta[] };
export type SlotDef = { slot: number; level: string; side: string };

export type DomainView = {
  nodes: { id: string; rail?: string; tier?: string; label?: boolean; display?: string | null; layer: number }[];
  edges: { from: string; to: string }[];
  rails: RailMeta[];
  slots: SlotDef[];
  graph_excluded: string[];
};

export type PanelCol = {
  x: number;
  rail: string | null;
  kind: string;
  rows: number;
  ref: boolean;                 // 该因是"已有标签"而非叶子
  display: string | null;
  tiers: string[];              // 该因勾中的档（引用标签时为空）
};

export type PanelPoint = {
  id: string;
  x: number;
  y: number;
  rail: string | null;
  tier: string | null;
  display: string | null;
  level: string | null;
  strong: boolean;              // true = 该因勾中的那一档
};

export type LadderView = {
  cols: PanelCol[];
  ladders: PanelPoint[];                      // 淡色：各因列的启用档
  marks: PanelPoint[];                        // 亮色：勾中的档 / 引用的标签
  lines: { from: { x: number; y: number }; to: { x: number; y: number } }[];
  result: { x: number; y: number; display: string; grade: number };
  rowMax: number;
};

type Factor = { rail: string; tiers: string[] } | { label: string };

/** 规则树 → 因列表：叶子按 rail 归并（同组只占一列），引用标签各占一列 */
function factorsOf(rule: unknown): Factor[] {
  const out: Factor[] = [];

  const walk = (node: unknown): void => {
    if (!node || typeof node !== "object") return;
    const r = node as Record<string, any>;
    if (Array.isArray(r.all)) { r.all.forEach(walk); return; }
    if (Array.isArray(r.any)) { r.any.forEach(walk); return; }
    if (r.not) { walk(r.not); return; }
    if (r.label) {
      if (!out.some(f => "label" in f && f.label === r.label)) out.push({ label: r.label });
      return;
    }
    if (r.rail && r.tier) {
      const hit = out.find(f => "rail" in f && f.rail === r.rail) as { rail: string; tiers: string[] } | undefined;
      if (hit) {
        if (!hit.tiers.includes(r.tier)) hit.tiers.push(r.tier);
      } else {
        out.push({ rail: r.rail, tiers: [r.tier] });
      }
    }
  };

  walk(rule);
  return out;
}

function countLeaves(node: unknown): number {
  if (!node || typeof node !== "object") return 0;
  const r = node as Record<string, any>;
  if (Array.isArray(r.all)) return r.all.reduce((n: number, c: unknown) => n + countLeaves(c), 0);
  if (Array.isArray(r.any)) return r.any.reduce((n: number, c: unknown) => n + countLeaves(c), 0);
  if (r.not) return countLeaves(r.not);
  if (r.rail && r.tier) return 1;
  return 0;
}

export function graphToLadder(
  view: DomainView,
  rule: unknown,
  resultDisplay?: string | null,
): LadderView | null {
  const factors = factorsOf(rule);
  if (factors.length === 0 || factors.length > MAX_FACTORS) return null;

  const rails = new Map((view.rails || []).map(r => [r.name, r]));
  const excluded = new Set(view.graph_excluded || []);
  const nodeById = new Map((view.nodes || []).map(n => [n.id, n]));
  const slotLevel = new Map<number, string>();
  for (const s of view.slots || []) slotLevel.set(s.slot, s.level);

  const cols: PanelCol[] = [];
  const ladders: PanelPoint[] = [];
  const marks: PanelPoint[] = [];
  let rowMax = 1;

  factors.forEach((f, x) => {
    // 因 = 已有标签：不展开阶梯，只在该列放一个节点
    if ("label" in f) {
      const dn = nodeById.get(f.label);
      cols.push({ x, rail: null, kind: "label", rows: 0, ref: true, display: dn?.display ?? f.label, tiers: [] });
      return;
    }

    const rail = rails.get(f.rail);
    if (!rail || excluded.has(f.rail)) {
      cols.push({ x, rail: f.rail, kind: rail?.kind ?? "?", rows: 0, ref: false, display: null, tiers: f.tiers });
      return;
    }

    const tiers = rail.tiers.filter(t => t.slot !== null);
    const rows = Math.min(tiers.length, ROW_CAP);
    rowMax = Math.max(rowMax, rows);
    cols.push({ x, rail: rail.name, kind: rail.kind, rows, ref: false, display: null, tiers: f.tiers });

    tiers.forEach((t, row) => {
      if (row >= rows) return;
      const strong = f.tiers.includes(t.tier);
      const p: PanelPoint = {
        id: `${rail.name}.${t.tier}`,
        x,
        y: row,
        rail: rail.name,
        tier: t.tier,
        display: t.display ?? null,
        level: slotLevel.get(t.slot as number) ?? null,
        strong,
      };
      if (t.enabled) ladders.push(p);
      if (strong) marks.push(p);
    });
  });

  const resultX = cols.length;
  const resultY = rowMax / 2;

  // 因是标签时，节点落在该列的纵向中段
  cols.forEach(c => {
    if (!c.ref) return;
    marks.push({
      id: `ref:${c.x}`,
      x: c.x,
      y: resultY,
      rail: null,
      tier: null,
      display: c.display,
      level: null,
      strong: true,
    });
  });

  const lines = marks.map(m => ({
    from: { x: m.x, y: m.y },
    to: { x: resultX, y: resultY },
  }));

  return {
    cols,
    ladders,
    marks,
    lines,
    result: {
      x: resultX,
      y: resultY,
      display: resultDisplay?.trim() || "果",
      grade: countLeaves(rule),
    },
    rowMax,
  };
}
