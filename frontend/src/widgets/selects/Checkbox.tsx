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
    <label className={`inline-flex items-center gap-2 select-none ${disabled ? "disabled" : "area-click"} ${className}`}>
      <input
        type="checkbox"
        className="sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
      />
      <div className={`control ${checked ? "checked" : ""}`} aria-checked={checked}>
        {checked && <Check className="icon" strokeWidth={3} />}
      </div>
      {label && <span>{label}</span>}
    </label>
  );
}
