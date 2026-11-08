import React from "react";

// 1. 页面大标题
export function Title({ children, className = "" }: { children: React.ReactNode, className?: string }) {
  return <h1 className={`text-[18px] font-semibold text-white tracking-tight ${className}`}>{children}</h1>;
}

// 2. 区块标题 / 一级菜单
export function SubTitle({ children, className = "" }: { children: React.ReactNode, className?: string }) {
  return <h2 className={`text-[16px] font-medium text-white ${className}`}>{children}</h2>;
}

// 3. 核心数据 / 正文
export function Text({ children, className = "" }: { children: React.ReactNode, className?: string }) {
  return <span className={`text-sm text-white ${className}`}>{children}</span>;
}

// 4. 字段名 / 表头 / 灰色标签
export function Label({ children, className = "" }: { children: React.ReactNode, className?: string }) {
  return <span className={`text-sm text-[#94a3b8] ${className}`}>{children}</span>;
}

// 5. 机器代码 / Key
export function Code({ children, className = "" }: { children: React.ReactNode, className?: string }) {
  return (
    <code className={`text-xs font-mono text-[#94a3b8] bg-[#1e293b] px-1.5 py-0.5 rounded ${className}`}>
      {children}
    </code>
  );
}

// 6. 极小辅助 / 占位符
export function Helper({ children, className = "" }: { children: React.ReactNode, className?: string }) {
  return <span className={`text-[11px] text-[#475569] ${className}`}>{children}</span>;
}
