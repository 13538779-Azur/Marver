/**
 * StandardTextLine.tsx — 标准单行文字/数值输入容器
 *
 * 职责：单行文本或数值输入，等宽字体，行高 28px，底部单线。
 * 范围：只管单行；多行编辑不归此件。
 * 令牌：颜色/边框走 CSS 变量令牌，禁止硬编码色值。
 */
import React from "react";

type Props = {
  value: string | number | null;
  onChange: (val: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
} & Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange" | "className"
>;

export function StandardTextLine({
  value,
  onChange,
  placeholder,
  disabled,
  className = "",
  ...props
}: Props) {
  return (
    <input
      type="text"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      spellCheck={false}
      className={`w-full h-7 bg-transparent text-sm font-mono text-foreground outline-none border-b border-border focus:border-primary-strong transition-colors placeholder:text-muted-foreground disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      {...props}
    />
  );
}