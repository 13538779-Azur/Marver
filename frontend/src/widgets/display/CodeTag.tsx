import React from "react";

export function CodeTag({ children, className = "" }: { children: React.ReactNode, className?: string }) {
  return <code className={`inline-flex items-center mono-faint bg-card/60 rounded px-2 py-0.5 ${className}`}>{children}</code>;
}