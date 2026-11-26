/**
 * pages/label_def/graphToLadder.ts —— 列状态 → 画布视图（一个果、最多四个因）。
 *
 * 入参是页面的列状态，不是规则树：
 *   画布在"还没选档"时也必须能出列、能点选，所以不能靠规则树反推因。
 *   规则树只用于保存与分级（buildRuleJson 负责），与这里解耦。
 *
 * 几何
 *   横向：一因一列（≤4），紧随其后一列是果；左右两端固定，列间等分（最多 4 因 + 1 果 = 5 列）
 *   纵向：13 行封顶；每列行数 = 该组档数（顶部对齐，行距一致，不补齐、不留空槽）
 *   点位上限：13×4 + 1（52 个档位点 + 1 个果节点）
 *
 * 槽位口径（画布自有，归前端）
 *   后端只出定义域事实（rail / tier / boundary / enabled），不给槽位、不给 level。
 *   signed：_down/_shrink → 7–12（离平盘越远越靠底），flat → 6，其余 → 0–5
 *   oneway：无后缀，按上侧 0–6
 *   rail_boolean：按定义序接在 13+（事实区）
 *
 * 连线：逐列推进，最后一列才收果；某列未选档则链在该处断开，不补点、不脑补。
 * 视觉参数（颜色、点径、线宽）不在本文件内 —— 由 LabelCanvas 按令牌决定。
 */
const ROW_CAP = 13;

const FLAT_SLOT = 6;
const FACT_BASE = 13;
const LEVEL_UP: Record<string, number> = { extreme: 0, huge: 1, sharp: 2, moderate: 3, slight: 4, negligible: 5 };
const LEVEL_DOWN: Record<string, number> = { negligible: 7, slight: 8, moderate: 9, sharp: 10, huge: 11, extreme: 12 };
const DOWN_SUFFIX = ["_down", "_shrink"];

export function slotOf(kind: string, tier: string, seq: number): number | null {
  if (kind === "rail_boolean") return FACT_BASE + seq;
  const head = tier.split("_")[0];
  if (head === "flat") return FLAT_SLOT;
  if (DOWN_SUFFIX.some(s => tier.endsWith(s))) return LEVEL_DOWN[head] ?? null;
  return LEVEL_UP[head] ?? null;
}

/** 档名首段即 level 名（extreme / flat / …）；事实区没有 level。 */
function levelOf(tier: string, slot: number | null): string | null {
  return slot !== null && slot <= 12 ? tier.split("_")[0] : null;
}

export type TierMeta = {
  tier: string;
  boundary: number | null;
  display: string | null;
  enabled: boolean;
};

export type RailMeta = { name: string; kind: string; tiers: TierMeta[] };

export type DomainView = {
  nodes: { id: string; rail?: string; tier?: string; label?: boolean; display?: string | null; layer: number }[];
  edges: { from: string; to: string }[];
  rails: RailMeta[];
  graph_excluded: string[];
};

/** 页面列状态：一列 = 一个组，tiers = 该列点亮的档 */
export type ColSel = { rail: string; tiers: string[] };

export type PanelCol = {
  x: number;
  rail: string | null;
  kind: string;
  rows: number;
  ref: boolean;
  display: string | null;
  tiers: string[];
};

export type PanelPoint = {
  id: string;
  x: number;
  y: number;
  rail: string | null;
  tier: string | null;
  display: string | null;
  level: string | null;
  /** 是否为平盘档（槽 6）；画布按令牌取色时用它分流 */
  flat: boolean;
  /** 槽位序号（0 顶 … 12 底，事实区 13+） */
  slot: number;
  strong: boolean;
};

export type Pos = { x: number; y: number };

export type LadderView = {
  cols: PanelCol[];
  ladders: PanelPoint[];
  marks: PanelPoint[];
  lines: { from: Pos; to: Pos }[];
  result: { x: number; y: number; display: string; grade: number };
  rowMax: number;
};

export function graphToLadder(
  view: DomainView,
  sel: ColSel[],
  resultDisplay?: string | null,
  grade = 0,
): LadderView | null {
  if (!sel.length) return null;

  const rails = new Map((view.rails || []).map(r => [r.name, r]));
  const excluded = new Set(view.graph_excluded || []);

  const cols: PanelCol[] = [];
  const ladders: PanelPoint[] = [];
  const marks: PanelPoint[] = [];
  let rowMax = 1;

  sel.forEach((c, x) => {
    const rail = rails.get(c.rail);
    if (!rail || excluded.has(c.rail)) {
      cols.push({ x, rail: c.rail, kind: rail?.kind ?? "?", rows: 0, ref: false, display: null, tiers: c.tiers });
      return;
    }

    const mapped = rail.tiers
      .map((t, seq) => ({ t, slot: slotOf(rail.kind, t.tier, seq) }))
      .filter((o): o is { t: TierMeta; slot: number } => o.slot !== null)
      .slice(0, ROW_CAP);

    const rows = mapped.length;
    rowMax = Math.max(rowMax, rows);
    cols.push({ x, rail: rail.name, kind: rail.kind, rows, ref: false, display: null, tiers: c.tiers });

    mapped.forEach(({ t, slot }, row) => {
      const strong = c.tiers.includes(t.tier);
      const p: PanelPoint = {
        id: `${rail.name}.${t.tier}`,
        x,
        y: row,
        rail: rail.name,
        tier: t.tier,
        display: t.display ?? null,
        level: levelOf(t.tier, slot),
        flat: slot === FLAT_SLOT,
        slot,
        strong,
      };
      if (t.enabled) ladders.push(p);
      if (strong) marks.push(p);
    });
  });

  const resultX = cols.length;
  const resultY = rowMax / 2;

  // ── 逐列推进：X → X → … → Y ──
  const byCol = new Map<number, PanelPoint[]>();
  for (const m of marks) {
    const arr = byCol.get(m.x);
    if (arr) arr.push(m);
    else byCol.set(m.x, [m]);
  }

  const lines: { from: Pos; to: Pos }[] = [];
  for (let i = 0; i < cols.length; i += 1) {
    const cur = byCol.get(i) ?? [];
    const next = i + 1 < cols.length ? byCol.get(i + 1) ?? [] : null;
    for (const a of cur) {
      if (next === null) {
        lines.push({ from: { x: a.x, y: a.y }, to: { x: resultX, y: resultY } });
      } else {
        for (const b of next) {
          lines.push({ from: { x: a.x, y: a.y }, to: { x: b.x, y: b.y } });
        }
      }
    }
  }

  return {
    cols,
    ladders,
    marks,
    lines,
    result: {
      x: resultX,
      y: resultY,
      display: resultDisplay?.trim() || "果",
      grade,
    },
    rowMax,
  };
}
