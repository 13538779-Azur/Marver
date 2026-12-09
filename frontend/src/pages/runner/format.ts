/**
 * format.ts —— 算子输出的可读化（页面专用）
 * 一字段一行：拐点链 / 段表 / 段摘要 / 小对象 / 标量。
 */
export type AnyOut = Record<string, any>;

export const num = (v: any, k = 4) => Number(v).toFixed(k);
export const mmdd = (d: string) => (d || "").slice(5);
export const sgn = (v: any) => `${Number(v) >= 0 ? "+" : ""}${Number(v).toFixed(4)}`;

export const fmt = (v: any) =>
  typeof v === "number" ? (Number.isInteger(v) ? String(v) : num(v)) : String(v);

export function formatOutput(output: AnyOut): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(output || {})) {
    if (v === null || v === undefined) continue;

    // 拐点链：[{kind, point:{idx,date,ma60}}]
    if (Array.isArray(v) && v[0] && v[0].point) {
      const chain = v.map((p: any) => `${p.kind}${p.point.idx}(${mmdd(p.point.date)}) ${num(p.point.ma60)}`);
      out.push(`${k}(${v.length})  ${chain.join("  →  ")}`);
      continue;
    }

    // 段表：[{from_idx,to_idx,per_bar,label}]
    if (Array.isArray(v) && v[0] && "label" in v[0]) {
      out.push(`${k}(${v.length})`);
      v.forEach((g: any) =>
        out.push(`  ${String(g.from_idx).padStart(3)} → ${String(g.to_idx).padStart(3)}   ${String(g.label).padEnd(9)} ${sgn(g.per_bar)}/根`),
      );
      continue;
    }

    // 段摘要：{label,per_bar,from_idx,from_date,to_idx,to_date}
    if (typeof v === "object" && !Array.isArray(v) && "label" in v) {
      out.push(`${k}  ${String(v.label).padEnd(9)} ${v.from_idx}(${mmdd(v.from_date)}) → ${v.to_idx}(${mmdd(v.to_date)})  ${sgn(v.per_bar)}/根`);
      continue;
    }

    // 其它小对象：{bin_start,bin_end}
    if (typeof v === "object" && !Array.isArray(v)) {
      out.push(`${k}  ${Object.entries(v).map(([a, b]) => `${a}=${fmt(b)}`).join("  ")}`);
      continue;
    }

    out.push(`${k}=${fmt(v)}`);
  }
  return out;
}
