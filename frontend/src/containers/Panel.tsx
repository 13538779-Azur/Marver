/**
 * containers/Panel.tsx —— 容器唯一实现（壳 + 落位 + 遮罩）
 * 只做装配：色/尺寸/内距全部来自 --panel-*（main/config/panel.css）
 * 不做：取数、业务、状态判定
 */
import type { ReactNode } from "react";

export type PanelPlacement = "anchor" | "center" | "side" | "inline";

export function Panel({
  placement = "inline",
  side = "right",
  size = "md",
  pad = "normal",
  collapsed = false,
  scrim = false,
  open,
  onScrimClick,
  className = "",
  style,
  children,
}: {
  placement?: PanelPlacement;
  side?: "left" | "right";
  size?: "sm" | "md" | "lg";
  pad?: "normal" | "tight";
  collapsed?: boolean;
  scrim?: boolean;
  open?: boolean;
  onScrimClick?: () => void;
  className?: string;
  style?: React.CSSProperties;
  children: ReactNode;
}) {
  const widthCls = collapsed ? "panel-shell--rail" : `panel-shell--${size}`;
  const padCls = collapsed ? "" : pad === "tight" ? "panel-shell--tight" : "panel-shell--pad";

  const place =
    placement === "anchor" ? "absolute" :
    placement === "center" ? "fixed" :
    placement === "side" ? "absolute inset-y-0" : "";

  const anchorSide = placement === "side" ? (side === "left" ? "left-0" : "right-0") : "";

  return (
    <>
      {placement === "center" && scrim && open !== false ? (
        <div className="fixed inset-0" style={{ zIndex: "calc(var(--panel-z) - 1)" }} />
      ) : null}
      <div
        className={["panel-shell", widthCls, padCls, place, anchorSide, className].filter(Boolean).join(" ")}
        style={{ zIndex: "var(--panel-z)", ...style }}
        onClick={onScrimClick}
      >
        {children}
      </div>
    </>
  );
}
