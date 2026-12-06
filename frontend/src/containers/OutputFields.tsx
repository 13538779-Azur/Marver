/**
 * OutputFields.tsx — 计算结果的字段视图（表头 + 默认展开的值）
 *
 * 每个字段第一行是字段名（表头），下方直接显示值，不折叠。
 * output 里的 aux 键单独成「辅助输出」区，没有内容显示「无」。
 * 纯显示：不认识业务语义，只按值的形状渲染。
 */
import React from "react";

type Props = {
  output?: Record<string, any> | null;
  auxKey?: string;
};

const num = (v: any, k = 4) => Number(v).toFixed(k);
const mmdd = (d: string) => (d || "").slice(5);
const sgn = (v: any) => `${Number(v) >= 0 ? "+" : ""}${Number(v).toFixed(4)}`;

function scalar(v: any): React.ReactNode {
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : num(v);
  return String(v);
}

function valueNode(v: any): React.ReactNode {
  if (v === null || v === undefined) return <span className="sans-note">无</span>;

  // 拐点链：[{kind, point:{idx,date,ma60}}]
  if (Array.isArray(v) && v[0] && v[0].point) {
    return (
      <div className="space-y-1">
        {v.map((p: any, i: number) => (
          <div key={i} className="mono-main text-xs">
            {p.kind}{p.point.idx}({mmdd(p.point.date)}) {num(p.point.ma60)}
          </div>
        ))}
      </div>
    );
  }

  // 段表：[{from_idx,to_idx,per_bar,label}]
  if (Array.isArray(v) && v[0] && "label" in v[0]) {
    return (
      <div className="space-y-1">
        {v.map((g: any, i: number) => (
          <div key={i} className="mono-main text-xs">
            {String(g.from_idx).padStart(3)} → {String(g.to_idx).padStart(3)}　
            {String(g.label).padEnd(9)} {sgn(g.per_bar)}/根
          </div>
        ))}
      </div>
    );
  }

  // 段摘要：{label,per_bar,from_idx,from_date,to_idx,to_date}
  if (typeof v === "object" && !Array.isArray(v) && "label" in v) {
    return (
      <span className="mono-main text-xs">
        {String(v.label).padEnd(9)} {v.from_idx}({mmdd(v.from_date)}) → {v.to_idx}({mmdd(v.to_date)})　
        {sgn(v.per_bar)}/根
      </span>
    );
  }

  // 其它小对象：{a=1  b=2}
  if (typeof v === "object" && !Array.isArray(v)) {
    return (
      <div className="space-y-1">
        {Object.entries(v).map(([k, x]: [string, any]) => (
          <div key={k} className="mono-main text-xs">{k}={scalar(x)}</div>
        ))}
      </div>
    );
  }

  return <span className="mono-main text-xs">{scalar(v)}</span>;
}

function Field({ name, value }: { name: string; value: any }) {
  return (
    <div className="space-y-1">
      <div className="sans-note text-fg-3">{name}</div>
      <div className="text-sm text-fg-2">{valueNode(value)}</div>
    </div>
  );
}

export function OutputFields({ output, auxKey = "aux" }: Props) {
  const src = output || {};
  const aux = (src[auxKey] || {}) as Record<string, any>;
  const main = Object.entries(src).filter(([k]) => k !== auxKey);
  const auxEntries = Object.entries(aux);

  return (
    <div className="relative pl-block">
      <div className="absolute left-0 top-0 bottom-0 w-guide bg-border/50 rounded-full -translate-x-1/2 pointer-events-none" />
      <div className="relative z-10 space-y-3">
        {main.length === 0 && <span className="sans-note">无输出</span>}
        {main.map(([k, v]) => <Field key={k} name={k} value={v} />)}
      </div>

      <div className="relative z-10 mt-block pt-text border-t border-border/40">
        <div className="sans-note text-fg-3 mb-1">辅助输出</div>
        <div className="space-y-3">
          {auxEntries.length === 0
            ? <span className="sans-note">无</span>
            : auxEntries.map(([k, v]) => <Field key={k} name={k} value={v} />)}
        </div>
      </div>
    </div>
  );
}
