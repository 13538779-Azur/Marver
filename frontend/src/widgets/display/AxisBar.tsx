/**
 * widgets/display/AxisBar.tsx —— 一条轴的两个态（标准件）
 *
 * AxisBar   ：五段轴，纯展示。四阈值切五段，业务判定归后端 valid_eval。
 * AxisFields：同一条轴的编辑态，四个边界均分交错，可直接改数。
 *
 * 编辑态为什么不按比例定位：边界之间没有公共量纲和刻度基准，按比例画会
 * 假装成刻度尺、四个输入还会互相压住。展示态有实际值当锚点，才用比例。
 */
import { Circle, AlertCircle, CheckCircle2, MinusCircle } from "lucide-react";

export type AxisStatus = "adversarial" | "edge" | "valid" | "failed";

export interface AxisBarProps {
  value: number | null;
  adversMin?: number | null;
  adversMax?: number | null;
  validMin?: number | null;
  validMax?: number | null;
  /** 后端 valid_eval 的结果；缺省时按四阈值推导 */
  status?: AxisStatus;
  digits?: number;
  className?: string;
}

const num = (v?: number | null) => (typeof v === "number" && Number.isFinite(v) ? v : null);

function deriveStatus(v: number, aMin: number | null, aMax: number | null, vMin: number | null, vMax: number | null): AxisStatus {
  if (aMin !== null && v < aMin) return "adversarial";
  if (aMax !== null && v > aMax) return "adversarial";
  if (vMin !== null && vMax !== null && v >= vMin && v <= vMax) return "valid";
  if (vMin !== null && vMax === null && v >= vMin) return "valid";
  if (vMax !== null && vMin === null && v <= vMax) return "valid";
  return "edge";
}

const TONE: Record<AxisStatus, { icon: typeof Circle; text: string; cursor: string }> = {
  adversarial: { icon: AlertCircle, text: "text-danger", cursor: "bg-danger" },
  edge: { icon: Circle, text: "text-warning", cursor: "bg-warning" },
  valid: { icon: CheckCircle2, text: "text-success", cursor: "bg-success" },
  failed: { icon: MinusCircle, text: "text-muted-foreground", cursor: "bg-muted-foreground" },
};

export function AxisBar({
  value,
  adversMin,
  adversMax,
  validMin,
  validMax,
  status,
  digits = 2,
  className = "",
}: AxisBarProps) {
  const v = num(value);
  const aMin = num(adversMin);
  const aMax = num(adversMax);
  const vMin = num(validMin);
  const vMax = num(validMax);

  const st: AxisStatus = v === null ? "failed" : status ?? deriveStatus(v, aMin, aMax, vMin, vMax);
  const { icon: Icon, text: tone, cursor } = TONE[st];

  // 显示范围：以四阈值与实际值定界，两端各留 10%
  const marks = [aMin, aMax, vMin, vMax, v].filter((x): x is number => x !== null);
  let lo = marks.length ? Math.min(...marks) : 0;
  let hi = marks.length ? Math.max(...marks) : 1;
  if (lo === hi) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.1;
  lo -= pad;
  hi += pad;
  const pct = (x: number) => Math.max(0, Math.min(100, ((x - lo) / (hi - lo)) * 100));

  const band = (from: number, to: number, cls: string) =>
    to > from ? (
      <div className={`absolute h-full ${cls}`} style={{ left: `${from}%`, width: `${to - from}%` }} />
    ) : null;

  const aMinPct = aMin !== null ? pct(aMin) : 0;
  const aMaxPct = aMax !== null ? pct(aMax) : 100;
  const vMinPct = vMin !== null ? pct(vMin) : aMinPct;
  const vMaxPct = vMax !== null ? pct(vMax) : aMaxPct;

  const tick = (at: number, label: number, cls = "mono-muted") => (
    <span className={`absolute ${cls}`} style={{ left: `${at}%`, transform: "translateX(-50%)" }}>{label}</span>
  );

  return (
    <div className={`flex items-center gap-3 w-full ${className}`}>
      <Icon className={`w-icon h-icon shrink-0 ${tone}`} />

      <div className="flex flex-col w-full min-w-0">
        <div className="flex justify-between items-center h-4 mb-0.5">
          <span className={`text-xs font-mono ${tone}`}>
            {v === null ? "—" : v.toFixed(digits)}
          </span>
        </div>

        <div className="relative h-1.5 bg-muted/30 rounded-full w-full overflow-hidden">
          {band(0, aMinPct, "bg-danger/15")}
          {band(aMinPct, vMinPct, "bg-warning/20")}
          {band(vMinPct, vMaxPct, "bg-success/30")}
          {band(vMaxPct, aMaxPct, "bg-warning/20")}
          {band(aMaxPct, 100, "bg-danger/15")}
          {v !== null && (
            <div className={`absolute h-3 w-1 rounded-sm -top-[3px] shadow z-10 ${cursor}`} style={{ left: `calc(${pct(v)}% - 2px)` }} />
          )}
        </div>

        <div className="relative mono-muted text-xs h-3 mt-0.5 w-full">
          {aMin !== null && tick(aMinPct, aMin, "mono-muted text-danger/70")}
          {vMin !== null && tick(vMinPct, vMin, "mono-muted text-success/70")}
          {vMax !== null && tick(vMaxPct, vMax, "mono-muted text-success/70")}
          {aMax !== null && tick(aMaxPct, aMax, "mono-muted text-danger/70")}
        </div>
      </div>
    </div>
  );
}

/* ─────────────── 编辑态：同一根轴，四个边界均分交错 ─────────────── */

export interface AxisFieldsProps {
  value: Record<string, number> | null;
  /** 键序的唯一来源（契约 default 的 keys）；不给就听 value 自己的键序 */
  keys?: string[];
  onChange: (next: Record<string, number>) => void;
  className?: string;
}

export function AxisFields({ value, keys, onChange, className = "" }: AxisFieldsProps) {
  const v = value ?? {};
  const order = keys && keys.length ? keys : Object.keys(v);
  if (order.length === 0) return null;
  const n = order.length;

  const box = (k: string) => (
    <div key={k} className="flex min-w-0 justify-center">
      <input
        type="number"
        value={v[k] == null ? "" : String(v[k])}
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === "") return; // 清空不提交，保持旧值
          const next = Number(raw);
          if (!Number.isFinite(next)) return;
          onChange({ ...v, [k]: next });
        }}
        className="area area-box w-full min-w-0 bg-muted text-center font-mono text-foreground outline-none focus:ring-1 focus:ring-primary"
      />
    </div>
  );

  const shortName = (k: string) => k.replace(/^(min|max)[_-]?/i, "") || k;

  const name = (k: string) => (
    <div key={`${k}-lb`} className="flex min-w-0 justify-center">
      <span className="truncate sans-note" title={k}>{shortName(k)}</span>
    </div>
  );

  return (
    <div className={`flex flex-col gap-micro ${className}`}>
      <div className="grid grid-cols-4 gap-micro">{order.map(box)}</div>

      <div className="flex items-center gap-micro">
        <span className="mono-faint shrink-0">min</span>
        <div className="relative flex-1 h-0 border-t border-border">
          {order.map((k, i) => (
            <span
              key={k}
              className="absolute h-1.5 w-1.5 rounded-full bg-muted-foreground"
              style={{ left: `${((i + 0.5) / n) * 100}%`, top: -3, transform: "translateX(-50%)" }}
            />
          ))}
        </div>
        <span className="mono-faint shrink-0">max</span>
      </div>

      {n === 4 ? (
        <div className="grid grid-cols-5 gap-micro">
          {["adversarial", "edge", "valid", "edge", "adversarial"].map((t, i) => (
            <div key={i} className="truncate sans-note text-center">{t}</div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-micro">{order.map(name)}</div>
      )}
    </div>
  );
}
