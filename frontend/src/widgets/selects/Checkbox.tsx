import { Check } from "lucide-react";

interface CheckboxProps {
  picked: boolean;
  onChange: (picked: boolean) => void;
  label?: string;
  disabled?: boolean;
  className?: string;
}

export function Checkbox({ picked, onChange, label, disabled, className = "" }: CheckboxProps) {
  return (
    <label className={`inline-flex items-center gap-2 select-none ${disabled ? "disabled" : "area-click"} ${className}`}>
      <input
        type="checkbox"
        className="sr-only"
        checked={picked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
      />
      <div className={`control ${picked ? "picked" : ""}`} aria-checked={picked}>
        {picked && <Check className="w-(--icon) h-(--icon) shrink-0" strokeWidth={3} />}
      </div>
      {label && <span>{label}</span>}
    </label>
  );
}
