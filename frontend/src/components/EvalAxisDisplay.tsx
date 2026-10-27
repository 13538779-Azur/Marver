import { Circle, AlertCircle, CheckCircle2 } from "lucide-react";

function EvalAxis({ data, evalKey, params }: { data: any, evalKey: string, params: any }) {
  const prefix = evalKey.replace("_eval", "");

  const fallbackParams: any = {
    "share_cap_min_limit": 1.0, "share_cap_max_limit": 50.0, "share_cap_ref_low": 2.0, "share_cap_ref_high": 20.0,
    "stage_low_min_limit": 1.0, "stage_low_max_limit": 50.0, "stage_low_ref_low": 2.5, "stage_low_ref_high": 25.0,
    "mkt_cap_min_limit": 0.75, "mkt_cap_max_limit": 240.0, "mkt_cap_ref_low": 10.0, "mkt_cap_ref_high": 60.0
  };
  const p = (params && params[`${prefix}_min_limit`] !== undefined) ? params : fallbackParams;
  
  const min_limit = p[`${prefix}_min_limit`];
  const max_limit = p[`${prefix}_max_limit`];
  const ref_low = p[`${prefix}_ref_low`];
  const ref_high = p[`${prefix}_ref_high`];
  
  const value = data?.value ?? 0;

  const hasMin = min_limit !== undefined && min_limit !== null;
  const hasMax = max_limit !== undefined && max_limit !== null;
  const hasRefLow = ref_low !== undefined && ref_low !== null;
  const hasRefHigh = ref_high !== undefined && ref_high !== null;
  const hasBothRefs = hasRefLow && hasRefHigh;

  const isOver = hasMax && value > max_limit;
  const isUnder = hasMin && value < min_limit;
  const isInGreen = hasBothRefs && value >= ref_low && value <= ref_high;
  const isInBlue = !isOver && !isUnder && !isInGreen;

  const allVals = [min_limit, max_limit, ref_low, ref_high, value].filter(v => v !== undefined && v !== null) as number[];
  let actualMin = hasMin ? min_limit : Math.min(...allVals);
  let actualMax = hasMax ? max_limit : Math.max(...allVals);
  if (actualMin === actualMax) actualMax = actualMin + 1;

  const range = actualMax - actualMin;
  const displayMin = actualMin - (hasMin ? range * 0.2 : range * 0.1);
  const displayMax = actualMax + (hasMax ? range * 0.2 : range * 0.1);
  const displayTotal = displayMax - displayMin;

  const getPct = (val: number) => Math.max(0, Math.min(100, ((val - displayMin) / displayTotal) * 100));
  
  const minPct = hasMin ? getPct(min_limit) : 0;
  const maxPct = hasMax ? getPct(max_limit) : 100;
  const refLowPct = hasRefLow ? getPct(ref_low) : 0;
  const refHighPct = hasRefHigh ? getPct(ref_high) : 100;
  
  const displayPct = getPct(value);
  const cursorColor = isOver || isUnder ? "bg-red-500" : "bg-foreground";

  let StatusIcon = Circle;
  let iconColor = "text-muted-foreground/50";
  if (isOver || isUnder) { StatusIcon = AlertCircle; iconColor = "text-muted-foreground"; }
  else if (isInGreen) { StatusIcon = CheckCircle2; iconColor = "text-green-500"; }
  else if (isInBlue) { StatusIcon = CheckCircle2; iconColor = "text-blue-500"; }

  return (
    <div className="flex items-center gap-3 w-full max-w-[340px]">
      {/* 图标和文字都在中心线上 */}
      <StatusIcon className={`w-4 h-4 shrink-0 ${iconColor}`} />
      
      <div className="flex flex-col w-full min-w-0">
        {/* 顶部数字 */}
        <div className="flex justify-between items-center h-4 mb-0.5">
          <span className={`text-xs font-mono flex items-center gap-1 ${isOver || isUnder ? 'text-red-500' : isInGreen ? 'text-green-500' : 'text-blue-500'}`}>
            {value.toFixed(2)}
            {isOver && <span className="text-[10px] font-bold">↑</span>}
            {isUnder && <span className="text-[10px] font-bold">↓</span>}
          </span>
        </div>
        
        {/* 进度条 */}
        <div className="relative h-1.5 bg-muted/30 rounded-full w-full my-[2px]">
          {hasMin && <div className="absolute h-full bg-muted-foreground/30 rounded-l-full" style={{ left: `0%`, width: `${minPct}%` }} />}
          <div className="absolute h-full bg-blue-500/50" style={{ left: `${minPct}%`, width: `${maxPct - minPct}%` }} />
          
          {hasBothRefs ? (
            <div className="absolute h-full bg-green-500" style={{ left: `${refLowPct}%`, width: `${refHighPct - refLowPct}%` }} />
          ) : (
            <>
              {hasRefLow && <div className="absolute w-0.5 h-2 bg-green-500 -top-[1px]" style={{ left: `${refLowPct}%` }} />}
              {hasRefHigh && <div className="absolute w-0.5 h-2 bg-green-500 -top-[1px]" style={{ left: `${refHighPct}%` }} />}
            </>
          )}

          {hasMax && <div className="absolute h-full bg-muted-foreground/30 rounded-r-full" style={{ left: `${maxPct}%`, width: `${100 - maxPct}%` }} />}
          <div className={`absolute h-3 w-1 rounded-sm -top-[3px] shadow z-10 ${cursorColor}`} style={{ left: `calc(${displayPct}% - 2px)` }} />
        </div>

        {/* 底部数字 (单行排布，死守高度 12px) */}
        <div className="relative text-[10px] text-muted-foreground font-mono h-3 mt-0.5 w-full">
          {hasMin && <span className="absolute left-0">{min_limit}</span>}
          {hasMax && <span className="absolute right-0">{max_limit}</span>}
          {hasRefLow && <span className="absolute text-green-500/70" style={{ left: `${refLowPct}%`, transform: 'translateX(-50%)' }}>{ref_low}</span>}
          {hasRefHigh && <span className="absolute text-green-500/70" style={{ left: `${refHighPct}%`, transform: 'translateX(-50%)' }}>{ref_high}</span>}
        </div>
      </div>
    </div>
  );
}

export default EvalAxis;
