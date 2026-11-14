import React from "react";

export function FlatTable({ headers, children }: { headers: string[], children: React.ReactNode }) {
  return (
    <div className="border border-border/50 rounded-lg overflow-hidden bg-card">
      <table className="w-full text-left border-collapse">
        <thead className="bg-muted/20 border-b border-border/50 text-xs">
          <tr>{headers.map((h, i) => <th key={i} className="py-3 px-4 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="text-xs">{children}</tbody>
      </table>
    </div>
  );
}