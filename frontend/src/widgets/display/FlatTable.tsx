import React from "react";

export function FlatTable({ headers, children }: { headers: string[], children: React.ReactNode }) {
  return (
    <div className="panel overflow-hidden">
      <table className="sans-note w-full text-left border-collapse">
        <thead className="border-b border-border/50">
          <tr>{headers.map((h, i) => <th key={i} className="py-3 px-4 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}