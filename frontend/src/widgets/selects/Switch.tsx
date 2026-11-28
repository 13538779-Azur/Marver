interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function Switch({ checked, onChange, disabled }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`switch focus ${checked ? "checked checked-solid" : ""} ${disabled ? "disabled" : ""}`}
    >
      <span className="switch-thumb" />
    </button>
  );
}
