import React, { useState, useRef, useEffect } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";

export function TextInput({ value, onChange, placeholder, className = "", disabled, ...props }: any) {
  return (
    <input 
      type="text" 
      value={value ?? ""} 
      onChange={(e) => onChange(e.target.value)} 
      placeholder={placeholder} 
      disabled={disabled}
      className={`w-full h-8 px-3 bg-transparent border border-border/50 rounded-md text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground hover:bg-white/5 hover:border-border focus:border-[#255485] focus:ring-1 focus:ring-[#255485] disabled:opacity-50 disabled:cursor-not-allowed ${className}`} 
      {...props}
    />
  );
}

export function NumberInput({ value, onChange, placeholder, className = "", disabled, ...props }: any) {
  return (
    <input 
      type="number" 
      value={value ?? ""} 
      onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} 
      placeholder={placeholder}
      disabled={disabled}
      className={`w-full h-8 px-3 bg-transparent border border-border/50 rounded-md text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground hover:bg-white/5 hover:border-border focus:border-[#255485] focus:ring-1 focus:ring-[#255485] disabled:opacity-50 disabled:cursor-not-allowed [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${className}`} 
      {...props}
    />
  );
}

export function Toggle({ checked, onChange }: { checked: boolean, onChange: (val: boolean) => void }) {
  return <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="w-4 h-4 rounded border-border/50 text-primary accent-primary cursor-pointer" />;
}


export function DateGridPicker({ value, onChange, disabled }: { value: string, onChange: (v: string) => void, disabled?: boolean }) {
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

  const currentMonthDays = () => {
    const year = viewDate.getFullYear(), month = viewDate.getMonth();
    const lastDay = new Date(year, month + 1, 0);
    const days = [];
    for (let d = 1; d <= lastDay.getDate(); d++) {
      const curr = new Date(year, month, d);
      if (curr.getDay() !== 0 && curr.getDay() !== 6) days.push(curr);
    }
    return { days, firstDayOfWeek: new Date(year, month, 1).getDay() };
  };

  const { days, firstDayOfWeek } = currentMonthDays();
  let emptyCells = firstDayOfWeek === 0 ? 0 : firstDayOfWeek - 1;
  if (firstDayOfWeek === 6) emptyCells = 0;

  return (
    <div className="relative" ref={containerRef}>
      <div onClick={() => !disabled && setIsOpen(!isOpen)} className={`flex items-center justify-between w-full h-[42px] cursor-pointer px-1 bg-transparent border-b border-border/50 text-[16px] font-mono text-foreground hover:border-primary transition-colors ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}>
        <span>{value}</span>
        <CalendarIcon className="w-4 h-4 text-muted-foreground" />
      </div>
      {isOpen && (
        <div className="absolute top-full left-0 mt-2 z-50 bg-card border border-border rounded-md p-3 w-[220px] shadow-xl">
          <div className="flex items-center justify-between mb-2">
            <button onClick={(e) => { e.preventDefault(); setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1)); }} className="p-1 hover:bg-muted rounded text-muted-foreground"><ChevronLeft className="w-4 h-4" /></button>
            <span className="text-xs font-semibold">{viewDate.getFullYear()}-{String(viewDate.getMonth() + 1).padStart(2, '0')}</span>
            <button onClick={(e) => { e.preventDefault(); setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1)); }} className="p-1 hover:bg-muted rounded text-muted-foreground"><ChevronRight className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {Array.from({ length: emptyCells }).map((_, i) => <div key={`empty-${i}`} />)}
            {days.map((d) => {
              const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
              return (
                <button key={dateStr} onClick={(e) => { e.preventDefault(); onChange(dateStr); setIsOpen(false); }} className={`text-[11px] py-1.5 rounded transition-colors ${dateStr === value ? "bg-primary text-primary-foreground font-bold" : "hover:bg-muted text-foreground"}`}>
                  {d.getDate()}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
export function Textarea({ value, onChange, placeholder, className = "", disabled, ...props }: any) {
  return (
    <textarea 
      value={value ?? ""} 
      onChange={(e) => onChange(e.target.value)} 
      placeholder={placeholder}
      disabled={disabled}
      className={`w-full min-h-[80px] p-3 bg-transparent border border-border/50 rounded-md text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground hover:bg-white/5 hover:border-border focus:border-[#255485] focus:ring-1 focus:ring-[#255485] resize-y disabled:opacity-50 disabled:cursor-not-allowed ${className}`} 
      {...props}
    />
  );
}
