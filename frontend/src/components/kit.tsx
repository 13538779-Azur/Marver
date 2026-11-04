import React, { useState, useRef, useEffect } from "react";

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

// 7. TradeDatePicker (先写个占位壳子，内部逻辑你可以从 SampleProcess.tsx 里剪切过来)
export function TradeDatePicker({ value, onChange }: any) {
  return (
    <input
      type="date"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      className="h-8 px-3 bg-background border border-border/50 rounded-md text-sm focus:ring-1 focus:ring-primary outline-none"
    />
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