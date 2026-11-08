import { Check } from "lucide-react";

interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
  className?: string;
}

export function Checkbox({ checked, onChange, label, disabled, className = "" }: CheckboxProps) {
  return (
    <label className={`inline-flex items-center gap-2 cursor-pointer select-none text-sm ${disabled ? "opacity-50 cursor-not-allowed" : ""} ${className}`}>
      <input
        type="checkbox"
        className="sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
      />
      <div
        className={`flex items-center justify-center w-4 h-4 rounded-sm border transition-all shrink-0
          ${checked ? "bg-[#255485] border-[#255485]" : "bg-transparent border-border hover:border-gray-500"}
        `}
      >
        <Check className={`w-3 h-3 text-white transition-all ${checked ? "opacity-100 scale-100" : "opacity-0 scale-50"}`} strokeWidth={3} />
      </div>
      {label && <span className="text-foreground">{label}</span>}
    </label>
  );
}
