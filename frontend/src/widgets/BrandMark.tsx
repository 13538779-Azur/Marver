export function BrandMark({
  className = "h-6 w-6",
}: {
  className?: string;
}) {
  return <img src="/logo.svg" alt="Marver" className={className} />;
}
