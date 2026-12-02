/**
 * SideDrawer —— 侧栏（纯展示组件）
 * 壳交给 Panel：展开=size 档，收起=Panel collapsed（rail），两态同一个壳。
 * 只负责触发方式（click/hover）与内容槽；不含业务、不取数。
 * 定位由父级提供：父容器需 position: relative，边界即父容器边界。
 */
import { X } from "lucide-react";
import { useEffect } from "react";
import { Button } from "../widgets/buttons/Button";
import { Panel } from "@/widgets";

export function SideDrawer({
  open,
  onClose,
  onOpen,
  title,
  icon,
  side = "left",
  size = "lg",
  trigger = "click",
  scrim = true,
  children,
}: {
  open: boolean;
  onClose: () => void;
  onOpen?: () => void;
  title: string;
  icon?: React.ReactNode;
  side?: "left" | "right";
  size?: "sm" | "md" | "lg";
  trigger?: "click" | "hover";
  /** 是否铺遮罩；常驻面板传 false，保证画布仍可点 */
  scrim?: boolean;
  children: React.ReactNode;
}) {
  const hover = trigger === "hover";

  useEffect(() => {
    if (!open || hover) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, hover, onClose]);

  // 收起：窄条（同一个壳的 rail 态）
  if (!open) {
    return (
      <Panel
        placement="side"
        side={side}
        collapsed
        role="button"
        title={`展开：${title}`}
        onClick={hover ? undefined : onOpen}
        onMouseEnter={hover ? onOpen : undefined}
      >
        <div className="flex-1 flex flex-col items-center justify-center gap-(--gap-text) hover:bg-border/20 transition-colors">
          <span className="text-muted-foreground">{icon}</span>
          <span className="sans-note tracking-widest" style={{ writingMode: "vertical-rl" }}>
            {title}
          </span>
        </div>
      </Panel>
    );
  }

  return (
    <Panel
      placement="side"
      side={side}
      size={size}
      scrim={scrim && !hover}
      onScrimClick={onClose}
      onMouseLeave={hover ? onClose : undefined}
      className="flex flex-col"
    >
      <div className="h-10 px-3 flex items-center justify-between border-b border-border shrink-0">
        <span className="item-title truncate">{title}</span>
        {!hover && (
          <Button variant="ghost" className="btn-icon" aria-label="收起" onClick={onClose} icon={<X className="w-(--icon) h-(--icon) shrink-0" />} />
        )}
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto">{children}</div>
    </Panel>
  );
}
