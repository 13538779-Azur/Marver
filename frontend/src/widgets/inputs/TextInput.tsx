interface TextInputProps {
  value: string | number | null;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  variant?: "default" | "minimal";
  [key: string]: any;
}

export function TextInput({
  value, onChange, placeholder, className = "", disabled, variant = "default", ...props
}: TextInputProps) {
  // default=全框（.area-box）；minimal=单线（.area-under）。
  // 原 containers/StandardTextLine 已并入本件：等宽由调用处传 mono-main 即可。
  const shape = variant === "minimal" ? "area area-under" : "area area-box";

  return (
    <input
      type="text"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      className={`${shape} w-full min-w-0 ${disabled ? "disabled" : "focus"} ${className}`}
      {...props}
    />
  );
}
