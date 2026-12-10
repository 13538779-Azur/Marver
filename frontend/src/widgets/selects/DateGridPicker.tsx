/** widgets/selects/DateGridPicker —— 日期网格选择件（工作日格）。 */
import { useState, useRef, useEffect } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { Panel } from "../overlays/Panel";
import { Button } from "../buttons/Button";
import { IconButton } from "../buttons/IconButton";

export function DateGridPicker({ value, onChange, disabled, readOnly, okUntil, compact, align = "start" }: {
  value: string,
  /** 弹层对齐：start 贴左缘（默认）/ end 贴右缘 */
  align?: "start" | "end",
  onChange: (v: string) => void,
  disabled?: boolean,
  readOnly?: boolean,
  okUntil?: string,
  compact?: boolean,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const todayStr = (() => {
    const t = new Date();
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  })();
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewDate, setViewDate] = useState(() => {
    const d = new Date(value);
    const base = isNaN(d.getTime()) ? new Date() : d;
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setIsOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const { days, firstDayOfWeek } = (() => {
    const year = viewDate.getFullYear(), month = viewDate.getMonth();
    const lastDay = new Date(year, month + 1, 0);
    const days = [];
    for (let d = 1; d <= lastDay.getDate(); d++) {
      const curr = new Date(year, month, d);
      if (curr.getDay() !== 0 && curr.getDay() !== 6) days.push(curr);
    }
    return { days, firstDayOfWeek: new Date(year, month, 1).getDay() };
  })();

  let emptyCells = firstDayOfWeek === 0 ? 0 : firstDayOfWeek - 1;
  if (firstDayOfWeek === 6) emptyCells = 0;

  return (
    <div className="relative" ref={containerRef}>
      {compact ? (
        <IconButton title="查看更新状态" disabled={disabled} onClick={() => setIsOpen(!isOpen)}>
          <CalendarIcon className="w-icon h-icon shrink-0" />
        </IconButton>
      ) : (
        <Button variant="secondary" disabled={disabled} onClick={() => setIsOpen(!isOpen)} className="w-full justify-between mono-main">
          <span>{value}</span>
          <CalendarIcon className="w-icon h-icon shrink-0" />
        </Button>
      )}
      {isOpen && (
        <Panel placement={align === "end" ? "anchor-end" : "anchor"} size="sm">
          <div className="flex items-center justify-between mb-block">
            <IconButton title="上一月"
              onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))}>
              <ChevronLeft className="w-icon h-icon shrink-0" />
            </IconButton>
            <span className="mono-faint">{viewDate.getFullYear()}-{String(viewDate.getMonth() + 1).padStart(2, "0")}</span>
            <IconButton title="下一月"
              onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))}>
              <ChevronRight className="w-icon h-icon shrink-0" />
            </IconButton>
          </div>
          <div className="grid grid-cols-5 gap-micro">
            {Array.from({ length: emptyCells }).map((_, i) => <div key={`empty-${i}`} />)}
            {days.map((d) => {
              const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
              const mark = !okUntil ? undefined : dateStr <= okUntil ? "ok" : dateStr <= todayStr ? "gap" : "off";
              return (
                <Button key={dateStr} variant="ghost"
                  onClick={() => { if (readOnly) return; onChange(dateStr); setIsOpen(false); }}
                  className={`btn-bare min-h-lg mono-faint flex items-center justify-center gap-micro ${dateStr === value ? "cell-picked" : mark === "ok" ? "cell-ok" : mark === "gap" ? "cell-gap" : mark === "off" ? "cell-off" : ""}`}>
  <span>{d.getDate()}</span>
                </Button>        
              );
            })}
          </div>
        </Panel>
      )}
    </div>
  );
}
