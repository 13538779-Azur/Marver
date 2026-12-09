/**
 * layouts/MarverLogo.tsx —— Marver 品牌标（唯一实现）
 * 源文件：public/logo.svg。尺寸走 width/height 属性，不写 raw style。
 */
export function MarverLogo({ size = 28, className = "" }: { size?: number; className?: string }) {
  return <img src="/logo.svg" alt="Marver" width={size} height={size} className={className} />;
}
