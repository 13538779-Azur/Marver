import React from "react";

/**
 * typography.tsx — 语义字体组件
 * 职责: 只承载「标签语义 + 语义类名」，不写任何字号/字重/颜色
 * 真值: 规格 → config/typography_prose.css 的 .type-*；数值 → index.css :root
 */

// 1 页面标题  18/24 semibold 主色
export function PageTitle({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <h1 className={`type-page-title ${className}`}>{children}</h1>;
}

// 2 区块标题  16/20 semibold 主色
export function SubTitle({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <h2 className={`type-subtitle ${className}`}>{children}</h2>;
}

// 3 对象标题  14/20 semibold 辅色
export function ItemTitle({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <span className={`type-item-title ${className}`}>{children}</span>;
}

// 4 菜单一级  18/24 semibold 辅色
export function NavPrimary({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <span className={`type-nav-primary ${className}`}>{children}</span>;
}

// 5 菜单二级  16/20 normal 辅色
export function NavSecondary({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <span className={`type-nav-secondary ${className}`}>{children}</span>;
}

// 6 页签  16/20 semibold 辅色（无激活分支，激活交给 .selected）
export function TabText({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <span className={`type-tab ${className}`}>{children}</span>;
}

// 7 等宽正文  14/20 normal 主色
export function CodeMain({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <code className={`type-code-main ${className}`}>{children}</code>;
}

// 8 等宽辅文  14/20 normal 辅色
export function CodeMuted({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <code className={`type-code-muted ${className}`}>{children}</code>;
}

// 9 等宽弱文  12/16 normal 弱色
export function CodeFaint({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <code className={`type-code-faint ${className}`}>{children}</code>;
}

// 10 标签  12/16 normal 辅色 + card 底 + 最小圆角（内边距由调用方）
export function CodeLabel({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <span className={`type-code-label ${className}`}>{children}</span>;
}

// 11 等宽备注  14/20 normal 次辅色(辅 80%)
export function CodeNote({ children, className = "" }: {
  children: React.ReactNode; className?: string;
}) {
  return <code className={`type-code-note ${className}`}>{children}</code>;
}
