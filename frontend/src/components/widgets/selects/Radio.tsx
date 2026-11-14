interface RadioProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}

export function Radio({ checked, onChange, label, disabled }: RadioProps) {
  return (
    <label className={`flex items-center gap-2 cursor-pointer ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}>
      <div
        onClick={() => !disabled && onChange(true)}
        className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors
          ${checked ? "border-primary" : "border-border/60 hover:border-border"}
        `}
      >
        {checked && <div className="w-2 h-2 rounded-full bg-primary" />}
      </div>
      {label && <span className="text-sm text-white">{label}</span>}
    </label>
  );
}