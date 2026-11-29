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
import type { LabelRail, LabelTier } from "@/services/serviceLabels";

const ROW_CAP = 13;

const FLAT_SLOT = 6;
const FACT_BASE = 13;
const LEVEL_UP: Record<string, number> = { extreme: 0, huge: 1, sharp: 2, moderate: 3, slight: 4, negligible: 5 };
const LEVEL_DOWN: Record<string, number> = { negligible: 7, slight: 8, moderate: 9, sharp: 10, huge: 11, extreme: 12 };
const DOWN_SUFFIX = ["_down", "_shrink"];

export function slotOf(side: string, tier: string, seq: number): number | null {
  if (side === "fact") return FACT_BASE + seq;
  const head = tier.split("_")[0];
  if (head === "flat") return FLAT_SLOT;
  if (DOWN_SUFFIX.some(s => tier.endsWith(s))) return LEVEL_DOWN[head] ?? null;
  const up = LEVEL_UP[head];
  if (up !== undefined) return up;
  // 单向档位（占比这类没有 up/down/flat 方向词的序列）按序号落槽
  if (side === "up_only") return seq;
  return null;
}

/**
 * 档位阈值文本（只读描述）：把每档写成 "> 66.66" / "≤ 66.66" / "= 0" / "< -9.8"。
 *
 * 口径与 LabelDefine 页面完全一致（同一份显示规则，含继承）：
 *   存储的 boundary 是该档自身的刻度，而一档实际覆盖的取值上界来自上一档的刻度，
 *   所以显示值按 srcIdx 取：上侧（i < pivot）取 nums[i-1]，下侧取 nums[i]，首末档取自身。
 *   pivot 优先取 tier 名含 flat 的档，否则末档阈值为 0 时视为零档；pivot 用 "="，
 *   首档 ">"、末档 "<"，其余上侧 "≤"、下侧 "≥"。
 * 无阈值的档（布尔这类）给 null，不显示。
 */
export function boundTexts(
  tiers: { tier: string; boundary?: number | null }[],
): (string | null)[] {
  const n = tiers.length;
  if (!n) return [];
  const nums = tiers.map(t => (typeof t.boundary === "number" ? t.boundary : null));

  let pivot = tiers.findIndex(t => t.tier.includes("flat"));
  if (pivot < 0 && nums[n - 1] === 0) pivot = n - 1;

  const srcIdx = (i: number): number => {
    if (pivot < 0) return i;
    if (i === 0 || i === n - 1) return i;
    return i < pivot ? i - 1 : i;
  };
  const opOf = (i: number): string => {
    if (i === pivot) return "=";
    if (i === 0) return ">";
    if (i === n - 1) return "<";
    if (pivot < 0) return "≤";
    return i < pivot ? "≤" : "≥";
  };

  return tiers.map((_, i) => {
    const v = nums[srcIdx(i)];
    if (v === null) return null;
    return `${opOf(i)} ${v}`;
  });
}

/**
 * 每档实际覆盖的取值上界（用于占比合计约束）：
 *   首档（> 刻度）       → 100，表示上不封顶（100 分制下按满额计）
 *   pivot 档（= 0）      → 0，它本身的取值就是 0
 *   其余档               → 上一档刻度（该档的取值不会超过它）
 * 无阈值的档给 null。上界与显示值不同（显示用档自身刻度），这里专供额度计算。
 */
export function tierCaps(
  tiers: { tier: string; boundary?: number | null }[],
): (number | null)[] {
  const n = tiers.length;
  if (!n) return [];
  const nums = tiers.map(t => (typeof t.boundary === "number" ? t.boundary : null));

  let pivot = tiers.findIndex(t => t.tier.includes("flat"));
  if (pivot < 0 && nums[n - 1] === 0) pivot = n - 1;

  return tiers.map((_, k) => {
    if (nums[k] === null) return null;
    if (k === 0) return 100;
    if (k === pivot) return nums[k];
    return nums[k - 1];
  });
}

/** 档名首段即 level 名（extreme / flat / …）；事实区没有 level。 */
function levelOf(tier: string, slot: number | null): string | null {
  return slot !== null && slot <= 12 ? tier.split("_")[0] : null;
}

export type DomainView = {
  rails: LabelRail[];
  /** 不进图的 rail（percent 类），后端显式列出 */
  graph_excluded: string[];
};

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
  /** 该档阈值的只读描述，如 "> 66.66" / "= 0"；无阈值档为 null */
  bound?: string | null;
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
      .map((t, seq) => ({ t, slot: slotOf(rail.side, t.tier, seq) }))
      .filter((o): o is { t: LabelTier; slot: number } => o.slot !== null)
      .slice(0, ROW_CAP);

    const bounds = boundTexts(mapped.map(o => o.t));
    const rows = mapped.length;
    // 画布纵向恒为 13 格：档数少的组顶部对齐，不压缩网格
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
      bound: bounds[row] ?? null,
      };
      if (t.enabled) ladders.push(p);
      if (strong) marks.push(p);
    });
  });

  rowMax = ROW_CAP;   // 13 格固定，不随所选组档数变化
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
