import React from "react";

export function CodeTag({ children, className = "" }: { children: React.ReactNode, className?: string }) {
  return <code className={`type-code-label px-2 py-0.5 ${className}`}>{children}</code>;
}