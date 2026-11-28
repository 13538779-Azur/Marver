interface RadioProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}

export function Radio({ checked, onChange, label, disabled }: RadioProps) {
  return (
    <label className={`inline-flex items-center gap-2 ${disabled ? "disabled" : "area-click"}`}>
      <div
        onClick={() => !disabled && onChange(true)}
        className={`control control-round ${checked ? "checked" : ""}`}
        aria-checked={checked}
      >
        {checked && <div className="control-dot" />}
      </div>
      {label && <span>{label}</span>}
    </label>
  );
}
