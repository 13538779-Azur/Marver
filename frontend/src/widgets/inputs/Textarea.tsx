interface TextareaProps {
  value: string | null;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  variant?: "default" | "minimal";
  [key: string]: any;
}

export function Textarea({
  value, onChange, placeholder, className = "", disabled, variant = "default", ...props
}: TextareaProps) {
  const shape =
    variant === "minimal"
      ? "area area-region area-under min-h-10"
      : "area area-region area-box min-h-20";

  return (
    <textarea
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      className={`${shape} ${disabled ? "disabled" : "focus"} ${className}`}
      {...props}
    />
  );
}
