import React from "react";

export function CodeTag({ children, className = "" }: { children: React.ReactNode, className?: string }) {
  return <code className={`text-xs font-mono bg-muted/50 px-1.5 py-0.5 rounded text-primary/80 ${className}`}>{children}</code>;
}