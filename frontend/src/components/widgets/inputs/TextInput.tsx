interface TextInputProps {
  value: string | number | null;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  variant?: "default" | "minimal"; // default=全框, minimal=单线极简
  [key: string]: any;
}

export function TextInput({ 
  value, onChange, placeholder, className = "", disabled, variant = "default", ...props 
}: TextInputProps) {
  // 统一基础样式
  const baseStyle = "w-full bg-transparent text-xs text-white outline-none transition-all placeholder:text-[#94a3b8] hover:bg-white/5 disabled:opacity-50 disabled:cursor-not-allowed";
  
  // 变体样式
  const variants = {
    default: "h-8 px-3 border border-border/50 rounded-md hover:border-border focus:border-[#255485] focus:ring-1 focus:ring-[#255485]",
    minimal: "h-7 border-b border-border/50 border-t-0 border-l-0 border-r-0 rounded-none px-0 hover:bg-transparent focus:ring-0 focus:border-[#255485]"
  };

  return (
    <input 
      type="text" 
      value={value ?? ""} 
      onChange={(e) => onChange(e.target.value)} 
      placeholder={placeholder} 
      disabled={disabled}
      className={`${baseStyle} ${variants[variant]} ${className}`} 
      {...props}
    />
  );
}