/**
 * widgets/overlays/Panel.tsx —— 通用面板壳唯一实现（落位 + 遮罩 + 尺寸）
 * 核心逻辑：仅 center 模式强制传送到 body，避免被画布遮挡；
 * anchor 和 side 保持原位，避免破坏相对定位和外部点击关闭逻辑。
 */
import { forwardRef, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { createPortal } from "react-dom";

export type PanelPlacement = "anchor" | "anchor-end" | "center" | "side" | "inline" | "floating";

export interface PanelProps extends HTMLAttributes<HTMLDivElement> {
  placement?: PanelPlacement;
  side?: "left" | "right";
  size?: "sm" | "md" | "lg" | "xl" | "pop" | "auto";
  pad?: "normal" | "tight" | "none";
  collapsed?: boolean;
  scrim?: boolean;
  open?: boolean;
  onScrimClick?: () => void;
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

  const shellClass = [
    "panel-shell",
    collapsed ? "panel-shell--rail" : size !== "auto" ? `panel-shell--${size}` : "w-full",
    collapsed ? "" : pad === "none" ? "" : pad === "tight" ? "panel-shell--tight" : "panel-shell--pad",
    className,
  ].filter(Boolean).join(" ");

  const placementClass = `panel-placement--${placement}`;
  const sideClass = placement === "side" ? `panel-side--${side}` : "";
  const scrimClass = scrim 
    ? (placement === "center" ? "panel-scrim--fixed" : "panel-scrim--absolute") 
    : "";

  const content = (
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

  // 👈 只有居中的全屏弹窗，才强制传送到 body 解决遮挡
  if (placement === "center") {
    if (typeof document === "undefined") return null;
    return createPortal(content, document.body);
  }

  // 其余的 anchor（下拉、右键）和 side（侧栏）老老实实待在原地
  return content;
});