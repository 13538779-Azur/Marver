export function NumberInput({ value, onChange, className = "" }: { value: any, onChange: (val: string) => void, className?: string }) {
  return (
    <input
      type="number"
      step="any"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full h-9 px-3 bg-background border border-input rounded-md text-sm font-mono focus:outline-none focus:ring-1 focus:ring-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${className}`}
    />
  );
}
