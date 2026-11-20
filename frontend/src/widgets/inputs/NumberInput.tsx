interface NumberInputProps {
  value: number | null;
  onChange: (val: number | null) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  [key: string]: any;
}

export function NumberInput({
  value, onChange, placeholder, className = "", disabled, ...props
}: NumberInputProps) {
  return (
    <input
      type="number"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
      placeholder={placeholder}
      disabled={disabled}
      className={`field field-box field-number ${disabled ? "disabled" : "focus"} ${className}`}
      {...props}
    />
  );
}
