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
  const baseStyle = "w-full bg-transparent text-xs text-white outline-none transition-all placeholder:text-[#94a3b8] resize-y disabled:opacity-50 disabled:cursor-not-allowed";
  
  const variants = {
    default: "min-h-[80px] p-3 border border-border/50 rounded-md hover:bg-white/5 hover:border-border focus:border-[#255485] focus:ring-1 focus:ring-[#255485]",
    minimal: "min-h-[40px] border-b border-border/50 border-t-0 border-l-0 border-r-0 rounded-none px-0 hover:bg-transparent focus:ring-0 focus:border-[#255485]"
  };

  return (
    <textarea 
      value={value ?? ""} 
      onChange={(e) => onChange(e.target.value)} 
      placeholder={placeholder}
      disabled={disabled}
      className={`${baseStyle} ${variants[variant]} ${className}`} 
      {...props}
    />
  );
}