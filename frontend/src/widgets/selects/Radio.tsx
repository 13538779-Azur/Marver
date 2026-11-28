interface RadioProps {
  picked: boolean;
  onChange: (picked: boolean) => void;
  label?: string;
  disabled?: boolean;
}

export function Radio({ picked, onChange, label, disabled }: RadioProps) {
  return (
    <label className={`inline-flex items-center gap-2 ${disabled ? "disabled" : "area-click"}`}>
      <div
        onClick={() => !disabled && onChange(true)}
        className={`control control-round ${picked ? "picked" : ""}`}
        aria-checked={picked}
      >
        {picked && <div className="control-dot" />}
      </div>
      {label && <span>{label}</span>}
    </label>
  );
}
