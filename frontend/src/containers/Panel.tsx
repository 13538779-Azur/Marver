/**
 * containers/Panel.tsx —— 容器唯一实现（壳 + 落位 + 遮罩）
 * 只做装配：色/尺寸/内距/定位全部来自 main/config/panel.css
 */
import { forwardRef, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";

export type PanelPlacement = "anchor" | "center" | "side" | "inline" | "floating";

export interface PanelProps extends HTMLAttributes<HTMLDivElement> {
  placement?: PanelPlacement;
  side?: "left" | "right";
  size?: "sm" | "md" | "lg" | "auto";
  pad?: "normal" | "tight" | "none";
  collapsed?: boolean;
  scrim?: boolean;
  open?: boolean;
  onScrimClick?: () => void;
  /** anchor 用：宽度跟触发点等宽（下拉默认） */
  width?: "auto" | "trigger" | "full";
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
    width = "auto",
    className = "",
    style,
    children,
    ...rest
  },
  ref,
) {
  if (!open) return null;

  // 1. 拼接外壳的皮肤（底色、圆角、宽、内距）
  const shellClass = [
    "panel-shell",
    collapsed ? "panel-shell--rail" : size !== "auto" ? `panel-shell--${size}` : "w-full",
    collapsed ? "" : pad === "none" ? "" : pad === "tight" ? "panel-shell--tight" : "panel-shell--pad",
    className,
  ].filter(Boolean).join(" ");

  // 2. 拼接定位类名
  const placementClass = `panel-placement--${placement}`;
  
  // 3. 拼接侧边左右类名
  const sideClass = placement === "side" ? `panel-side--${side}` : "";

  // 4. 拼接遮罩类名
  const scrimClass = scrim 
    ? (placement === "center" ? "panel-scrim--fixed" : "panel-scrim--absolute") 
    : "";

  return (
    <div className={[placementClass, sideClass].filter(Boolean).join(" ")} style={{ zIndex: placement === "inline" ? "auto" : "var(--panel-z)", ...style }}>
      {scrim && (
        <div className={scrimClass} onClick={onScrimClick} aria-hidden />
      )}
      <div
        ref={ref}
        className={`relative ${shellClass}`}
        style={{ zIndex: "var(--panel-z)" }}
        {...rest}
      >
        {children}
      </div>
    </div>
  );
});