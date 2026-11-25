/**
 * pages/label_def/chartTokens.ts —— 图表取色：唯一色源是 main/index.css 的 :root 令牌。
 *
 * 只做：读令牌真值 → 生成 ECharts 能用的颜色字符串 + 16 级红绿渐变。
 * 不做：定义色值（禁止硬编码），不做视觉决策。
 *
 * 口径
 *   16 级色阶：0 = danger（红）→ 15 = success（绿），每级 = 总跨度的 1/16
 *   列内行序 → 级：顶部 0（红）… 底部 15（绿）
 *   flat 档不走色阶，固定 muted
 */
type Hsl = [number, number, number];

const LEVELS = 16;

const cache = new Map<string, Hsl>();
const FALLBACK: Hsl = [220, 10, 60];

function read(tokenName: string): Hsl {
  const hit = cache.get(tokenName);
  if (hit) return hit;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(tokenName).trim();
  const m = raw.match(/(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%/);
  const hsl: Hsl = m ? [Number(m[1]), Number(m[2]), Number(m[3])] : FALLBACK;
  cache.set(tokenName, hsl);
  return hsl;
}

/** 令牌 → 颜色字符串 */
export function token(name: string): string {
  const [h, s, l] = read(name);
  return `hsl(${h}, ${s}%, ${l}%)`;
}

function mix(a: Hsl, b: Hsl, t: number): string {
  const h = a[0] + (b[0] - a[0]) * t;
  const s = a[1] + (b[1] - a[1]) * t;
  const l = a[2] + (b[2] - a[2]) * t;
  return `hsl(${h.toFixed(1)}, ${s.toFixed(1)}%, ${l.toFixed(1)}%)`;
}

let ramp: string[] | null = null;

/** 16 级色阶：0 红 → 15 绿 */
export function rampColor(index: number): string {
  if (!ramp) {
    const from = read("--danger");
    const to = read("--success");
    ramp = Array.from({ length: LEVELS }, (_, i) => mix(from, to, i / (LEVELS - 1)));
  }
  const i = Math.max(0, Math.min(LEVELS - 1, Math.round(index)));
  return ramp[i];
}

/** 列内行序 → 级（顶部 0 … 底部 15） */
export function rowLevel(row: number, rows: number): number {
  if (rows <= 1) return 0;
  return Math.round((row * (LEVELS - 1)) / (rows - 1));
}

/** 列内行序 → 色 */
export function rowColor(row: number, rows: number): string {
  return rampColor(rowLevel(row, rows));
}

/** 令牌 + 透明度（alpha 以 1/16 为一档） */
export function tokenAlpha(name: string, alpha: number): string {
  const [h, s, l] = read(name);
  const a = Math.max(0, Math.min(1, alpha));
  return `hsl(${h}, ${s}%, ${l}%, ${a.toFixed(3)})`;
}

/** 1/16 一档 */
export const ALPHA_STEP = 1 / 16;

/** 级 0..15 → 透明度 1/16..1 */
export function alphaOf(level: number): number {
  const i = Math.max(0, Math.min(15, Math.round(level)));
  return (i + 1) * ALPHA_STEP;
}

/** 固定用途令牌 */
export const chartToken = {
  primary: () => token("--primary"),
  muted: () => token("--muted-foreground"),
  foreground: () => token("--foreground"),
  grid: () => token("--chart-grid"),
  axis: () => token("--chart-axis"),
  text: () => token("--chart-text"),
  line: () => token("--info"),
};
