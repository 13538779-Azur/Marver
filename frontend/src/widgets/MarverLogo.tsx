/**
 * Marver 品牌标记 —— 蓝色圆角底 + 白色走势线
 * size：整体方块边长（px）。图形按比例缩放，边缘可读性优先。
 */
export function MarverLogo({ size = 28, className = "" }: { size?: number; className?: string }) {
  const inner = Math.round(size * 0.74);
  return (
    <div
      className={`rounded-lg bg-primary text-primary-foreground flex items-center justify-center shrink-0 ${className}`}
      style={{ width: size, height: size }}
      aria-label="Marver"
    >
      <svg viewBox="0 0 24 24" width={inner} height={inner} fill="none">
        <path
          d="M2.5 13.5h4.2l2.4-7.2 3.9 12 2.3-4.8h4.2"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
