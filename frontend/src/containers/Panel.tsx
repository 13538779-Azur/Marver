/**
 * containers/Panel.tsx —— 容器唯一实现（壳 + 落位 + 遮罩）
 * 只做装配：色/尺寸/内距全部来自 --panel-*（main/config/panel.css）
 * 不做：取数、业务、状态判定
 */
import { forwardRef, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";

export type PanelPlacement = "anchor" | "center" | "side" | "inline";

export interface PanelProps extends HTMLAttributes<HTMLDivElement> {
  placement?: PanelPlacement;
  side?: "left" | "right";
  size?: "sm" | "md" | "lg";
  pad?: "normal" | "tight";
  collapsed?: boolean;
  scrim?: boolean;
  open?: boolean;
  onScrimClick?: () => void;
  style?: CSSProperties;
  children: ReactNode;
}

export const Panel = forwardRef<HTMLDivElement, PanelProps>(function Panel(
  {
    placement = "inline",
    side = "right",
    size = "md",
    pad = "normal",
    collapsed = false,
    scrim = false,
    open = true,
    onScrimClick,
    className = "",
    style,
    children,
    ...rest
  },
  ref,
) {
  const shell = [
    "panel-shell",
    collapsed ? "panel-shell--rail" : `panel-shell--${size}`,
    collapsed ? "" : pad === "tight" ? "panel-shell--tight" : "panel-shell--pad",
    className,
  ].filter(Boolean).join(" ");

  if (!open) return null;

  // center：整屏居中 + 遮罩在其下
  if (placement === "center") {
    return (
      <div className="fixed inset-0 grid place-items-center" style={{ zIndex: "var(--panel-z)" }}>
        {scrim && <div className="panel-scrim absolute inset-0" onClick={onScrimClick} aria-hidden />}
        <div ref={ref} className={`relative ${shell}`} style={style} {...rest}>
          {children}
        </div>
      </div>
    );
  }

  const place =
    placement === "anchor"
      ? "absolute"
      : placement === "side"
        ? `absolute inset-y-0 ${side === "left" ? "left-0" : "right-0"}`
        : "";

  return (
    <div ref={ref} className={[shell, place].filter(Boolean).join(" ")} style={{ zIndex: "var(--panel-z)", ...style }} {...rest}>
      {children}
    </div>
  );
});
