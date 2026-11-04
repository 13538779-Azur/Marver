import React from "react";
import { CheckCircle2, AlertCircle, Circle } from "lucide-react";

export function CodeTag({ children, className = "" }: { children: React.ReactNode, className?: string }) {
  return <code className={`text-xs font-mono bg-muted/50 px-1.5 py-0.5 rounded text-primary/80 ${className}`}>{children}</code>;
}

export function FlatTable({ headers, children }: { headers: string[], children: React.ReactNode }) {
  return (
    <div className="border border-border/50 rounded-lg overflow-hidden bg-card">
      <table className="w-full text-left border-collapse">
        <thead className="bg-muted/20 border-b border-border/50 text-sm">
          <tr>{headers.map((h, i) => <th key={i} className="py-3 px-4 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="text-sm">{children}</tbody>
      </table>
    </div>
  );
}

export function Button({ children, onClick, variant = "primary", disabled, className = "" }: any) {
  const baseStyle = "h-8 px-4 rounded-md text-sm font-medium transition-colors flex items-center justify-center gap-2";
  const variants = {
    primary: "bg-primary text-primary-foreground hover:bg-primary/90",
    secondary: "bg-muted text-foreground hover:bg-muted/80",
    danger: "bg-red-500 text-white hover:bg-red-600"
  };
  return (
    <button onClick={onClick} disabled={disabled} className={`${baseStyle} ${variants[variant]} ${disabled ? "opacity-50 cursor-not-allowed" : ""} ${className}`}>
      {children}
    </button>
  );
}

export function DisplayValue({ value, className = "" }: { value: any, className?: string }) {
  if (value === undefined || value === null || value === "") return <span className={`text-muted-foreground/50 ${className}`}>-</span>;
  let display: string = String(value);
  if (display.length > 10 && /^\d{4}-\d{2}-\d{2}/.test(display)) display = display.substring(0, 10);
  else if (typeof value === "number" && !Number.isInteger(value)) display = value.toFixed(2);
  return <span className={className}>{display}</span>;
}

export function StatusBadge({ status, reason }: { status: string, reason?: string }) {
  let Icon = Circle;
  let color = "text-muted-foreground";
  let label = "等待";
  if (status === "passed") { Icon = CheckCircle2; color = "text-green-500"; label = "通过"; }
  else if (status === "failed") { Icon = AlertCircle; color = "text-red-500"; label = "失败"; }
  else if (status === "skipped") { Icon = Circle; color = "text-muted-foreground opacity-50"; label = "跳过"; }

  return (
    <div className="flex flex-col gap-1 w-full">
      <div className="flex items-center justify-between gap-2 w-full">
        <div className="flex items-center gap-2 min-w-0">
          <Icon className={`w-4 h-4 shrink-0 ${color}`} />
          {reason && <span className="text-sm font-medium truncate text-foreground">{reason}</span>}
        </div>
        <span className={`text-xs whitespace-nowrap shrink-0 ${color}`}>{label}</span>
      </div>
    </div>
  );
}