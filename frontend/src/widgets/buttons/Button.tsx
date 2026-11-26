/**
 * Button — 按钮唯一出口
 * 职责: 只做「变体 → 配色类」映射 + 状态类装配；尺寸在 button.css，状态在 interactive.css
 * 约定: 悬停色由变体类通过 --hover-bg/--hover-fg 声明，状态层只执行
 */
import { forwardRef } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  icon?: React.ReactNode;
}

const variantClasses: Record<Variant, string> = {
  primary: "btn btn-primary",
  secondary: "btn btn-secondary",
  ghost: "btn btn-ghost",
  danger: "btn btn-danger",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", icon, children, className = "", disabled, ...props },
  ref
) {
  const states = "hover active focus";
  return (
    <button
      ref={ref}
      disabled={disabled}
      className={`${variantClasses[variant]} ${states} ${disabled ? "disabled" : ""} ${className}`}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
});