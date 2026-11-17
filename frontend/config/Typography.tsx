import React from "react";

// 1 页面大标题
export function PageTitle({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <h1 className={`text-xl font-semibold text-foreground ${className}`}>
      {children}
    </h1>
  );
}

// 2 区块标题
export function SubTitle({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <h2 className={`text-base font-semibold text-foreground ${className}`}>
      {children}
    </h2>
  );
}

// 3 对象标题
export function ItemTitle({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={`text-sm font-medium text-muted-foreground ${className}`}>
      {children}
    </span>
  );
}

// 4 菜单一级/激活项
export function NavPrimary({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={`text-sm font-medium text-foreground ${className}`}>
      {children}
    </span>
  );
}

// 5 菜单二级/常规项
export function NavSecondary({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={`text-sm font-normal text-muted-foreground ${className}`}>
      {children}
    </span>
  );
}

// 6 页签文本：接收 active 布尔控制高亮
export function TabText({
  children,
  active = false,
  className = "",
}: {
  children: React.ReactNode;
  active?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`text-sm font-semibold ${
        active ? "text-primary" : "text-muted-foreground"
      } ${className}`}
    >
      {children}
    </span>
  );
}

// 7 等宽主文本
export function CodeMain({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <code className={`text-sm font-mono font-normal text-foreground ${className}`}>
      {children}
    </code>
  );
}

// 8 等宽高亮
export function CodeHighlight({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <code className={`text-sm font-mono font-bold text-primary ${className}`}>
      {children}
    </code>
  );
}

// 9 等宽辅助
export function CodeMeta({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <code
      className={`text-xs font-mono font-normal text-muted-foreground/50 ${className}`}
    >
      {children}
    </code>
  );
}

// 10 标签
export const Label = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => {
  return (
    <span className={`inline-flex px-2 py-0.5 text-xs rounded bg-muted text-muted-foreground ${className}`}>
      {children}
    </span>
  );
};

