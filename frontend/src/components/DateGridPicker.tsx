/** components/DateGridPicker —— 日期网格选择件（工作日格），从 "@/components/DateGridPicker" 引入。 */
import { useState, useRef, useEffect } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { Panel } from "@/widgets";
import { Button } from "@/widgets/buttons/Button";
import { IconButton } from "@/widgets";

export function DateGridPicker({ value, onChange, disabled }: {
  value: string, onChange: (v: string) => void, disabled?: boolean,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewDate, setViewDate] = useState(() => {
    const d = new Date(value);
    return isNaN(d.getTime()) ? new Date(2026, 5, 1) : new Date(d.getFullYear(), d.getMonth(), 1);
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
      <div onClick={() => !disabled && setIsOpen(!isOpen)}
        className={`area area-under area-click mono-main w-full ${disabled ? "disabled" : ""}`}>
        <span>{value}</span>
        <CalendarIcon className="w-(--icon) h-(--icon) shrink-0" />
      </div>
      {isOpen && (
        <Panel placement="anchor" size="sm">
          <div className="flex items-center justify-between mb-(--gap-block)">
            <IconButton title="上一月"
              onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))}>
              <ChevronLeft className="w-(--icon) h-(--icon) shrink-0" />
            </IconButton>
            <span className="mono-note">{viewDate.getFullYear()}-{String(viewDate.getMonth() + 1).padStart(2, "0")}</span>
            <IconButton title="下一月"
              onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))}>
              <ChevronRight className="w-(--icon) h-(--icon) shrink-0" />
            </IconButton>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {Array.from({ length: emptyCells }).map((_, i) => <div key={`empty-${i}`} />)}
            {days.map((d) => {
              const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
              return (
                <Button key={dateStr} variant="ghost"
                  onClick={() => { onChange(dateStr); setIsOpen(false); }}
                  className={`btn-bare cell cell-click minh-lg mono-note ${dateStr === value ? "cell-picked" : ""}`}>
  {d.getDate()}
                </Button>        
              );
            })}
          </div>
        </Panel>
      )}
    </div>
  );
}
