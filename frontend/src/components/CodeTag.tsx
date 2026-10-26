export function CodeTag({ children }: { children: React.ReactNode }) {
  return (
    <code className="text-xs bg-muted px-2 py-1 rounded-md text-primary/80 font-mono w-max whitespace-nowrap">
      {children}
    </code>
  );
}