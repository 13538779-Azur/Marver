import React from "react";

/**
 * typography.tsx — 语义字体组件
 * 职责: 只承载「标签语义 + 语义类名」，不写任何字号/字重/颜色
 * 真值: 规格 → config/typography.css 的语义字体类；数值 → index.css :root
 */

// 1 页面标题  18/24 bold 主色
export function PageTitle({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <h1 className={`page-title ${className}`}>{children}</h1>;
}

// 2 区块标题  16/20 bold 主色
export function SubTitle({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <h2 className={`subtitle ${className}`}>{children}</h2>;
}

// 3 对象标题  14/20 bold 辅色
export function ItemTitle({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <span className={`item-title ${className}`}>{children}</span>;
}

// 4 菜单一级  16/20 bold（颜色由卡座给）
export function NavPrimary({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <span className={`nav-primary ${className}`}>{children}</span>;
}

// 5 菜单二级  16/20 light（颜色由卡座给）
export function NavSecondary({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <span className={`nav-secondary ${className}`}>{children}</span>;
}

// 6 页签  16/20 bold（颜色由卡座/选中态给）
export function TabText({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <span className={`page-tab ${className}`}>{children}</span>;
}

// 7 等宽正文  14/20 normal 主色
export function MonoMain({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <code className={`mono-main ${className}`}>{children}</code>;
}

// 8 等宽次辅文  14/20 normal 次辅色(辅 80%)
export function MonoMuted({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <code className={`mono-muted ${className}`}>{children}</code>;
}

// 9 等宽弱文  12/16 normal 弱色(辅 50%)
export function MonoFaint({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <code className={`mono-faint ${className}`}>{children}</code>;
}

// 10 标签  12/16 normal 辅色 + card 底 + 最小圆角（内边距由调用方）
export function SansLabel({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <span className={`sans-label ${className}`}>{children}</span>;
}
