import React from "react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  icon?: React.ReactNode;
}

export function Button({ 
  variant = "primary", 
  icon, 
  children, 
  className = "", 
  ...props 
}: ButtonProps) {
  const baseStyle = "h-8 px-4 rounded-md text-sm font-normal transition-all inline-flex items-center justify-center gap-1.5 outline-none whitespace-nowrap shrink-0";
  
  const variants = {
    // 运行/保存：暗蓝底，浅蓝字，悬停变实心
    primary: "bg-[#255485]/15 border border-[#255485] text-[#79a1d4] hover:bg-[#255485] hover:text-white",
    // 次操作/中止：透明底，灰边，次级灰字
    secondary: "bg-transparent border border-border text-muted-foreground hover:bg-white/5 hover:text-foreground",
    // 幽灵：无边
    ghost: "bg-transparent text-muted-foreground hover:bg-border hover:text-foreground",
    // 危险：红字灰边
    danger: "bg-transparent border border-border text-destructive hover:bg-destructive/10 hover:border-destructive/30",
  };

  return (
    <button 
      className={`${baseStyle} ${variants[variant]} ${className}`} 
      {...props}
    >
      {icon && <span className="[&>svg]:w-3.5 [&>svg]:h-3.5">{icon}</span>}
      {children}
    </button>
  );
}
