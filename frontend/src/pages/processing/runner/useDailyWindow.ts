/**
 * useDailyWindow.ts —— 明细表的日线窗口。
 *
 * 只做：按 code 取日线、按标记日期截窗口（上下各留 5 根）、算出透传列与按日期索引。
 * 不做：渲染、标记内容——labs 由调用方算好传入，这里不认 trace。
 */
import { useEffect, useState } from "react";
import { rows } from "../../../services/serviceRead";

const PAD = 5;

export function useDailyWindow(code: string | undefined, labs: string[]) {
  const [daily, setDaily] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!code) {
      setDaily([]);
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    rows(code)
      .then(d => { if (alive) setDaily((d && d.data) || []); })
      .catch(() => { if (alive) setDaily([]); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [code]);

  const all = daily.map(r => String(r.date));
  let lo = 0;
  let hi = all.length - 1;
  if (all.length && labs.length) {
    const fi = all.indexOf(labs[0]);
    const li = all.lastIndexOf(labs[labs.length - 1]);
    lo = Math.max(0, (fi >= 0 ? fi : 0) - PAD);
    hi = Math.min(all.length - 1, (li >= 0 ? li : all.length - 1) + PAD);
  }
  const win = lo <= hi ? all.slice(lo, hi + 1) : [];
  const merged = win.slice();
  labs.forEach(d => { if (merged.indexOf(d) < 0) merged.push(d); });
  const dates = merged.sort();

  const passCols = daily.length
    ? Object.keys(daily[0]).filter(k => k !== "code" && k !== "date" && k !== "day_id")
    : [];
  const byDate = new Map(daily.map(r => [String(r.date), r]));

  return { dates, byDate, passCols, loading };
}
