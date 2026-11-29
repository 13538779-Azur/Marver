/**
 * pages/label_def/chartTokens.ts —— 图表取色：唯一色源是 CSS 令牌。
 * 只做：读取 chart-colors.css 中的 13 级色阶令牌，以及基础语义色。
 * 不做：动态插值、不做视觉决策。
 */

const cache = new Map<string, string>();
const FALLBACK = "hsl(220, 10%, 60%)";

function read(tokenName: string): string {
  const hit = cache.get(tokenName);
  if (hit) return hit;
  
  const raw = getComputedStyle(document.documentElement).getPropertyValue(tokenName).trim();
  const m = raw.match(/(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%/);
  const color = m ? `hsl(${m[1]}, ${m[2]}%, ${m[3]}%)` : FALLBACK;
  
  cache.set(tokenName, color);
  return color;
}

/** 令牌 → 颜色字符串 */
export function token(name: string): string {
  return read(name);
}

/** 13 级色阶：0 红 → 12 绿 */
export function tierColor(index: number): string {
  const i = Math.max(0, Math.min(12, Math.round(index)));
  return read(`--chart-tier-${i}`);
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

/* 尺寸令牌：数值型，与颜色分开解析 */
function readSize(name: string, fallback: number): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (!raw) return fallback;
  const n = parseFloat(raw);
  if (!Number.isFinite(n)) return fallback;
  // --text-xs 这类是 rem/em，直接 parseFloat 会得到 0.75 这种相对值，必须换算成 px
  if (/r?em$/i.test(raw)) {
    const root = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    return n * root;
  }
  return n;
}

/**
 * 图表内文字样式：字号取自 typography 的 note 档（.sans-note 用 --text-xs），
 * 颜色取语义色 --muted-foreground。不新建图表专用文字色，与 DOM 侧同源。
 */
export function chartNoteText(): { fontSize: number; fill: string } {
  return { fontSize: readSize("--text-xs", 11), fill: read("--muted-foreground") };
}

/** 固定几何令牌（px） */
export const chartSize = {
  dot: () => readSize("--chart-dot-r", 7),
  hit: () => readSize("--chart-hit-r", 13),
  stroke: () => readSize("--chart-stroke-w", 2),
};
