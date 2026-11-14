export function DisplayValue({ value, className = "" }: { value: any, className?: string }) {
  if (value === undefined || value === null || value === "") return <span className={`text-[#94a3b8]/50 ${className}`}>-</span>;
  let display: string = String(value);
  if (display.length > 10 && /^\d{4}-\d{2}-\d{2}/.test(display)) display = display.substring(0, 10);
  else if (typeof value === "number" && !Number.isInteger(value)) display = value.toFixed(2);
  return <span className={className}>{display}</span>;
}