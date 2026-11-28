/**
 * SideDrawer —— 侧栏（纯展示组件）
 * 只负责"窄条 / 展开 / 遮罩 / 动画"，不含业务、不取数、不认识节点或工单。
 * 定位由父级提供：父容器需 position: relative，边界即父容器边界（如画布区）。
 * trigger="click" 点击窄条展开；trigger="hover" 鼠标移入展开、移出收起（无遮罩）。
 * scrim=false：常驻面板不铺遮罩，父容器内其他区域仍可交互。
 */
import { X } from "lucide-react";
import { useEffect } from "react";

export function SideDrawer({
  open,
  onClose,
  onOpen,
  title,
  icon,
  side = "left",
  width = "w-72",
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
  width?: string;
  trigger?: "click" | "hover";
  /** 是否铺全屏遮罩；常驻面板（如画布内定义条）传 false，保证画布可点 */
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

  return (
    <>
      {open && !hover && scrim && (
        <div
          className="absolute inset-0 z-10 bg-background/70"
          onClick={onClose}
          aria-hidden
        />
      )}

      <aside
        onMouseLeave={hover && open ? onClose : undefined}
        className={`absolute inset-y-px z-20 flex flex-col bg-card border border-border
          transition-[width] duration-200 ease-out
          ${side === "left" ? "left-0" : "right-0"} rounded-lg overflow-hidden
          ${open ? width : "w-12"}`}
      >
        {open ? (
          <>
            <div className="h-10 px-3 flex items-center justify-between border-b border-border shrink-0">
              <span className="text-xs font-bold text-foreground truncate">{title}</span>
              {!hover && (
                <button onClick={onClose} className="btn btn-ghost btn-icon hover active focus" aria-label="收起">
                  <X className="icon" />
                </button>
              )}
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3">{children}</div>
          </>
        ) : (
          <button
            onClick={hover ? undefined : onOpen}
            onMouseEnter={hover ? onOpen : undefined}
            className="flex-1 flex flex-col items-center justify-center gap-2 hover:bg-border/20 transition-colors"
            title={`展开：${title}`}
          >
            <span className="text-muted-foreground">{icon}</span>
            <span
              className="sans-note text-muted-foreground tracking-widest"
              style={{ writingMode: "vertical-rl" }}
            >
              {title}
            </span>
          </button>
        )}
      </aside>
    </>
  );
}
