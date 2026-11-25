/**
 * widgets/charts/graphToLadder.ts —— 定义域视图 → LabelGraphChart 输入。
 *
 * 轴口径
 *   横轴 = L1 列（rail，定义域顺序，排除 graph_excluded）+ 右侧一列标签节点
 *   纵轴 = 档级槽：0–5 上侧、6 flat、7–12 下侧；13–17 fact 区（boolean 独立一组，不进档级编号）
 *   标签节点不落档级轴：只表达叶子数（grade），在槽区间内等距铺开
 *   一条线 = 一个标签，端点 = 它引用的叶子，或它引用的标签（L3）
 *
 * 档级槽、enabled、display 一律由 /api/labels/graph 的 rails 段给出，前端不解析档名。
 */
const COLORS = [
  "#22c55e", "#38bdf8", "#f472b6", "#facc15", "#a78bfa",
  "#fb923c", "#2dd4bf", "#f87171", "#94a3b8", "#e879f9",
];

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

export type LadderPoint = {
  id: string;
  rail: string | null;
  tier: string | null;
  x: number;
  y: number;
  display: string | null;
};

export type LadderPath = {
  key: string;
  display: string | null;
  grade: number;
  color: string;
  pts: { x: number; y: number }[];
};

export type LadderView = {
  cols: { rail: string; kind: string; x: number }[];
  ladders: LadderPoint[];
  marks: LadderPoint[];
  labelsPts: LadderPoint[];
  paths: LadderPath[];
  factRows: { slot: number; tier: string; display: string | null }[];
  slotMax: number;
};

export function graphToLadder(view: DomainView): LadderView | null {
  const excluded = new Set(view.graph_excluded || []);
  const rails = (view.rails || []).filter(r => !excluded.has(r.name));
  if (!rails.length) return null;

  const cols = rails.map((r, i) => ({ rail: r.name, kind: r.kind, x: i }));

  const byId = new Map<string, LadderPoint>();
  const ladders: LadderPoint[] = [];
  const factRows: { slot: number; tier: string; display: string | null }[] = [];
  let slotMax = 0;

  rails.forEach((r, x) => {
    for (const t of r.tiers) {
      if (t.slot == null) continue;                 // 排除档：不进坐标，也不静默造点
      const p: LadderPoint = {
        id: `${r.name}.${t.tier}`,
        rail: r.name,
        tier: t.tier,
        x,
        y: t.slot,
        display: t.display ?? null,
      };
      byId.set(p.id, p);
      slotMax = Math.max(slotMax, t.slot);
      if (t.enabled) ladders.push(p);
      if (r.kind === "fact") factRows.push({ slot: t.slot, tier: t.tier, display: t.display ?? null });
    }
  });

  const labelNodes = view.nodes.filter(n => n.label);
  const labelX = cols.length;
  const span = slotMax + 1;
  const labelsPts: LadderPoint[] = labelNodes.map((ln, i) => ({
    id: ln.id,
    rail: null,
    tier: null,
    x: labelX,
    y: (span * (i + 1)) / (labelNodes.length + 1),
    display: ln.display ?? null,
  }));
  for (const p of labelsPts) byId.set(p.id, p);

  const paths: LadderPath[] = labelNodes.map((ln, i) => {
    const pts = view.edges
      .filter(e => e.to === ln.id)
      .map(e => byId.get(e.from))
      .filter((p): p is LadderPoint => !!p)
      .map(p => ({ x: p.x, y: p.y }))
      .sort((a, b) => a.x - b.x || a.y - b.y);
    pts.push({ x: labelX, y: byId.get(ln.id)!.y });
    return {
      key: ln.id,
      display: ln.display ?? null,
      grade: ln.layer,
      color: COLORS[i % COLORS.length],
      pts,
    };
  });

  const markIds = new Set<string>();
  for (const e of view.edges) {
    const p = byId.get(e.from);
    if (p && p.tier) markIds.add(e.from);           // 只收叶子；标签节点不算亮色叶子
  }
  const marks = [...markIds]
    .map(id => byId.get(id)!)
    .sort((a, b) => a.x - b.x || a.y - b.y);

  return { cols, ladders, marks, labelsPts, paths, factRows, slotMax };
}
