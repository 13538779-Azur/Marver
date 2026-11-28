interface SwitchProps {
  picked: boolean;
  onChange: (picked: boolean) => void;
  disabled?: boolean;
}

export function Switch({ picked, onChange, disabled }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={picked}
      disabled={disabled}
      onClick={() => onChange(!picked)}
      className={`switch focus ${picked ? "picked picked-solid" : ""} ${disabled ? "disabled" : ""}`}
    >
      <span className="switch-thumb" />
    </button>
  );
}
