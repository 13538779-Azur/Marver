export function BrandMark({
  className = "h-6 w-6", // 豁免：品牌标 24px，不入 --icon 档,
}: {
  className?: string;
}) {
  return <img src="/logo.svg" alt="Marver" className={className} />;
}
