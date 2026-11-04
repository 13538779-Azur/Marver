import React, { useState, useRef, useEffect } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";

// 1. CodeTag (原样搬入)
export function CodeTag({ children, className = "" }: { children: React.ReactNode, className?: string }) {
  return (
    <code className={`text-xs font-mono bg-muted/50 px-1.5 py-0.5 rounded text-primary/80 ${className}`}>
      {children}
    </code>
  );
}

// 2. TextInput
export function TextInput({ value, onChange, placeholder, className = "" }: any) {
  return (
    <input
      type="text"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`h-8 px-3 bg-background border border-border/50 rounded-md text-sm focus:ring-1 focus:ring-primary outline-none ${className}`}
    />
  );
}

// 3. NumberInput (干掉微调框)
export function NumberInput({ value, onChange, step = "any", className = "" }: any) {
  return (
    <input
      type="number"
      step={step}
      value={value ?? ""}
      onChange={(e) => {
        const val = e.target.value;
        onChange(val === "" ? null : Number(val));
      }}
      className={`h-8 px-3 bg-background border border-border/50 rounded-md text-sm focus:ring-1 focus:ring-primary outline-none no-spinner ${className}`}
      style={{ MozAppearance: "textfield" }}
    />
  );
}

// 4. Toggle
export function Toggle({ checked, onChange }: { checked: boolean, onChange: (val: boolean) => void }) {
  return (
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="w-4 h-4 rounded border-border/50 text-primary accent-primary cursor-pointer"
    />
  );
}

// 5. Select
export function Select({ value, onChange, options, className = "" }: any) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`h-8 px-2 bg-background border border-border/50 rounded-md text-sm focus:ring-1 focus:ring-primary outline-none ${className}`}
    >
      {options.map((opt: any) => (
        <option key={opt.value} value={opt.value}>{opt.label}</option>
      ))}
    </select>
  );
}

// 6. FlatTable (一个纯展示的表格壳子)
export function FlatTable({ headers, children }: { headers: string[], children: React.ReactNode }) {
  return (
    <div className="border border-border/50 rounded-lg overflow-hidden bg-card">
      <table className="w-full text-left border-collapse">
        <thead className="bg-muted/20 border-b border-border/50 text-sm">
          <tr>
            {headers.map((h, i) => (
              <th key={i} className="py-3 px-4 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="text-sm">
          {children}
        </tbody>
      </table>
    </div>
  );
}

// 7. DateGridPicker (交易日历，跳过周末)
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
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const lastDay = new Date(year, month + 1, 0);
    const days = [];
    for (let d = 1; d <= lastDay.getDate(); d++) {
      const curr = new Date(year, month, d);
      // 跳过周末
      if (curr.getDay() !== 0 && curr.getDay() !== 6) days.push(curr);
    }
    return { days, firstDayOfWeek: new Date(year, month, 1).getDay() };
  };

  const { days, firstDayOfWeek } = currentMonthDays();
  let emptyCells = firstDayOfWeek === 0 ? 0 : firstDayOfWeek - 1;
  if (firstDayOfWeek === 6) emptyCells = 0;

  const handlePrev = (e: React.MouseEvent) => { e.preventDefault(); setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1)); };
  const handleNext = (e: React.MouseEvent) => { e.preventDefault(); setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1)); };

  return (
    <div className="relative" ref={containerRef}>
      <div onClick={() => !disabled && setIsOpen(!isOpen)} className={`flex items-center justify-between w-full h-[42px] cursor-pointer px-1 bg-transparent border-b border-border/50 text-[16px] font-mono text-foreground hover:border-primary transition-colors ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}>
        <span>{value}</span>
        <CalendarIcon className="w-4 h-4 text-muted-foreground" />
      </div>
      {isOpen && (
        <div className="absolute top-full left-0 mt-2 z-50 bg-card border border-border rounded-md p-3 w-[220px] shadow-xl">
          <div className="flex items-center justify-between mb-2">
            <button onClick={handlePrev} className="p-1 hover:bg-muted rounded text-muted-foreground"><ChevronLeft className="w-4 h-4" /></button>
            <span className="text-xs font-semibold">{viewDate.getFullYear()}-{String(viewDate.getMonth() + 1).padStart(2, '0')}</span>
            <button onClick={handleNext} className="p-1 hover:bg-muted rounded text-muted-foreground"><ChevronRight className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {Array.from({ length: emptyCells }).map((_, i) => <div key={`empty-${i}`} />)}
            {days.map((d) => {
              const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
              const isSelected = dateStr === value;
              return (
                <button key={dateStr} onClick={(e) => { e.preventDefault(); onChange(dateStr); setIsOpen(false); }} className={`text-[11px] py-1.5 rounded transition-colors ${isSelected ? "bg-primary text-primary-foreground font-bold" : "hover:bg-muted text-foreground"}`}>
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

// 8. Button (标准按钮)
export function Button({ 
  children, 
  onClick, 
  variant = "primary", 
  disabled, 
  className = "" 
}: { 
  children: React.ReactNode, 
  onClick?: () => void, 
  variant?: "primary" | "secondary" | "danger", 
  disabled?: boolean,
  className?: string
}) {
  const baseStyle = "h-8 px-4 rounded-md text-sm font-medium transition-colors flex items-center justify-center gap-2";
  const variants = {
    primary: "bg-primary text-primary-foreground hover:bg-primary/90",
    secondary: "bg-muted text-foreground hover:bg-muted/80",
    danger: "bg-red-500 text-white hover:bg-red-600"
  };
  
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`${baseStyle} ${variants[variant]} ${disabled ? "opacity-50 cursor-not-allowed" : ""} ${className}`}
    >
      {children}
    </button>
  );
}

// 记得把这段 CSS 也放在 kit.tsx 最末尾，或者全局 CSS 里
// <style>{`
//   .no-spinner::-webkit-outer-spin-button,
//   .no-spinner::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
//   .no-spinner { -moz-appearance: textfield; }
// `}</style>