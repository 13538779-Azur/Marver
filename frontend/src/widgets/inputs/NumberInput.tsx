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
      className={`w-full h-8 px-3 bg-transparent border border-border/50 rounded-md text-xs text-white outline-none transition-all placeholder:text-[#94a3b8] hover:bg-white/5 hover:border-border focus:border-[#255485] focus:ring-1 focus:ring-[#255485] disabled:opacity-50 disabled:cursor-not-allowed [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${className}`} 
      {...props}
    />
  );
}