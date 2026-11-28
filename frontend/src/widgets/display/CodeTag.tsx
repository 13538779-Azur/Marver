import React from "react";

export function CodeTag({ children, className = "" }: { children: React.ReactNode, className?: string }) {
  return <code className={`inline-flex items-center text-xs leading-4 text-fg-2 bg-card rounded px-2 py-0.5 ${className}`}>{children}</code>;
}