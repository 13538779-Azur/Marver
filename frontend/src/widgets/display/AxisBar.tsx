/**
 * widgets/display/AxisBar.tsx —— 五段轴（标准件，纯展示）
 *
 * 四阈值切五段：对抗下 | 边缘下 | 合理 | 边缘上 | 对抗上
 * 业务判定归后端 valid_eval（adversarial / edge / valid / failed），
 * 这里只吃数：没有传 status 时按四阈值做区间算术，不认识任何业务键名。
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
      <Icon className={`w-(--icon) h-(--icon) shrink-0 ${tone}`} />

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
